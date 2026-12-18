"""Reconstruct all four lists, metrics and the original recovery cohort."""
import csv
import hashlib
import json
import math
import statistics
import unittest
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / 'docs'
HERE = DOCS / 'retrieval'


def read(name):
    return json.loads((DOCS / name).read_text(encoding='utf8'))


class Recovery(unittest.TestCase):
    def test_assets(self):
        self.assertEqual(read('retrieval/ids.json'), sorted(read('scifact/corpus.json'), key=int))
        raw = (HERE / 'vectors.f32').read_bytes()
        self.assertEqual(len(raw), 5183 * 384 * 4)
        self.assertEqual(hashlib.sha256((HERE / 'encoder.onnx').read_bytes()).hexdigest(),
                         'b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21')

    def test_recovery(self):
        old = read('scifact/run.json')['results']
        topics = read('scifact/topics.json')
        saved = read('retrieval/rankings.json')
        report = read('retrieval/metrics.json')
        report['topics'] = {q: {} for q in topics}
        ids = set(read('retrieval/ids.json'))
        misses = {q for q in topics if set(topics[q]['relevant']).isdisjoint(old[q]['pool'])}
        self.assertEqual(len(misses), 36)
        self.assertEqual(saved.keys(), topics.keys())
        methods = ['bm25', 'dense', 'hybrid', 'rerank']
        hits = {m: set() for m in methods}
        visible = {m: set() for m in methods}
        for q, row in saved.items():
            self.assertEqual(row['bm25'], old[q]['pool'])
            both = set(row['bm25'] + row['dense'])
            def score(d):
                return sum(1 / (61 + seq.index(d)) for seq in (row['bm25'],row['dense']) if d in seq)
            self.assertEqual(sorted(both,key=lambda d:(-score(d),d))[:50], row['hybrid'])
            self.assertEqual(len(row['logits']), 30)
            self.assertTrue(all(math.isfinite(s) for s in row['logits']))
            head = [row['hybrid'][i] for i in sorted(range(30),key=lambda j:-row['logits'][j])]
            self.assertEqual(row['rerank'], head + row['hybrid'][30:])
            gold = topics[q]['relevant']
            for m in methods:
                order = row[m]
                self.assertEqual(len(order), 50)
                self.assertEqual(len(set(order) & ids), 50)
                ranks = [i+1 for i, key in enumerate(order) if key in gold]
                if ranks:
                    hits[m].add(q)
                if ranks and ranks[0] <= 10:
                    visible[m].add(q)
                top = [i for i in ranks if i <= 10]
                ideal = sum(1/math.log2(2+i) for i in range(min(10,len(gold))))
                report['topics'][q][m] = {
                    'first': ranks[0] if ranks else None,
                    'ndcg': sum(1/math.log2(1+i) for i in top)/ideal,
                    'mrr': 1/top[0] if top else 0,
                    'r10': len(top)/len(gold),
                    'r50': len(ranks)/len(gold)
                }
        for m in methods:
            t = report['metrics'][m]
            self.assertEqual(t['hits50'], len(hits[m]))
            self.assertEqual(t['hits10'], len(visible[m]))
            self.assertEqual(t['rescued50'], len(hits[m] & misses))
            self.assertEqual(t['rescued10'], len(visible[m] & misses))
            self.assertEqual(t['lost50'], len(hits['bm25'] - hits[m]))
            self.assertTrue(0 < t['p50'] <= t['p95'])
            for k in ('ndcg','mrr','r10','r50'):
                self.assertAlmostEqual(t[k], statistics.mean(row[m][k] for row in report['topics'].values()))
        with (HERE / 'recovery.csv').open(encoding='utf8') as f:
            recovery = list(csv.reader(f))[1:]
        self.assertEqual(len(recovery), 36)
        self.assertEqual({r[0] for r in recovery}, misses)
        for q, gold, *ranks in recovery:
            self.assertEqual(gold.split(),topics[q]['relevant'])
            self.assertEqual(ranks,[str(report['topics'][q][m]['first'] or '') for m in methods])
