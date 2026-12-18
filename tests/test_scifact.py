"""Validate the recorded measurement independently, with the Python standard library."""
import hashlib
import json
import math
import statistics
import unittest
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / 'docs'


def read(name):
    return json.loads((DOCS/'scifact'/(name+'.json')).read_text(encoding='utf8'))


class SciFactTests(unittest.TestCase):
    def test_replay(self):
        docs, topics, data, summary = map(read, ('corpus', 'topics', 'run', 'summary'))
        results = data['results']
        self.assertEqual(len(docs), 5183)
        self.assertEqual(len(topics), 300)
        self.assertEqual(sum(len(q['relevant']) for q in topics.values()), 339)
        self.assertEqual(results.keys(), topics.keys())
        self.assertEqual(summary['topics'].keys(), topics.keys())
        for q, entry in results.items():
            pool = entry['pool']
            gold = set(topics[q]['relevant'])
            self.assertTrue(gold and gold <= docs.keys())
            self.assertTrue(set(pool) <= docs.keys())
            self.assertEqual(len(set(pool)), len(pool))
            self.assertLessEqual(len(pool), 50)
            self.assertEqual(set(entry['runs']), {'0','10','30','50'})
            for w, row in entry['runs'].items():
                scores = row['logits']
                self.assertTrue(all(map(math.isfinite, scores)))
                self.assertEqual(len(scores), min(len(pool), int(w)))
                self.assertTrue(0 < row['searchMs'] <= row['ms'] < math.inf)
                head = [pool[i] for i in sorted(range(len(scores)), key=lambda i: -scores[i])]
                top = (head + pool[len(scores):])[:10]
                self.assertEqual(top, row['top'])
                matches = [r for r, key in enumerate(top, 1) if key in gold]
                gain = sum(1/math.log2(r+1) for r in matches)
                ideal = sum(1/math.log2(r+2) for r in range(min(len(gold), 10)))
                metrics = summary['topics'][q][w]
                self.assertAlmostEqual(metrics['ndcg'], gain/ideal)
                self.assertAlmostEqual(metrics['mrr'], 1/matches[0] if matches else 0)
                self.assertAlmostEqual(metrics['recall'], len(matches)/len(gold))
        for w, s in summary['metrics'].items():
            elapsed = sorted(x['runs'][w]['ms'] for x in results.values())
            self.assertEqual(s['p95'], elapsed[284])
            self.assertEqual(s['p50'], elapsed[149])
            for key in ('ndcg','mrr','recall'):
                self.assertAlmostEqual(s[key],statistics.mean(x[w][key] for x in summary['topics'].values()))
        self.assertEqual(len(summary['contrasts']), 6)
        for key, stats in summary['contrasts'].items():
            a,b = key.split('-')
            changes = [x[b]['ndcg']-x[a]['ndcg'] for x in summary['topics'].values()]
            self.assertAlmostEqual(statistics.mean(changes), stats['mean'])
            self.assertEqual(sum(v>0 for v in changes), stats['wins'])
            self.assertEqual(sum(v<0 for v in changes), stats['losses'])
            self.assertEqual(changes.count(0), stats['ties'])
            self.assertTrue(-1 <= stats['ci'][0] <= stats['ci'][1] <= 1)

    def test_local_assets(self):
        vendor = DOCS/'live'/'vendor'
        for row in (vendor/'SHA256SUMS').read_text().splitlines():
            sha, name = row.split()
            self.assertEqual(sha, hashlib.sha256((vendor/name).read_bytes()).hexdigest())

