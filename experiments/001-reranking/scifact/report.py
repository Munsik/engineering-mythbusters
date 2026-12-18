"""Independent TREC cross-check and paired query bootstrap."""
import json
import math
from pathlib import Path

import numpy as np
import pytrec_eval

OUT = Path(__file__).resolve().parents[3] / 'docs' / 'scifact'
WINDOWS = ['0', '10', '30', '50']


def load(name):
    return json.loads((OUT / (name + '.json')).read_text(encoding='utf8'))


def metrics(top, gold):
    ranks = [i for i, d in enumerate(top, 1) if d in gold]
    ideal = sum(1 / math.log2(i+2) for i in range(min(10, len(gold))))
    return {'ndcg': sum(1 / math.log2(i+1) for i in ranks) / ideal,
            'mrr': 1/ranks[0] if ranks else 0, 'recall': len(ranks)/len(gold)}


def generate():
    topics, data = load('topics'), load('run')['results']
    assert len(topics) == 300 and topics.keys() == data.keys()
    ids = sorted(topics, key=int)
    truth = {q: {d: 1 for d in topics[q]['relevant']} for q in ids}
    evaluator = pytrec_eval.RelevanceEvaluator(truth, {'ndcg_cut_10', 'recip_rank', 'recall_10'})
    totals, per_topic, contrasts = {}, {}, {}
    for w in WINDOWS:
        trec = {}
        times = []
        for q in ids:
            row = data[q]['runs'][w]
            scores = metrics(row['top'], truth[q])
            per_topic.setdefault(q, {})[w] = scores
            times.append(row['ms'])
            if row['top']:
                trec[q] = {d: float(10-i) for i, d in enumerate(row['top'])}
        checked = evaluator.evaluate(trec)
        for q in ids:
            for local, other in [('ndcg','ndcg_cut_10'), ('mrr','recip_rank'), ('recall','recall_10')]:
                assert abs(per_topic[q][w][local] - checked.get(q, {}).get(other, 0)) < 1e-9
        totals[w] = {key: float(np.mean([per_topic[q][w][key] for q in ids]))
                     for key in ('ndcg', 'mrr', 'recall')}
        for n in (50, 95):
            totals[w]['p'+str(n)] = sorted(times)[math.ceil(n/100 * len(times))-1]
    samples = np.random.default_rng(317).integers(0, len(ids), (10000, len(ids)))
    for i, a in enumerate(WINDOWS):
        for b in WINDOWS[i+1:]:
            diff = np.array([per_topic[q][b]['ndcg']-per_topic[q][a]['ndcg'] for q in ids])
            ci = np.percentile(diff[samples].mean(axis=1), [2.5, 97.5])
            contrasts[a+'-'+b] = {'mean': float(diff.mean()), 'ci': ci.tolist(),
                                   'wins': int(sum(diff>0)), 'ties': int(sum(diff==0)),
                                   'losses': int(sum(diff<0))}
    summary = {'metrics': totals, 'contrasts': contrasts,
               'recall50': float(np.mean([len(set(data[q]['pool']) & truth[q].keys())/len(truth[q]) for q in ids])),
               'misses': sum(not set(data[q]['pool']).intersection(truth[q]) for q in ids),
               'shortPools': sum(len(data[q]['pool']) < 50 for q in ids)}
    print(json.dumps(summary, indent=2))
    summary['topics'] = per_topic
    (OUT/'summary.json').write_text(json.dumps(summary, separators=(',', ':'), allow_nan=False)+'\n')


if __name__ == '__main__':
    generate()

