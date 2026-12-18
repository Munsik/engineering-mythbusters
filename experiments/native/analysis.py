"""Derive all reviewed contrasts from the released rankings. No search or tuning."""
import json
from pathlib import Path
import numpy as np

DOCS = Path(__file__).resolve().parents[2]/'docs'


def load(path):
    return json.loads((DOCS/path).read_text())


def build():
    topics = load('scifact/topics.json')
    original = load('retrieval/run.json')['results']
    native = load('native/scifact.json')['results']
    qs = sorted(topics,key=int)
    draws = np.random.default_rng(317).integers(0,len(qs),(10000,len(qs)))
    def calculate(lists, baseline):
        def scores(q, order):
            gold = topics[q]['relevant']
            denom = sum(1/np.log2(i+2) for i in range(min(len(gold),10)))
            return sum(1/np.log2(i+2) for i,d in enumerate(order[:10]) if d in gold)/denom
        values = {m: np.array([scores(q,rankings[q]) for q in qs]) for m,rankings in lists.items()}
        result = {}
        for m,v in values.items():
            diff = v-values[baseline]
            result[m] = dict(ndcg=v.mean(), delta=diff.mean(), ci=np.percentile(diff[draws].mean(axis=1),
                             [2.5,97.5]).tolist(), hits5=sum(bool(set(lists[m][q][:5]) &
                             set(topics[q]['relevant'])) for q in qs))
        return result
    methods = {m: {q:native[q]['lists'][m] for q in qs} for m in ['bm25','exact','float','int8','rrf','linear']+(['rerank'] if next(iter(native.values()))['lists'].get('rerank') else [])}
    replay = {m:{q:original[q][m] for q in qs} for m in ['hybrid','rerank']}
    counts = {'hybrid':0,'rerank':len(qs)}
    for cutoff in [1,3,5,10]:
        name = str(cutoff)
        replay[name] = {}
        counts[name] = 0
        for q in qs:
            row = original[q]
            call = not set(row['bm25'][:cutoff]).intersection(row['dense'][:cutoff])
            replay[name][q] = row['rerank' if call else 'hybrid']
            counts[name] += int(call)
    return dict(native=calculate(methods,'bm25'), policy=calculate(replay,'hybrid'), calls=counts)


if __name__ == '__main__':
    print(json.dumps(build(), indent=2, allow_nan=False))
