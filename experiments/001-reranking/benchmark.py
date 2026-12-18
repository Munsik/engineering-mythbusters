"""Run against a disposable local Elasticsearch node. No hosted model or API keys."""
import csv
import hashlib
import http.client
import json
import math
import os
import platform
import random
import subprocess
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'docs' / 'results.json'
REV = '233902d25c440f23af6f7d6e94d2946bac0bee0a'
MODEL = 'cross-encoder/ms-marco-MiniLM-L6-v2'
FILES = {'tokenizer.json': 'd241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66',
         'onnx/model.onnx': '5d3e70fd0c9ff14b9b5169a51e957b7a9c74897afd0a35ce4bd318150c1d4d4a'}
WINDOWS = (0, 10, 30, 50)


def table(name):
    with (HERE / (name + '.tsv')).open(encoding='utf8') as f:
        return list(csv.DictReader(f, delimiter='\t'))


def grades(qid):
    return {qid + k: v for k, v in zip('ABC', (2, 2, 1))}


def ndcg(ids, labels):
    def dcg(values):
        return sum((2**x - 1) / math.log2(i+2) for i, x in enumerate(values[:10]))
    return dcg([labels.get(i, 0) for i in ids]) / dcg(sorted(labels.values(), reverse=True))


def asset(name):
    path = Path(os.getenv('MODEL_CACHE', HERE / '.cache')) / Path(name).name
    if not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        subprocess.run(['curl', '-fsSL', '--retry', '2', '-o', str(path),
                        f'https://huggingface.co/{MODEL}/resolve/{REV}/{name}'], check=True)
    if hashlib.sha256(path.read_bytes()).hexdigest() != FILES[name]:
        raise ValueError(f'Unexpected hash for {path}. Remove this file and retry.')
    return str(path)


def run():
    import numpy as np
    import onnxruntime as ort
    from tokenizers import Tokenizer
    tok = Tokenizer.from_file(asset('tokenizer.json'))
    tok.enable_padding()
    tok.enable_truncation(max_length=256)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry('session.intra_op.allow_spinning', '0')
    model = ort.InferenceSession(asset('onnx/model.onnx'), sess_options=opts,
                                 providers=['CPUExecutionProvider'])
    docs = {p['id']: p['title'] + '. ' + p['passage'] for p in table('passages')}
    queries = table('queries')
    conn = http.client.HTTPConnection('127.0.0.1', int(os.getenv('ES_PORT', '19237')), timeout=30)

    def call(method, url, payload=None):
        bulk = isinstance(payload, str)
        data = payload if bulk else json.dumps(payload) if payload is not None else None
        conn.request(method, url, data.encode() if data else None, {
            'Content-Type': 'application/x-ndjson' if bulk else 'application/json'})
        response = conn.getresponse()
        res = json.loads(response.read())
        if response.status >= 300 or res.get('errors') or res.get('timed_out') or res.get('_shards', {}).get('failed'):
            raise RuntimeError(str(res)[:500])
        return res

    idx = '/mb001-' + uuid.uuid4().hex
    version = call('GET', '/')['version']['number']
    if version != '9.6.0':
        raise RuntimeError('This run is pinned to Elasticsearch 9.6.0')
    call('PUT', idx, {'settings': {'number_of_shards': 1, 'number_of_replicas': 0},
                      'mappings': {'properties': {'text': {'type': 'text', 'similarity': 'BM25'},
                                                  'key': {'type': 'keyword'}}}})
    try:
        call('POST', idx+'/_bulk?refresh=true', ''.join(
            json.dumps({'index': {'_id': k}})+'\n'+json.dumps({'text': 'Flight / Flights. '+v,
                                                            'key': k})+'\n' for k, v in docs.items()))

        def measure(query, w):
            start = time.perf_counter_ns()
            hits = call('POST', idx+'/_search?request_cache=false', {
                'size': 50, 'query': {'match': {'text': query}},
                'sort': ['_score', {'key': 'asc'}]})['hits']['hits']
            ids = [h['_id'] for h in hits]
            stage = time.perf_counter_ns()
            scores = []
            if w:
                enc = tok.encode_batch([(query, h['_source']['text'].removeprefix('Flight / Flights. '))
                                        for h in hits[:w]])
                inputs = {k: np.array([getattr(e, v) for e in enc], dtype=np.int64)
                          for k, v in [('input_ids', 'ids'), ('attention_mask', 'attention_mask'),
                                       ('token_type_ids', 'type_ids')]}
                scores = model.run(None, inputs)[0].ravel().tolist()
                ranked = sorted(ids[:w], key=dict(zip(ids, scores)).get, reverse=True) + ids[w:]
            else:
                ranked = ids
            end = time.perf_counter_ns()
            if len(ids) != 50 or len(scores) != w:
                raise RuntimeError('Invalid candidate count')
            return (ids, ranked[:10], scores, round((end-start)/1e6, 4), round((stage-start)/1e6, 4))

        for q in queries:
            if q['split'] == 'dev':
                for w in WINDOWS:
                    measure(q['query'], w)
        test = {q['id']: dict(q, labels=grades(q['id']), runs={}) for q in queries if q['split'] == 'test'}
        rng = random.Random(317)
        for rep in range(5):
            tasks = [(q, w) for q in test.values() for w in WINDOWS]
            rng.shuffle(tasks)
            for q, w in tasks:
                ids, top, scores, total, search = measure(q['query'], w)
                if ids != q.setdefault('pool', ids):
                    raise RuntimeError('BM25 order changed')
                row = q['runs'].setdefault(str(w), {'top': top, 'logits': scores, 'ms': [],
                    'searchMs': [], 'ndcg': ndcg(top, q['labels'])})
                if row['top'] != top:
                    raise RuntimeError('Order changed across repeats')
                row['ms'].append(total)
                row['searchMs'].append(search)
            print('Round', rep+1, flush=True)
        chip = (subprocess.check_output(['sysctl', '-n', 'machdep.cpu.brand_string'], text=True).strip()
                if platform.system() == 'Darwin' else platform.machine())
        result = {'meta': {'date': datetime.now(timezone.utc).date().isoformat(),
                  'cpu': chip, 'system': platform.system(), 'es': version, 'python': platform.python_version(),
                  'model': MODEL, 'revision': REV, 'runtime': ort.__version__, 'threads': 4},
                  'passages': table('passages'), 'queries': list(test.values())}
        OUT.write_text(json.dumps(result, ensure_ascii=False, indent=1, allow_nan=False)+'\n', encoding='utf8')
        for w in WINDOWS:
            rows = [q['runs'][str(w)] for q in test.values()]
            samples = sorted(t for row in rows for t in row['ms'])
            print(w, sum(r['ndcg'] for r in rows)/len(rows), samples[math.ceil(.95*len(samples))-1])
    finally:
        call('DELETE', idx)
        conn.close()


if __name__ == '__main__':
    run()
