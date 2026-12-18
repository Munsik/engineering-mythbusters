"""Local synthetic Korean retrieval and grounded routing pilot. No external inference."""
import argparse
import csv
import hashlib
import http.client
import json
import random
import time
from pathlib import Path
from cluster import Cluster

HERE = Path(__file__).resolve().parent
SMALL, LARGE, CHAT = 'embeddinggemma-2:270m', 'bge-m3:latest', 'gemma4:latest'


def ollama(path, payload=None):
    conn = http.client.HTTPConnection('127.0.0.1', 11434, timeout=240)
    try:
        conn.request('POST' if payload else 'GET', '/api/'+path,
                     json.dumps(payload) if payload else None, {'Content-Type': 'application/json'})
        r = conn.getresponse()
        data = json.loads(r.read())
        if r.status != 200 or 'error' in data:
            raise ValueError(data)
        return data
    finally:
        conn.close()


def prepare(model, texts):
    vectors = []
    for i in range(0, len(texts), 8):
        vectors.extend(ollama('embed', dict(model=model, input=texts[i:i+8], truncate=False))['embeddings'])
    if len(vectors) != len(texts):
        raise ValueError('Incomplete vectors')
    return vectors


def route(text, ids, docs):
    context = '\n'.join(key + ' ' + docs[key] for key in ids)
    prompt = ('고객 문의와 일치하는 안내문이 있으면 그 문서의 접수 코드 한 개만 답하세요. '
              '관련 단어가 있더라도 문의를 해결할 안내문이 없으면 NONE으로 답하세요. '
              '예시 출력 형식은 T00 또는 NONE입니다. 설명은 생략하세요.\n'
              f'문의: {text}\n안내문:\n{context}')
    start = time.perf_counter()
    response = ollama('generate', dict(model=CHAT, prompt=prompt, stream=False, think=False,
                      options=dict(seed=317, temperature=0, num_predict=16, num_ctx=2048)))
    answer = response['response'].strip()
    return dict(answer=answer, context=ids, supported=answer in ids,
                ms=round(1000*(time.perf_counter()-start), 2))


def run(target):
    data = HERE/'service.tsv'
    rows = list(csv.DictReader(data.read_text().splitlines(), delimiter='\t'))
    docs = {r['id']: r['article'] for r in rows if r['article']}
    ids = list(docs)
    texts = list(docs.values())+[r['query'] for r in rows]
    tags = {m['name']: m['digest'] for m in ollama('tags')['models']}
    metadata = {model: tags[model] for model in [SMALL, LARGE, CHAT]}
    es = Cluster()
    fields = {'text': {'type': 'text', 'analyzer': 'nori'}}
    models = {'small': SMALL, 'large': LARGE}
    vectors = {}
    for key, model in models.items():
        print(model)
        vectors[key] = prepare(model, texts)
        fields[key] = dict(type='dense_vector', dims=len(vectors[key][0]), index=False)
    records = [(key, dict(text=docs[key], **{m:vectors[m][i] for m in models})) for i,key in enumerate(ids)]
    with es.index(fields, records) as idx:
        for i, r in enumerate(rows):
            text = r['query']
            lex = {'standard': {'query': {'match': {'text': text}}}}
            methods = {'nori': lex, 'joined': {'standard': {'query': {'match': {'text': text.replace(' ', '')}}}}}
            for m in models:
                v = vectors[m][i+len(ids)]
                methods[m] = {'standard': {'query': {'script_score': {'query': {'match_all': {}},
                         'script': {'source': "cosineSimilarity(params.q, '"+m+"')+1.0", 'params': {'q': v}}}}}}
            methods['rrf'] = {'rrf': {'retrievers': [lex,methods['large']], 'rank_constant': 60,
                                      'rank_window_size': 10}}
            methods['linear'] = {'linear': {'retrievers': [
                {'retriever': item, 'normalizer': 'minmax', 'weight': .5} for item in (lex, methods['large'])],
                'rank_window_size': 10}}
            r['lists'] = {}
            for key, retriever in methods.items():
                result = es.call('POST', idx+'/_search', dict(retriever=retriever, size=10, _source=False))
                r['lists'][key] = [hit['_id'] for hit in result['hits']['hits']]
    target.parent.mkdir(parents=True, exist_ok=True)
    result = dict(models=metadata, es=es.version, fixture=hashlib.sha256(data.read_bytes()).hexdigest(), rows=rows)
    tasks = [(i, m) for i in range(len(rows)) for m in ['nori','rrf']]
    random.Random(317).shuffle(tasks)
    for j,(i,m) in enumerate(tasks):
        row = rows[i]
        row[m] = route(row['query'], row['lists'][m][:3], docs)
        if j % 10 == 0:
            print('Generation', j, row[m]['answer'][:32])
    for row in rows:
        if row['nori']['answer'] == 'NONE':
            row['retry'] = route(row['query'], row['lists']['large'][:3], docs)
    target.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':'))+'\n')
    print('Saved',target)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=Path('.cache/service.json'))
    run(parser.parse_args().output)
