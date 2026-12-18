"""Rerun four full pipelines against an isolated, loopback-only ES 9.6.0 node."""
import http.client
import json
import os
import random
import time
import uuid

import numpy as np

from build_vectors import CACHE, OUT, SF, load_dense, predict
from replay import cross_encoder, fuse, read

METHODS = ('bm25', 'dense', 'hybrid', 'rerank')


def run():
    corpus, topics = read(SF/'corpus.json'), read(SF/'topics.json')
    old = read(SF/'run.json')['results']
    ids = read(OUT/'ids.json')
    assert ids == sorted(corpus, key=int)
    matrix = np.fromfile(OUT/'vectors.f32', dtype='<f4').reshape(len(ids), 384)
    assert np.allclose(np.linalg.norm(matrix, axis=1), 1)
    dense, cross = load_dense(), cross_encoder()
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

    idx = '/mb002-' + uuid.uuid4().hex
    version = call('GET', '/')['version']['number']
    assert version == '9.6.0'
    call('PUT', idx, {'settings': {'number_of_shards': 1, 'number_of_replicas': 0, 'refresh_interval': '-1'},
                      'mappings': {'properties': {'text': {'type': 'text', 'similarity': 'BM25'},
                                                  'key': {'type': 'keyword'},
                                                  'vec': {'type': 'dense_vector', 'dims': 384, 'index': False}}}})


    def search(query):
        hits = call('POST', idx+'/_search?request_cache=false', {
            'size': 50, '_source': ['text'], 'query': query,
            'sort': ['_score', {'key': 'asc'}]})['hits']['hits']
        return {hit['_id']: hit['_source']['text'] for hit in hits}

    def pipeline(text, method):
        start = time.perf_counter_ns()
        lex, sem, logits = {}, {}, []
        if method != 'dense':
            lex = search({'match': {'text': text}})
        if method != 'bm25':
            vec = predict(dense, [text])[0].tolist()
            sem = search({'script_score': {'query': {'match_all': {}}, 'script': {
                'source': "cosineSimilarity(params.q, 'vec') + 1.0", 'params': {'q': vec}}}})
        order = list(lex or sem)
        if method in ('hybrid', 'rerank'):
            order = fuse(lex, sem)
        if method == 'rerank':
            docs = lex | sem
            logits = predict(cross, [(text, docs[k]) for k in order[:30]])
            order = sorted(order[:30], key=dict(zip(order, logits)).get, reverse=True) + order[30:]
        elapsed = round((time.perf_counter_ns()-start)/1e6, 4)
        return order, logits, elapsed

    try:
        for offset in range(0, len(ids), 400):
            call('POST', idx+'/_bulk', ''.join(
                json.dumps({'index': {'_id': k}})+'\n'+json.dumps({
                    'key': k, 'text': ' '.join(corpus[k]), 'vec': matrix[j].tolist()})+'\n'
                for j,k in enumerate(ids[offset:offset+400], offset)))
        call('POST', idx+'/_refresh')
        assert call('GET', idx+'/_count')['count'] == 5183
        for text in ('physical activity sleep', 'human memory', 'cognitive performance',
                     'exercise habits', 'sleep duration'):
            for method in METHODS:
                pipeline(text, method)
        tasks = [(q, m) for q in topics for m in METHODS]
        random.Random(317).shuffle(tasks)
        result = {q: {'ms': {}} for q in topics}
        for i, (q, m) in enumerate(tasks, 1):
            order, logits, elapsed = pipeline(topics[q]['text'], m)
            assert len(set(order)) == 50
            if m == 'bm25':
                assert order == old[q]['pool'], q
            if m == 'rerank':
                result[q]['logits'] = logits
            result[q][m] = order
            result[q]['ms'][m] = elapsed
            if i % 50 == 0:
                print(i, 'of', len(tasks))
        dest = CACHE/'measured.json'
        dest.write_text(json.dumps(result, allow_nan=False)+'\n')
        print('Saved', dest)
    finally:
        call('DELETE', idx)
        conn.close()


if __name__ == '__main__':
    run()
