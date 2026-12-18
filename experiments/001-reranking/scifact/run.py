"""Rebuild the public run. No API key or remote inference."""
import csv
import hashlib
import http.client
import io
import json
import os
import platform
import random
import subprocess
import sys
import time
import uuid
import zipfile
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from benchmark import MODEL, REV, WINDOWS, asset

OUT = HERE.parents[2] / 'docs' / 'scifact'
ARCHIVE = 'https://public.ukp.informatik.tu-darmstadt.de/thakur/BEIR/datasets/scifact.zip'
SHA = '536e14446a0ba56ed1398ab1055f39fe852686ecad24a6306c80c490fa8e0165'


def save(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'),
                                       allow_nan=False) + '\n', encoding='utf8')


def load():
    cache = Path(os.getenv('MODEL_CACHE', HERE.parent / '.cache'))
    cache.mkdir(exist_ok=True, parents=True)
    f = cache / 'scifact.zip'
    if not f.exists():
        subprocess.run(['curl', '-fsSL', '--retry', '2', ARCHIVE, '-o', str(f)], check=True)
    if hashlib.sha256(f.read_bytes()).hexdigest() != SHA:
        raise ValueError('Unexpected SciFact archive')
    with zipfile.ZipFile(f) as z:
        def entries(file):
            return [json.loads(line) for line in z.read('scifact/'+file+'.jsonl').splitlines()]

        def judgments(split):
            rel = defaultdict(dict)
            rows = io.StringIO(z.read('scifact/qrels/'+split+'.tsv').decode())
            for row in csv.DictReader(rows, delimiter='\t'):
                rel[row['query-id']][row['corpus-id']] = int(row['score'])
            return rel

        corpus = {x['_id']: [x['title'], x['text']] for x in entries('corpus')}
        queries = {x['_id']: x['text'] for x in entries('queries')}
        train, test = judgments('train'), judgments('test')
    assert len(corpus) == 5183 and len(test) == 300 and sum(map(len, test.values())) == 339
    assert all(doc in corpus and label == 1 for pool in test.values() for doc, label in pool.items())
    assert not train.keys() & test.keys()
    save('corpus.json', corpus)
    save('topics.json', {k: {'text': queries[k], 'relevant': list(v)} for k, v in test.items()})
    return corpus, queries, train, test


def run():
    corpus, queries, train, test = load()
    arch = (subprocess.check_output(['sysctl', '-n', 'machdep.cpu.brand_string'], text=True).strip()
            if platform.system() == 'Darwin' else platform.machine())
    tok = Tokenizer.from_file(asset('tokenizer.json'))
    tok.enable_padding()
    tok.enable_truncation(max_length=256)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry('session.intra_op.allow_spinning', '0')
    model = ort.InferenceSession(asset('onnx/model.onnx'), sess_options=opts,
                                 providers=['CPUExecutionProvider'])
    conn = http.client.HTTPConnection('127.0.0.1', int(os.getenv('ES_PORT', '19237')), timeout=60)

    def call(method, path, obj=None):
        bulk = isinstance(obj, str)
        data = obj if bulk else json.dumps(obj) if obj is not None else None
        conn.request(method, path, data.encode() if data else None, {
            'Content-Type': 'application/x-ndjson' if bulk else 'application/json'})
        resp = conn.getresponse()
        body = json.loads(resp.read())
        if resp.status >= 300 or body.get('errors') or body.get('timed_out') or body.get('_shards', {}).get('failed'):
            raise RuntimeError(str(body)[:500])
        return body

    idx = '/mb001b-' + uuid.uuid4().hex
    version = call('GET', '/')['version']['number']
    assert version == '9.6.0'
    call('PUT', idx, {'settings': {'number_of_shards': 1, 'number_of_replicas': 0, 'refresh_interval': '-1'},
                      'mappings': {'properties': {'text': {'type': 'text', 'similarity': 'BM25'},
                                                  'key': {'type': 'keyword'}}}})

    def measure(qid, w):
        query = queries[qid]
        start = time.perf_counter_ns()
        hits = call('POST', idx+'/_search?request_cache=false', {
            'size': 50, 'query': {'match': {'text': query}},
            'sort': ['_score', {'key': 'asc'}]})['hits']['hits']
        ids = [h['_id'] for h in hits]
        stage = time.perf_counter_ns()
        scores = []
        if w and ids:
            batch = tok.encode_batch([(query, h['_source']['text']) for h in hits[:w]])
            inputs = {k: np.array([getattr(e, v) for e in batch], dtype=np.int64)
                      for k, v in [('input_ids', 'ids'), ('attention_mask', 'attention_mask'),
                                   ('token_type_ids', 'type_ids')]}
            scores = model.run(None, inputs)[0].ravel().tolist()
            ranked = sorted(ids[:w], key=dict(zip(ids, scores)).get, reverse=True) + ids[w:]
        else:
            ranked = ids
        end = time.perf_counter_ns()
        assert len(scores) == min(w, len(ids))
        return ids, {'top': ranked[:10], 'logits': scores, 'ms': round((end-start)/1e6, 4),
                     'searchMs': round((stage-start)/1e6, 4)}

    try:
        call('POST', idx+'/_bulk?refresh=true', ''.join(
            json.dumps({'index': {'_id': k}})+'\n'+json.dumps({'text': ' '.join(v), 'key': k})+'\n'
            for k, v in corpus.items()))
        assert call('GET', idx+'/_count')['count'] == 5183
        for qid in list(train)[:5]:
            for w in WINDOWS:
                measure(qid, w)
        print('Warm-up complete', flush=True)
        data = {q: {'runs': {}} for q in test}
        tasks = [(q, w) for q in test for w in WINDOWS]
        random.Random(317).shuffle(tasks)
        start = time.monotonic()
        for i, (qid, w) in enumerate(tasks, 1):
            pool, row = measure(qid, w)
            if data[qid].setdefault('pool', pool) != pool:
                raise ValueError('First-stage order changed')
            data[qid]['runs'][str(w)] = row
            if i % 50 == 0:
                print(i, round(time.monotonic()-start, 1), flush=True)
        save('run.json', {'meta': {'date': datetime.now(timezone.utc).date().isoformat(),
             'cpu': arch, 'os': platform.system(), 'python': platform.python_version(), 'es': version,
             'model': MODEL, 'revision': REV, 'runtime': ort.__version__, 'threads': 4, 'dataset': SHA},
             'results': data})
    finally:
        call('DELETE', idx)
        conn.close()


if __name__ == '__main__':
    if '--prepare' in sys.argv:
        load()
    else:
        run()
        from report import generate
        generate()

