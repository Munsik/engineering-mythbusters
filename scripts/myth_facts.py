"""Collect the numbers behind the myth board from the published experiment files.

The page reads docs/myths/facts.json. Every value here is copied or counted from
recorded runs. Nothing is measured again. Run with --check to confirm the
published file matches the sources.
"""
import json
import math
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
docs = root / 'docs'
target = docs / 'myths' / 'facts.json'


def load(name):
    return json.loads((docs / name).read_text(encoding='utf8'))


def r4(x):
    return round(x, 4)


def contrast(c):
    return {
        'mean': r4(c['mean']),
        'ci': [r4(c['ci'][0]), r4(c['ci'][1])],
        'better': c['wins'],
        'same': c['ties'],
        'worse': c['losses'],
    }


def rerank_depth():
    s = load('scifact/summary.json')
    windows = ['0', '10', '30', '50']
    misses = load('retrieval/run.json')['misses']
    rescued = {
        w: sum(1 for q in misses if s['topics'][q][w]['ndcg'] > 0) for w in windows
    }
    return {
        'windows': [int(w) for w in windows],
        'ndcg': [r4(s['metrics'][w]['ndcg']) for w in windows],
        'p95': [round(s['metrics'][w]['p95'], 1) for w in windows],
        'from30to50': contrast(s['contrasts']['30-50']),
        'misses': len(misses),
        'missesScoredAfterRerank': rescued,
    }


def recovery():
    s = load('retrieval/summary.json')
    m = s['metrics']
    methods = ['bm25', 'dense', 'hybrid', 'rerank']
    topics = s['topics']
    below_best = sum(
        1
        for q in topics.values()
        if q['hybrid']['ndcg'] < max(q['bm25']['ndcg'], q['dense']['ndcg']) - 1e-12
    )
    above_both = sum(
        1
        for q in topics.values()
        if q['hybrid']['ndcg'] > max(q['bm25']['ndcg'], q['dense']['ndcg']) + 1e-12
    )
    return {
        'ndcg': {k: r4(m[k]['ndcg']) for k in methods},
        'rescued50': {k: m[k]['rescued50'] for k in methods},
        'rescued10': {k: m[k]['rescued10'] for k in methods},
        'lost50': {k: m[k]['lost50'] for k in methods},
        'bm25ToHybrid': contrast(s['contrasts']['bm25-hybrid']),
        'denseToHybrid': contrast(s['contrasts']['dense-hybrid']),
        'hybridBelowBest': below_best,
        'hybridAboveBoth': above_both,
        'queries': len(topics),
        'q800': {k: topics['800'][k]['first'] for k in methods},
    }


def deadline():
    rows = load('retrieval/run.json')['results']
    topics = load('scifact/topics.json')
    methods = ['bm25', 'dense', 'hybrid', 'rerank']
    budgets = [5, 10, 20, 50, 100, 550, 1000]
    out = {'budgets': budgets, 'depths': [1, 5], 'grid': {}, 'p95': {}}
    for m in methods:
        times = sorted(r['ms'][m] for r in rows.values())
        out['p95'][m] = round(times[math.ceil(len(times) * 0.95) - 1], 1)
    for k in out['depths']:
        for ms in budgets:
            cell = {}
            for m in methods:
                cell[m] = sum(
                    1
                    for q, r in rows.items()
                    if r['ms'][m] <= ms
                    and any(d in topics[q]['relevant'] for d in r[m][:k])
                )
            fits = [m for m in methods if out['p95'][m] <= ms]
            best = sorted(fits, key=lambda m: (-cell[m], out['p95'][m]))
            cell['best'] = best[0] if best else None
            out['grid'][f'{k}/{ms}'] = cell
    out['queries'] = len(rows)
    return out


