"""Measure single-request hybrid strategies on two disposable, loopback-only nodes."""

import argparse
import hashlib
import http.client
import json
import os
import platform
import random
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'native'))
from run import Cluster, SF, OUT, load_dense, predict, np, requests
from local_rerank import experiment

PORT = {'basic': 19271, 'trial': 19272}
BASIC = ['bm25', 'knn', 'sum', 'weighted', 'client_rrf', 'client_linear']
NATIVE = ['rrf', 'linear', 'rerank']
SEED = 1101


def bodies(text, vector, endpoint):
    native = requests(text, vector, endpoint)
    lex = native['bm25']['retriever']['standard']['query']
    knn = native['float']['retriever']['knn']

    def search(**kw):
        return dict(size=10, _source=False, **kw)

    inputs = [dict(native[m], size=50) for m in ('bm25', 'float')]
    return {
        'bm25': search(query=lex),
        'knn': search(knn=knn),
        'sum': search(query=lex, knn=knn),
        'weighted': search(
            query={'match': {'text': {'query': text, 'boost': 0.3}}}, knn=dict(knn, boost=0.7)
        ),
        'client_rrf': inputs,
        'client_linear': inputs,
        **{m: dict(native[m], size=10) for m in NATIVE},
    }


def fuse(branches, method):
    scores = {}
    for hits in branches:
        high, low = hits[0]['_score'], hits[-1]['_score']
        for i, hit in enumerate(hits, 1):
            if method == 'client_rrf':
                value = 1 / (60 + i)
            else:
                value = 0.5 * ((hit['_score'] - low) / (high - low) if high > low else 1)
            key = hit['_id']
            scores[key] = scores.get(key, 0) + value
    # Python's stable sort keeps the first appearance (BM25 first) on exact ties.
    return sorted(scores, key=scores.get, reverse=True)[:10]


def encode(obj):
    return json.dumps(obj, separators=(',', ':'), ensure_ascii=False, allow_nan=False).encode()


def post(conn, index, method, body, probe=False):
    multi = isinstance(body, list)
    if multi:
        path = index + '/_msearch'
        content = b''.join(b'{}\n' + encode(item) + b'\n' for item in body)
        media = 'application/x-ndjson'
    else:
        path = index + '/_search?request_cache=false'
        content = encode(body)
        media = 'application/json'
    conn.request('POST', path, content, {'Content-Type': media, 'Accept-Encoding': 'identity'})
    res = conn.getresponse()
    wire = res.read()
    obj = json.loads(wire)
    if probe:
        return [res.status, obj.get('error', {}).get('reason', '')]
    responses = obj['responses'] if multi else [obj]
    if res.status != 200 or len(responses) != (2 if multi else 1):
        raise ValueError(str(obj)[:400])
    if any(r.get('error') or r.get('timed_out') or r['_shards']['failed'] for r in responses):
        raise ValueError(str(obj)[:400])
    lists = [r['hits']['hits'] for r in responses]
    if multi:
        if any(len(x) != 50 for x in lists):
            raise ValueError('Truncated branch')
        order = fuse(lists, method)
    else:
        order = [hit['_id'] for hit in lists[0]]
    if len(set(order)) != 10 or len(order) != 10:
        raise ValueError('Expected 10 unique results')
    return order, len(content), len(wire), lists if multi else None


def batch(port, idx, method, tasks, workers, warm, audit):
    # Every worker keeps a connection. Warm the exact path before opening the gate.
    start = threading.Event()
    ready = threading.Barrier(workers + 1, timeout=150)

    def work(number):
        conn = http.client.HTTPConnection('127.0.0.1', port, timeout=90)
        out = {}
        try:
            for body in warm[number::workers]:
                post(conn, idx, method, body)
            ready.wait()
            start.wait(150)
            for q, body in tasks[number::workers]:
                before = time.perf_counter_ns()
                cpu = time.thread_time_ns()
                order, up, down, lists = post(conn, idx, method, body)
                cpu = time.thread_time_ns() - cpu
                elapsed = time.perf_counter_ns() - before
                out[q] = [round(elapsed / 1e6, 4), round(cpu / 1e6, 4), up, down, order]
                if audit is not None:
                    audit[q] = [[[h['_id'], h['_score']] for h in hits] for hits in lists]
            return out, time.perf_counter_ns()
        except Exception:
            ready.abort()
            start.set()
            raise
        finally:
            conn.close()

    with ThreadPoolExecutor(max_workers=workers) as pool:
        jobs = [pool.submit(work, i) for i in range(workers)]
        try:
            ready.wait()
        except threading.BrokenBarrierError:
            for f in jobs:
                if f.exception() and not isinstance(f.exception(), threading.BrokenBarrierError):
                    raise f.exception()
            raise
        t = time.perf_counter_ns()
        start.set()
        chunks = [job.result() for job in jobs]
    duration = max(stop for _, stop in chunks) - t
    return dict(
        seconds=round(duration / 1e9, 6), rows={q: r for rows, _ in chunks for q, r in rows.items()}
    )


