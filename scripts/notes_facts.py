"""Collect the Engineering Notes measurements used by the myth board.

Engineering Notes publishes its raw results next to each article. This script
reads those files from a checkout of Munsik/engineering-notes at the commit
below, checks every file against its recorded SHA-256, and writes
docs/myths/notes-facts.json. Nothing is measured again.

    git clone https://github.com/Munsik/engineering-notes /tmp/notes
    git -C /tmp/notes checkout <COMMIT>
    python3 scripts/notes_facts.py --notes /tmp/notes          # write
    python3 scripts/notes_facts.py --notes /tmp/notes --check  # verify

Without --notes, --check only confirms that the published file is well formed.
"""
import hashlib
import json
import sys
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from statistics import median

COMMIT = '8261b4abce6278db30227b168e53723195e7247f'
REPO = 'https://github.com/Munsik/engineering-notes'
root = Path(__file__).resolve().parents[1]
target = root / 'docs' / 'myths' / 'notes-facts.json'

UDP = [f'labs/replay/results/udp-{r}-{m}-{rate}.json' for r in (1, 2) for m in ('direct', 'pair', 'stop') for rate in (500, 8000)]
PATHS = [
    f'labs/controlled/results/path-{r}-{name}.json'
    for r in (1, 2)
    for name in ('direct-256', 'pair-64', 'pair-256', 'stop-256')
]
SOURCES = [
    'labs/search/synonyms/results/exp_a.json',
    'labs/search/synonyms/results/exp_c.json',
    'labs/search/synonyms/results/exp_h.json',
    'labs/replay/results/nori1.json',
    'labs/replay/results/nori2.json',
    'labs/search/model-dependency/results/ech-9.5.5.json',
    'labs/replay/results/answer1.json',
    'labs/replay/results/answer2.json',
    'labs/replay/results/failure1.json',
    'labs/replay/results/failure2.json',
    'labs/ops-checks/results/alerts.json',
    'labs/ops-checks/results/windows.json',
    'labs/ops-checks/results/explicit.json',
    *UDP,
    *PATHS,
]


class Notes:
    def __init__(self, base):
        self.base = Path(base)
        self.digests = {}

    def load(self, path):
        raw = (self.base / path).read_bytes()
        self.digests[path] = hashlib.sha256(raw).hexdigest()
        return json.loads(raw)


def synonyms(n):
    live = n.load('labs/search/synonyms/results/exp_h.json')
    strict = n.load('labs/search/synonyms/results/exp_c.json')
    modes = n.load('labs/search/synonyms/results/exp_a.json')
    bad = strict['2_put_bad_rule_response']
    return {
        'live': {
            'countBefore': live['before_count'],
            'countAfter': live['after_count'],
            'searchAfter': live['after_search_size10'],
            'countAfterClear': live['after_clear_count'],
            'cacheHitsBefore': live['rc_before']['hit_count'],
            'cacheHitsAfter': live['rc_after']['hit_count'],
        },
        'strict': {
            'putResult': bad['result'],
            'reloadFailed': bad['reload_analyzers_details']['_shards']['failed'],
            'rulesStored': strict['2_set_after_put']['count'],
            'searchBeforeReopen': strict['2_search_노트북(이전 analyzer로 계속 동작)'],
            'healthAfterReopen': strict['3_health_after_reopen'],
            'healthAfterDelete': strict['4_health_after_rule_delete'],
            'healthAfterSecondReopen': strict['5_health_after_close_open'],
        },
        # Does the 노트북 ↔ 랩탑 rule survive each Nori decompound mode?
        'ruleKept': {mode: '랩탑' in modes[mode]['노트북'] for mode in ('discard', 'mixed', 'none')},
        'mixedStrict': modes['mixed_lenient_false']['health'],
    }


def nori(n):
    runs = [n.load(f'labs/replay/results/nori{r}.json')['exp_c.json'] for r in (1, 2)]
    modes = ['discard', 'mixed', 'none', 'standard']
    first = runs[0]
    for run in runs[1:]:
        assert run['match'] == first['match'], 'match counts differ between runs'
        assert run['match_phrase'] == first['match_phrase'], 'phrase counts differ between runs'
    return {
        'modes': modes,
        'titleBytes': [{m: run['size'][m]['title'] for m in modes} for run in runs],
        'queries': list(first['match']),
        'match': first['match'],
        'phrase': first['match_phrase'],
        'truth': first['truth_by_category'],
    }


def model_swap(n):
    d = n.load('labs/search/model-dependency/results/ech-9.5.5.json')
    same = d['update_inference_id']['same_dims_v3_to_v5_small']
    diff = d['update_inference_id']['diff_dims_nano_768_to_v5_small_1024']
    new = d['alias_switch']['new_index_direct']
    return {
        'before': {'section': same['search_before_update']['sec_hit1'], 'document': same['search_before_update']['doc_hit1']},
        'swapped': {'section': same['search_after_update']['sec_hit1'], 'document': same['search_after_update']['doc_hit1']},
        'reindexed': {'section': new['sec_hit1'], 'document': new['doc_hit1']},
        'sections': d['alias_switch']['reindex_v3_to_v5_small']['docs'],
        'sameDimsAccepted': same['result'].startswith('accepted'),
        'otherDimsRejected': diff['result'].startswith('rejected'),
    }