def basic():
    s = load('hybrid/summary.json')
    probes = json.loads((docs / 'hybrid/trace.json').read_text(encoding='utf8'))['probes']
    order = ['bm25', 'knn', 'sum', 'weighted', 'client_rrf', 'client_linear', 'rrf', 'linear']
    q = s['quality']
    single = {
        (b['tier'], b['method']): b for b in s['blocks'] if b['workers'] == 1 and b['repeat'] == 1
    }

    def body(tier, method):
        b = single[(tier, method)]
        return round(b['request_B'] + b['response_B'])

    return {
        'methods': order,
        'status': {t: {m: probes[t][m][0] for m in order} for t in ('basic', 'trial')},
        'ndcg': {
            t: {m: r4(q[f'{t}/{m}']['ndcg']) for m in order if f'{t}/{m}' in q}
            for t in ('basic', 'trial')
        },
        'hits5': {
            t: {m: q[f'{t}/{m}']['hits'] for m in order if f'{t}/{m}' in q}
            for t in ('basic', 'trial')
        },
        'bytes': {m: body('trial', m) for m in ('client_rrf', 'rrf', 'client_linear', 'linear')},
        'tieAudit': {
            m: {'queries': len(a['changed']), 'sets': len(a['sets']), 'positions': a['positions'], 'ties': a['ties']}
            for m, a in s['audit'].items()
        },
    }


def native():
    sc = load('native/scifact.json')
    an = load('native/analysis.json')
    m = sc['metrics']
    n = len(sc['results'])
    dims = 384
    return {
        'queries': n,
        'fusion': {
            k: {
                'ndcg': r4(an['native'][k]['ndcg']),
                'hits5': an['native'][k]['hits5'],
                'delta': r4(an['native'][k]['delta']),
                'ci': [r4(x) for x in an['native'][k]['ci']],
            }
            for k in ('bm25', 'rrf', 'linear', 'rerank')
        },
        'vectors': {
            k: {
                'ndcg': r4(m[k]['ndcg']),
                'hits5': m[k]['hits5'],
                'overlap10': r4(m[k]['overlap10']),
                'p95': round(m[k]['p95'], 2),
            }
            for k in ('exact', 'float', 'int8')
        },
        'diskBytes': {'float': sc['vectorBytes']['fp'], 'int8': sc['vectorBytes']['i8']},
        # Estimate from the Elastic formula, not a measurement. 5,183 documents.
        'ramEstimate': {
            'documents': 5183,
            'dims': dims,
            'float': 5183 * dims * 4 + 5183 * 4 * 16,
            'int8': 5183 * (dims + 16) + 5183 * 4 * 16,
        },
        'filter': {
            k: {'overlap10': r4(m[k]['overlap10']), 'p95': round(m[k]['p95'], 2)}
            for k in ('pre', 'filtered', 'post')
        },
        'selective': {
            'policies': ['hybrid', '10', '5', '3', '1', 'rerank'],
            'ndcg': {k: r4(v['ndcg']) for k, v in an['policy'].items()},
            'hits5': {k: v['hits5'] for k, v in an['policy'].items()},
            'calls': an['calls'],
            'ci': {k: [r4(x) for x in v['ci']] for k, v in an['policy'].items()},
        },
    }


def korean():
    rows = load('native/service.json')['rows']
    pos = [r for r in rows if r['id'] != '-']
    neg = [r for r in rows if r['id'] == '-']
    methods = ['nori', 'joined', 'small', 'large', 'rrf', 'linear']
    hits = {
        str(k): {m: sum(1 for r in pos if r['id'] in r['lists'][m][:k]) for m in methods}
        for k in (1, 3, 5)
    }

    def decision(r, m):
        return r.get(m) or r['nori']

    routing = {}
    for m in ('nori', 'retry', 'rrf'):
        routing[m] = {
            'correct': sum(
                1 for r in pos if decision(r, m)['answer'] == r['id'] and decision(r, m)['supported']
            ),
            'declined': sum(1 for r in neg if decision(r, m)['answer'] == 'NONE'),
            'calls': len(rows) + (sum(1 for r in rows if r.get('retry')) if m == 'retry' else 0),
        }
    return {
        'answerable': len(pos),
        'unanswerable': len(neg),
        'hits': hits,
        'noSpaceChanged': sum(1 for r in pos if r['lists']['joined'] != r['lists']['nori']),
        'routing': routing,
    }


def build():
    return {
        'rerankDepth': rerank_depth(),
        'recovery': recovery(),
        'deadline': deadline(),
        'basic': basic(),
        'native': native(),
        'korean': korean(),
    }


def main():
    facts = json.dumps(build(), ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n'
    if '--check' in sys.argv:
        if target.read_text(encoding='utf8') != facts:
            sys.exit('docs/myths/facts.json is out of date. Run python3 scripts/myth_facts.py')
        print('myth facts match the published sources')
        return
    target.parent.mkdir(exist_ok=True)
    target.write_text(facts, encoding='utf8')
    print('wrote', target.relative_to(root))


if __name__ == '__main__':
    main()