def run(endpoint, output, quick):
    topics = json.loads((SF / 'topics.json').read_text())
    corpus = json.loads((SF / 'corpus.json').read_text())
    ids = json.loads((OUT / 'ids.json').read_text())
    matrix = np.fromfile(OUT / 'vectors.f32', dtype='<f4').reshape(len(ids), 384)
    if ids != sorted(corpus, key=int) or not np.allclose(np.linalg.norm(matrix, axis=1), 1):
        raise ValueError('Matrix mismatch')
    fields = {
        'text': {'type': 'text'},
        'fp': dict(
            type='dense_vector',
            dims=384,
            similarity='cosine',
            index=True,
            index_options=dict(type='hnsw', m=16, ef_construction=100),
        ),
    }
    dense = load_dense()

    def prepare(text):
        return bodies(text, predict(dense, [text])[0].tolist(), endpoint)

    ids_q = sorted(topics, key=int)[: 10 if quick else 300]
    data = {q: prepare(topics[q]['text']) for q in ids_q}
    warm = [
        prepare(s)
        for s in [
            'sleep and learning',
            'exercise and health',
            'human brain development',
            'cell growth',
            'vitamin D and bone health',
        ]
    ]
    report = dict(
        es='9.6.0',
        machine=platform.machine(),
        python=platform.python_version(),
        seed=SEED,
        files={
            p.name: hashlib.sha256(p.read_bytes()).hexdigest()
            for p in (SF / 'topics.json', SF / 'corpus.json', OUT / 'vectors.f32')
        },
        licenses={},
        probes={},
        branches={},
        runs=[],
    )
    output.parent.mkdir(parents=True, exist_ok=True)
    with ExitStack() as stack:
        indices = {}
        for tier, port in PORT.items():
            es = Cluster(port)
            license_info = es.call('GET', '/_license')['license']
            if es.license != tier or license_info['status'] != 'active':
                raise ValueError('Unexpected license')
            report['licenses'][tier] = {k: license_info[k] for k in ('type', 'status')}
            records = (
                (key, dict(text=' '.join(corpus[key]), fp=vec.tolist()))
                for key, vec in zip(ids, matrix)
            )
            idx = stack.enter_context(es.index(fields, records))
            indices[tier] = idx
            test = warm[0]
            checks = {m: post(es.http, idx, m, test[m], True) for m in BASIC + NATIVE[:2]}
            print(tier, checks, flush=True)
            for m, (status, reason) in checks.items():
                restricted = tier == 'basic' and m in NATIVE
                if status != (403 if restricted else 200) or (
                    restricted and 'license' not in reason
                ):
                    raise ValueError((tier, m, status, reason))
            report['probes'][tier] = checks
            report['branches'][tier] = {}
        designs = [('basic', m) for m in BASIC] + [('trial', m) for m in BASIC + NATIVE]
        # Reverse the order in round two. Use the same fixed subset for every load test.
        random.Random(SEED).shuffle(designs)
        subset = random.Random(SEED + 2).sample(ids_q, min(len(ids_q), 60))
        for workers, cohort in [(1, ids_q), (4, subset)]:
            for rep in range(1, 3):
                sequence = random.Random(SEED + rep).sample(cohort, len(cohort))
                for tier, m in designs if rep == 1 else reversed(designs):
                    audit = (
                        report['branches'][tier]
                        if workers == rep == 1 and m == 'client_rrf'
                        else None
                    )
                    part = batch(
                        PORT[tier],
                        indices[tier],
                        m,
                        [(q, data[q][m]) for q in sequence],
                        workers,
                        [x[m] for x in warm],
                        audit,
                    )
                    report['runs'].append(
                        dict(tier=tier, method=m, workers=workers, repeat=rep, **part)
                    )
                    print(workers, rep, tier, m, part['seconds'], flush=True)
                    output.with_suffix('.partial').write_bytes(encode(report))
        output.with_suffix('.partial').replace(output)
        print('Finished', len(report['runs']), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=Path('.cache/hybrid.json'))
    parser.add_argument('--quick', action='store_true', help='Smoke test on ten queries only')
    args = parser.parse_args()
    os.environ['ES_PORT'] = str(PORT['trial'])
    experiment(lambda endpoint: run(endpoint, args.output, args.quick))