def context(n):
    out = []
    for r in (1, 2):
        rows = n.load(f'labs/replay/results/answer{r}.json')
        run = {}
        for k in (1, 3, 10, 0):
            sel = [x for x in rows if x['n'] == k]
            run['doc' if k == 0 else str(k)] = {
                'questions': len(sel),
                'hits': sum(bool(x['hit']) for x in sel),
                'tokens': median(x['in'] for x in sel),
                'ms': round(median(x['ms'] for x in sel), 2),
            }
        out.append(run)
    return out


def ack(n):
    out = {}
    for path in UDP:
        d = n.load(path)
        last = d['samples'][-1][2]
        _, run, mode, rate = Path(path).stem.split('-')
        out[f'{run}-{mode}-{rate}'] = {
            'sent': d['sent']['n'],
            'received': last['in']['received_events_total'],
            'acked': last['out']['acked'],
            'unique': d['distinct'],
            'failed': last['out']['failed'],
        }
    return out


def buffers(n):
    out = {}
    for path in PATHS:
        d = n.load(path)
        out[f"{d['run']}-{d['mode']}-{d['bufferKiB']}"] = {
            'sent': d['sent'] if isinstance(d['sent'], int) else d['sent']['n'],
            'unique': d['unique'],
            'kernelErrors': d['delta']['RcvbufErrors'],
            'socketDrops': d['delta']['socketDrops'],
            'filebeatDrops': d['final']['in']['system_packet_drops'],
        }
    return out


def failure_store(n):
    out = []
    for r in (1, 2):
        d = n.load(f'labs/replay/results/failure{r}.json')
        out.append(
            {
                'sent': d['sent'],
                'failed': d['failure_store_used'],
                'reprocessed': d['reindex']['total'],
                'created': d['reindex']['created'],
                'reindexFailures': len(d['reindex']['failures']),
                'stored': d['after']['data_stream_docs'],
                'stillInFailureStore': d['after']['failure_store_docs_total(including old)'],
            }
        )
    return out


def windows(n):
    """Count alert actions inside each window, as labs/ops-checks/report.py does."""
    events = n.load('labs/ops-checks/results/alerts.json')

    def stamp(s):
        return datetime.fromisoformat(s).timestamp()

    out = []
    for kind, name in (('unscoped', 'windows'), ('v2', 'explicit')):
        for w in n.load(f'labs/ops-checks/results/{name}.json'):
            schedule = w['schedule']['custom']
            start = stamp(schedule['start'])
            duration = {'2m': 120, '90s': 90}[schedule['duration']]

            def offset(x, start=start):
                if 'executed_at' in x:
                    marker = datetime.strptime(x['executed_at'][:24], '%a %b %d %Y %H:%M:%S')
                    return marker.replace(tzinfo=UTC).timestamp() - start
                return stamp(x['@timestamp']) - start

            rows = [
                (offset(x), x.get('action_type', x.get('status', 'marker')))
                for group in events.values()
                for x in group
                if 0 <= offset(x) < duration
            ]
            c = Counter(k for _, k in rows)
            out.append(
                {
                    'kind': kind,
                    'seconds': duration,
                    'scope': w.get('returned_scope'),
                    'fire': c['fire'],
                    'notified': c['notified'],
                    'suppress': c['suppress'],
                    'received': c['marker'],
                    'firstFire': round(min((o for o, k in rows if k == 'fire'), default=-1), 1),
                }
            )
    return out


def build(base):
    n = Notes(base)
    facts = {
        'synonyms': synonyms(n),
        'nori': nori(n),
        'modelSwap': model_swap(n),
        'context': context(n),
        'ack': ack(n),
        'buffers': buffers(n),
        'failureStore': failure_store(n),
        'windows': windows(n),
    }
    assert sorted(n.digests) == sorted(SOURCES), 'every listed source must be read'
    facts['source'] = {'repo': REPO, 'commit': COMMIT, 'files': n.digests}
    return facts


def dump(facts):
    return json.dumps(facts, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n'


def main():
    args = sys.argv[1:]
    base = args[args.index('--notes') + 1] if '--notes' in args else None
    if base is None:
        if '--check' not in args:
            sys.exit('Pass --notes PATH to a checkout of engineering-notes at ' + COMMIT)
        facts = json.loads(target.read_text(encoding='utf8'))
        assert facts['source']['commit'] == COMMIT
        assert sorted(facts['source']['files']) == sorted(SOURCES)
        print('notes facts are well formed; pass --notes to compare with the sources')
        return
    text = dump(build(base))
    if '--check' in args:
        published = json.loads(target.read_text(encoding='utf8'))
        fresh = json.loads(text)
        for path, digest in published['source']['files'].items():
            assert fresh['source']['files'][path] == digest, path + ' changed in engineering-notes'
        if target.read_text(encoding='utf8') != text:
            sys.exit('docs/myths/notes-facts.json is out of date. Run python3 scripts/notes_facts.py --notes PATH')
        print('notes facts match engineering-notes at', COMMIT[:7])
        return
    target.write_text(text, encoding='utf8')
    print('wrote', target.relative_to(root))


if __name__ == '__main__':
    main()
