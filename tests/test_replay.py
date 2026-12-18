"""Check the published experiment without installing the model or Elasticsearch."""
import importlib.util
import json
import math
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    'experiment', ROOT / 'experiments' / '001-reranking' / 'benchmark.py')
exp = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(exp)
DATA = json.loads((ROOT / 'docs' / 'results.json').read_text(encoding='utf8'))


class TestReplay(unittest.TestCase):
    def test_inputs_and_splits(self):
        self.assertEqual(DATA['passages'], exp.table('passages'))
        ids = {x['id'] for x in DATA['passages']}
        self.assertEqual(len(ids), 80)
        queries = exp.table('queries')
        self.assertEqual(len(queries), 20)
        test = [q for q in queries if q['split'] == 'test']
        self.assertEqual(len(test), 15)
        self.assertEqual(len(DATA['queries']), 15)
        for original, saved in zip(test, DATA['queries']):
            self.assertEqual(original, {k: saved[k] for k in original})
            self.assertEqual(exp.grades(saved['id']), saved['labels'])
            self.assertTrue(set(saved['labels']) <= ids)
            self.assertTrue(set(saved['pool']) <= ids)
            self.assertEqual(len(set(saved['pool'])), 50)
            self.assertEqual(len(saved['pool']), 50)

    def test_metric(self):
        labels = {'a': 2, 'b': 1}
        self.assertEqual(exp.ndcg(['a', 'b'], labels), 1)
        self.assertEqual(exp.ndcg(['c'] * 10 + ['a'], labels), 0)
        self.assertAlmostEqual(exp.ndcg(['a'], labels), 3 / (3 + 1/math.log2(3)))

    def test_rankings_and_timing(self):
        for q in DATA['queries']:
            self.assertEqual(set(q['runs']), {'0', '10', '30', '50'})
            for w in exp.WINDOWS:
                r = q['runs'][str(w)]
                self.assertEqual(len(r['logits']), w)
                self.assertTrue(all(math.isfinite(x) for x in r['logits']))
                order = sorted(range(w), key=lambda i: -r['logits'][i])
                top = ([q['pool'][i] for i in order] + q['pool'][w:])[:10]
                self.assertEqual(top, r['top'])
                self.assertAlmostEqual(exp.ndcg(top, q['labels']), r['ndcg'])
                self.assertEqual(len(r['ms']), 5)
                self.assertEqual(len(r['searchMs']), 5)
                for total, search in zip(r['ms'], r['searchMs']):
                    self.assertTrue(0 < search <= total < math.inf)


if __name__ == '__main__':
    unittest.main()
