"""Recalculate quality, recovery and paired intervals from a replay or a new measured run."""
import itertools
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2] / 'docs'
OUT = ROOT / 'retrieval'
METHODS = ('bm25', 'dense', 'hybrid', 'rerank')


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def evaluate(rows):
    topics = read(ROOT/'scifact/topics.json')
    baseline = read(ROOT/'scifact/run.json')['results']
    ids = sorted(topics, key=int)
    assert len(ids) == 300 and rows.keys() == topics.keys()
    assert all(rows[q]['bm25'] == baseline[q]['pool'] for q in ids)
    metrics, ndcg, contrasts = {}, {}, {}
    for method in METHODS:
        scores = []
        for q in ids:
            gold = set(topics[q]['relevant'])
            ranking = rows[q][method]
            assert len(set(ranking)) == len(ranking) == 50
            ranks = [i for i, d in enumerate(ranking, 1) if d in gold]
            top = [i for i in ranks if i <= 10]
            ideal = sum(1/math.log2(i+2) for i in range(min(10, len(gold))))
            scores.append([sum(1/math.log2(i+1) for i in top)/ideal,
                           1/top[0] if top else 0, len(top)/len(gold), len(ranks)/len(gold)])
        a = np.array(scores)
        ndcg[method] = a[:, 0]
        ten, fifty = a[:, 2] > 0, a[:, 3] > 0
        if method == 'bm25':
            original = fifty.copy()
            assert original.sum() == 264
        result = dict(zip(('ndcg', 'mrr', 'r10', 'r50'), a.mean(axis=0).tolist()))
        result.update(hits50=int(fifty.sum()), hits10=int(ten.sum()),
                      rescued50=int((fifty & ~original).sum()), rescued10=int((ten & ~original).sum()),
                      lost50=int((~fifty & original).sum()))
        if 'ms' in rows[ids[0]]:
            times = sorted(rows[q]['ms'][method] for q in ids)
            result.update(p50=times[149], p95=times[284])
        metrics[method] = result
    samples = np.random.default_rng(317).integers(0, len(ids), (10000, len(ids)))
    for left, right in itertools.combinations(METHODS, 2):
        diff = ndcg[right] - ndcg[left]
        ci = np.percentile(diff[samples].mean(axis=1), [2.5, 97.5])
        contrasts[left+'-'+right] = dict(mean=float(diff.mean()), ci=ci.tolist(),
                                         wins=int((diff>1e-12).sum()),
                                         ties=int((abs(diff)<=1e-12).sum()),
                                         losses=int((diff < -1e-12).sum()))
    return dict(metrics=metrics, contrasts=contrasts)


if __name__ == '__main__':
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT/'run.json'
    data = read(source)
    result = evaluate(data.get('results', data))
    print(json.dumps(result, indent=2))
    if len(sys.argv) == 1:
        reference = read(OUT/'metrics.json')
        for group, methods in result.items():
            for method, values in methods.items():
                for key, value in values.items():
                    np.testing.assert_allclose(value, reference[group][method][key],
                                               atol=1e-10, rtol=0, err_msg=method+' '+key)
        print('Verified all published quality measures, timing percentiles and six paired comparisons.')
