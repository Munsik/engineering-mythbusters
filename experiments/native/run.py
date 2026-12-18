"""Run real Elasticsearch retrievers on SciFact, keeping browser measurements separate."""
import argparse
import json
import math
import platform
import random
import sys
import time
from pathlib import Path

from cluster import Cluster

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'002-retrieval'))
from build_vectors import SF, OUT, load_dense, predict, np


def requests(text, vector, endpoint=None):
    lex = {'standard': {'query': {'match': {'text': text}}}}
    knn = {'field': 'fp', 'query_vector': vector, 'k': 50, 'num_candidates': 100}
    children = [lex, {'knn': knn}]
    rrf = {'rrf': {'retrievers': children, 'rank_constant': 60, 'rank_window_size': 50}}
    linear = {'linear': {'retrievers': [{'retriever': r, 'normalizer': 'minmax', 'weight': 0.5}
                                        for r in children], 'rank_window_size': 50}}
    methods = {'bm25': lex, 'float': children[1], 'int8': {'knn': dict(knn, field='i8')},
               'rrf': rrf, 'linear': linear}
    if endpoint:
        methods['rerank'] = {'text_similarity_reranker': {'retriever': rrf, 'field': 'text',
                              'inference_id': endpoint, 'inference_text': text, 'rank_window_size': 30}}
    bodies = {name: {'retriever': r, 'size': 10 if name == 'rerank' else 50}
              for name, r in methods.items()}
    for n in [10, 1]:
        scope = {'terms': {'bucket': list(range(n))}}
        exact = {'script_score': {'query': scope, 'script': {'source': "cosineSimilarity(params.q,'fp')+1.0",
                                                              'params': {'q': vector}}}}
        if n == 10:
            bodies['exact'] = {'query': exact, 'size': 50}
        else:
            bodies['filtered'] = {'query': exact, 'size': 10}
            bodies['pre'] = {'knn': dict(knn, filter=scope), 'size': 10}
            bodies['post'] = {'knn': knn, 'post_filter': scope, 'size': 10}
    return {name: dict(body, _source=False) for name, body in bodies.items()}


def ndcg(order, gold):
    def weight(i):
        return 1 / math.log2(2+i)
    return sum(weight(i) for i, d in enumerate(order[:10]) if d in gold) / sum(
        weight(i) for i in range(min(10, len(gold))))


def summarize(rows, topics):
    metrics = {}
    for m in next(iter(rows.values()))['lists']:
        times = sorted(row['ms'][m] for row in rows.values())
        filtered = m in ('pre', 'post', 'filtered')
        recall, scores, hits = [], [], 0
        for q, row in rows.items():
            ids = row['lists'][m]
            if len(ids) != len(set(ids)) or (m != 'post' and len(ids) != (10 if filtered or m == 'rerank' else 50)):
                raise ValueError((m, q, len(ids)))
            if filtered and any(int(d) % 10 for d in ids):
                raise ValueError('Filter violation')
            reference = set(row['lists']['filtered' if filtered else 'exact'][:10])
            recall.append(len(reference.intersection(ids[:10]))/10)
            if not filtered:
                gold = topics[q]['relevant']
                scores.append(ndcg(ids, gold))
                hits += bool(set(ids[:5]).intersection(gold))
        metrics[m] = {'p95': times[math.ceil(.95*len(times))-1], 'p50': times[(len(times)-1)//2]}
        if scores:
            metrics[m].update(ndcg=sum(scores)/len(scores), hits5=hits)
        if filtered or m in ('float', 'int8', 'exact'):
            metrics[m].update(overlap10=sum(recall)/len(recall))
    return metrics


def run(args):
    corpus = json.loads((SF/'corpus.json').read_text())
    ids = json.loads((OUT/'ids.json').read_text())
    matrix = np.fromfile(OUT/'vectors.f32', dtype='<f4').reshape(len(ids), 384)
    assert ids == sorted(corpus, key=int) and np.allclose(np.linalg.norm(matrix, axis=1), 1)
    dense = load_dense()
    def vector(text):
        return predict(dense, [text])[0].tolist()
    def records():
        for key, vec in zip(ids, matrix):
            yield key, dict(text=' '.join(corpus[key]), fp=vec.tolist(), i8=vec.tolist(), bucket=int(key)%10)
    fields = {'text': {'type': 'text'}, 'bucket': {'type': 'integer'}}
    for name, kind in [('fp', 'hnsw'), ('i8', 'int8_hnsw')]:
        fields[name] = dict(type='dense_vector', dims=384, similarity='cosine', index=True,
                            index_options={'type': kind, 'm': 16, 'ef_construction': 100})
    es = Cluster()
    with es.index(fields, records()) as idx:
        def search(body):
            start = time.perf_counter_ns()
            data = es.call('POST', idx+'/_search?request_cache=false', body)
            elapsed = round((time.perf_counter_ns()-start)/1e6, 4)
            return [x['_id'] for x in data['hits']['hits']], elapsed
        if args.query:
            for name, body in requests(args.query, vector(args.query), args.reranker).items():
                order, ms = search(body)
                print(name, ms, 'ms', [(key, corpus[key][0]) for key in order[:args.top]])
            return
        topics = json.loads((SF/'topics.json').read_text())
        for text in ['memory', 'exercise', 'sleep', 'vitamins', 'cell growth']:
            for body in requests(text, vector(text), args.reranker).values():
                search(body)
        disk = es.call('POST', idx+'/_disk_usage?run_expensive_tasks=true')[idx[1:]]['fields']
        usage = {m: disk[m]['knn_vectors_in_bytes'] for m in ('fp','i8')}
        print('Vector bytes', usage)
        query_vectors = {q: vector(t['text']) for q,t in topics.items()}
        rows = {q: {'lists': {}, 'ms': {}} for q in topics}
        tasks = [(q, m, body) for q,t in topics.items() for m,body in
                 requests(t['text'], query_vectors[q], args.reranker).items()]
        random.Random(317).shuffle(tasks)
        for i, (q,m,body) in enumerate(tasks, 1):
            rows[q]['lists'][m], rows[q]['ms'][m] = search(body)
            if i % 300 == 0:
                print(i, len(tasks))
        metrics = summarize(rows, topics)
        ratings = [{'id': q, 'request': {'query': {'match': {'text': t['text']}}, 'size': 10},
                    'ratings': [{'_index': idx[1:], '_id': d, 'rating': 1} for d in t['relevant']]}
                   for q,t in topics.items()]
        check = es.call('POST', idx+'/_rank_eval', {'requests': ratings,
                        'metric': {'dcg': {'k': 10, 'normalize': True}}})
        if len(check['details']) != len(topics) or abs(check['metric_score']-metrics['bm25']['ndcg'])>1e-8:
            raise ValueError(('rank_eval mismatch', check['metric_score'], metrics['bm25']))
        result = dict(es=es.version, license=es.license, machine=platform.machine(), vectorBytes=usage,
                      rankEval=check['metric_score'], endpoint=args.reranker, metrics=metrics, results=rows)
        print(metrics)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(result, separators=(',', ':'), allow_nan=False)+'\n')


def main(endpoint=None):
    parser = argparse.ArgumentParser()
    parser.add_argument('--query', help='One English query instead of the benchmark')
    parser.add_argument('--top', type=int, default=5, choices=range(1,11))
    parser.add_argument('--reranker', help='Optional existing rerank inference endpoint on the lab cluster')
    parser.add_argument('--output', type=Path, default=Path('.cache/native.json'))
    args = parser.parse_args()
    args.reranker = endpoint or args.reranker
    run(args)


if __name__ == '__main__':
    main()
