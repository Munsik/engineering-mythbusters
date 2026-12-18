"""Audit new results using only the Python standard library."""
import csv
import hashlib
import json
import math
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT/'docs'


def data(path):
    return json.loads((DOCS/path).read_text(encoding='utf-8'))


class Native(unittest.TestCase):
    def test_engine(self):
        trace = data('native/scifact.json')
        topics = data('scifact/topics.json')
        analysis = data('native/analysis.json')
        self.assertEqual(trace['es'], '9.6.0')
        self.assertEqual(trace['results'].keys(), topics.keys())
        self.assertEqual(len(trace['metrics']), 10)
        for m, stats in trace['metrics'].items():
            times, scores, overlaps, hits = [], [], [], 0
            scoped = m in ('pre','post','filtered')
            for q, row in trace['results'].items():
                ids = row['lists'][m]
                times.append(row['ms'][m])
                self.assertEqual(len(ids), len(set(ids)))
                self.assertLessEqual(len(ids), 10 if scoped or m == 'rerank' else 50)
                if m != 'post':
                    self.assertEqual(len(ids), 10 if scoped or m == 'rerank' else 50)
                if scoped:
                    self.assertTrue(all(int(d)%10 == 0 for d in ids))
                if m == 'rerank':
                    self.assertTrue(set(ids).issubset(row['lists']['rrf'][:30]))
                gold = topics[q]['relevant']
                ideal = sum(1/math.log2(j+2) for j in range(min(10, len(gold))))
                scores.append(sum(1/math.log2(j+2) for j,d in enumerate(ids[:10]) if d in gold)/ideal)
                hits += bool(set(ids[:5]).intersection(gold))
                reference = row['lists']['filtered' if scoped else 'exact'][:10]
                overlaps.append(len(set(ids[:10]).intersection(reference))/10)
            self.assertEqual(sorted(times)[284], stats['p95'])
            self.assertEqual(sorted(times)[149], stats['p50'])
            if 'overlap10' in stats:
                self.assertAlmostEqual(sum(overlaps)/300, stats['overlap10'])
            if not scoped:
                self.assertAlmostEqual(sum(scores)/300, stats['ndcg'])
                self.assertEqual(hits, stats['hits5'])
                self.assertAlmostEqual(stats['ndcg'], analysis['native'][m]['ndcg'])
        self.assertAlmostEqual(trace['rankEval'], trace['metrics']['bm25']['ndcg'])

    def test_korean_pilot(self):
        fixture = ROOT/'experiments/native/service.tsv'
        raw = data('native/service.json')
        self.assertEqual(hashlib.sha256(fixture.read_bytes()).hexdigest(),raw['fixture'])
        rows = raw['rows']
        self.assertEqual(len(data('native/service-en.json')), len(rows))
        self.assertEqual(len(rows), 36)
        self.assertEqual(sum(r['id']=='-' for r in rows),6)
        ids = {r['id'] for r in rows if r['article']}
        self.assertEqual(len(ids),30)
        for r in rows:
            self.assertEqual('retry' in r, r['nori']['answer']=='NONE')
            for m,source in [('nori','nori'),('rrf','rrf'),('retry','large')]:
                if m in r:
                    answer = r[m]
                    self.assertEqual(answer['context'],r['lists'][source][:3])
                    self.assertEqual(answer['supported'],answer['answer'] in answer['context'])
            for result in r['lists'].values():
                self.assertTrue(set(result)<=ids)
                self.assertEqual(len(result), len(set(result)))

    def test_recheck(self):
        old = data('retrieval/run.json')['results']
        with (DOCS/'retrieval/recheck.csv').open(encoding='utf-8-sig') as fh:
            rows = list(csv.DictReader(fh))
        self.assertEqual(len(rows), 300)
        self.assertEqual({r['query_id'] for r in rows},set(old))
        self.assertEqual(sum(int(r['bm25_top10_exact']) for r in rows), 81)
        for row in rows:
            for method,ms in old[row['query_id']]['ms'].items():
                self.assertEqual(ms,float(row['published_ms_'+method]))
