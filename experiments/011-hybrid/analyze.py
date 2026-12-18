"""Validate the trace, replay fusion, and export reproducible summaries."""

import argparse
import csv
import hashlib
import io
import json
import math
import random
from fractions import Fraction
from pathlib import Path

import numpy as np

DOCS = Path(__file__).resolve().parents[2] / 'docs'
COMMON = 'bm25 knn sum weighted client_rrf client_linear'.split()
DESIGN = {'basic': COMMON, 'trial': COMMON + ['rrf', 'linear', 'rerank']}


def quality(order, gold):
    weights = [1 / math.log2(i + 2) for i in range(10)]
    return sum(w for w, d in zip(weights, order) if d in gold) / sum(weights[: len(gold)])


def replay(branches, method):
    scores = {}
    for hits in branches:
        assert len(hits) == len(dict(hits)) == 50
        high, low = hits[0][1], hits[-1][1]
        for i, (doc, score) in enumerate(hits, 1):
            part = (
                Fraction(1, 60 + i)
                if method == 'rrf'
                else 0.5 * ((score - low) / (high - low) if high > low else 1)
            )
            scores[doc] = scores.get(doc, 0) + part
    return scores


def analyze(data):
    sf = DOCS / 'scifact'
    for name in ['topics.json', 'corpus.json']:
        assert hashlib.sha256((sf / name).read_bytes()).hexdigest() == data['files'][name]
    assert (
        hashlib.sha256((DOCS / 'retrieval/vectors.f32').read_bytes()).hexdigest()
        == data['files']['vectors.f32']
    )
    topics = json.loads((sf / 'topics.json').read_text())
    corpus = json.loads((sf / 'corpus.json').read_text())
    ids = sorted(topics, key=int)
    assert len(ids) == 300 and len(corpus) == 5183 and data['es'] == '9.6.0'
    subset = set(random.Random(data['seed'] + 2).sample(ids, 60))
    runs = {(r['tier'], r['method'], r['workers'], r['repeat']): r for r in data['runs']}
    assert len(runs) == len(data['runs']) == 60
    branches = data['branches']
    assert branches['basic'] == branches['trial'] and set(branches['basic']) == set(ids)
    report = dict(blocks=[], quality={}, comparisons={}, audit={})
    values, orders = {}, {}
    for tier, methods in DESIGN.items():
        assert data['licenses'][tier] == dict(type=tier, status='active')
        for m in DESIGN['trial'][:-1]:
            status, reason = data['probes'][tier][m]
            if m in methods:
                assert status == 200
            else:
                assert status == 403 and 'license' in reason
        for m in methods:
            key = tier + '/' + m
            rows = runs[tier, m, 1, 1]['rows']
            orders[key] = {q: rows[q][4] for q in ids}
            for q, order in orders[key].items():
                assert len(set(order)) == len(order) == 10 and all(d in corpus for d in order)
            if tier == 'trial' and m in COMMON:
                assert orders['basic/' + m] == orders[key]
            values[key] = np.array([quality(rows[q][4], topics[q]['relevant']) for q in ids])
            hits = sum(bool(set(rows[q][4][:5]).intersection(topics[q]['relevant'])) for q in ids)
            report['quality'][key] = dict(ndcg=round(float(values[key].mean()), 8), hits=hits)
            for workers in [1, 4]:
                for rep in [1, 2]:
                    block = runs[tier, m, workers, rep]
                    batch = block['rows']
                    assert set(batch) == (subset if workers == 4 else set(ids))
                    for q, row in batch.items():
                        assert row[4] == orders[key][q], (key, workers, rep, q)
                        assert all(x > 0 and math.isfinite(x) for x in row[:4])
                    n = len(batch)
                    latency = sorted(x[0] for x in batch.values())
                    pct = {f'p{p}_ms': latency[math.ceil(n * p / 100) - 1] for p in [50, 95, 99]}
                    costs = {
                        k: round(sum(x[i] for x in batch.values()) / n, 6)
                        for i, k in enumerate(['cpu_ms', 'request_B', 'response_B'], 1)
                    }
                    report['blocks'].append(
                        dict(
                            tier=tier,
                            method=m,
                            workers=workers,
                            repeat=rep,
                            n=n,
                            seconds=block['seconds'],
                            qps=round(n / block['seconds'], 4),
                            **pct,
                            **costs,
                            quality_n=len(ids),
                            **report['quality'][key],
                        )
                    )
    for m in ['rrf', 'linear']:
        changed, sets, ties, positions, numeric = [], [], 0, 0, 0
        for q in ids:
            a, b = (orders['trial/' + k][q] for k in ('client_' + m, m))
            score = replay(branches['trial'][q], m)
            assert sorted(score, key=score.get, reverse=True)[:10] == a
            numeric += sorted(score, key=lambda d: (-score[d], int(d)))[:10] == b
            if a != b:
                changed.append(q)
            if set(a) != set(b):
                sets.append(q)
            for x, y in zip(a, b):
                if x != y:
                    positions += 1
                    ties += score[x] == score[y]
        report['audit'][m] = dict(
            changed=changed,
            sets=sets,
            positions=positions,
            ties=ties,
            numericSecondaryMatches=numeric,
        )
    sample = np.random.default_rng(1101).integers(0, len(ids), (10000, len(ids)))
    for tier, pair in [
        ('basic', 'sum bm25'),
        ('basic', 'weighted bm25'),
        ('basic', 'client_rrf bm25'),
        ('basic', 'client_linear bm25'),
        ('basic', 'client_linear weighted'),
        ('trial', 'rrf client_rrf'),
        ('trial', 'linear client_linear'),
        ('trial', 'rerank rrf'),
    ]:
        a, b = [values[tier + '/' + m] for m in pair.split()]
        delta = a - b
        ci = np.quantile(delta[sample].mean(axis=1), [0.025, 0.975])
        report['comparisons'][tier + '/' + pair] = dict(
            delta=round(float(delta.mean()), 8),
            ci=ci.round(8).tolist(),
            wins=int(sum(delta > 0)),
            losses=int(sum(delta < 0)),
        )
    papers = {
        doc
        for method in ['rrf', 'client_rrf', 'linear', 'client_linear']
        for order in orders['trial/' + method].values()
        for doc in order
    }
    report['titles'] = {d: corpus[d][0] for d in sorted(papers, key=int)}
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--directory', type=Path, default=DOCS / 'hybrid')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    summary = analyze(json.loads((args.directory / 'trace.json').read_bytes()))
    csv_out = io.StringIO()
    writer = csv.DictWriter(csv_out, fieldnames=summary['blocks'][0].keys(), lineterminator='\n')
    writer.writeheader()
    writer.writerows(summary['blocks'])
    for file, content in [
        ('metrics.csv', csv_out.getvalue()),
        ('summary.json', json.dumps(summary, indent=2, allow_nan=False) + '\n'),
    ]:
        target = args.directory / file
        if args.check:
            if target.read_text() != content:
                raise ValueError('Stale report: ' + file)
        else:
            target.write_text(content)
    print('Verified 60 blocks, 10,800 timed requests and both candidate lists for all 300 queries.')
