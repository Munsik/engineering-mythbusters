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
import re
import sys
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from statistics import median

COMMIT = 'fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc'
REPO = 'https://github.com/Munsik/engineering-notes'
root = Path(__file__).resolve().parents[1]
target = root / 'docs' / 'myths' / 'notes-facts.json'

UDP = [f'labs/replay/results/udp-{r}-{m}-{rate}.json' for r in (1, 2) for m in ('direct', 'pair', 'stop') for rate in (500, 8000)]
PATHS = [
    f'labs/controlled/results/path-{r}-{name}.json'
    for r in (1, 2)
    for name in ('direct-256', 'pair-64', 'pair-256', 'stop-256')
]
UPGRADE = [
    f'labs/change/upgrade-95-96/results/{name}.txt'
    for name in (
        'precheck-957',
        '957-fixtures',
        '957-state-before',
        '957-lookup-move',
        '957-preferfalse',
        '960-state-after-start',
        '960-lookup',
        '960-pipeline-size',
        '960-preferfalse',
        'rerun/960-after',
    )
]
CACHE = 'labs/editorial-103/synonym-cache/runs.ndjson'
BURST = 'labs/editorial-103/udp/counts.json'
BURST_512 = [f'labs/editorial-103/udp-and-cutover/udp{i}.json' for i in (1, 2)]
SOURCES = [
    CACHE, BURST, *BURST_512,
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
    'labs/data/storage-footprint/results/9.6.0/raw_run1.jsonl',
    'labs/data/storage-footprint/results/9.6.0/raw_run2.jsonl',
    'labs/data/mappings-and-fields/results/exp_b_field_limit.json',
    *UPGRADE,
    'labs/search/esql/results/exp_a.json',
    'labs/anomaly-detection/alert-ingested/results/ech-9.6.0.json',
]


class Notes:
    def __init__(self, base):
        self.base = Path(base)
        self.digests = {}

    def load(self, path):
        raw = (self.base / path).read_bytes()
        self.digests[path] = hashlib.sha256(raw).hexdigest()
        return json.loads(raw)

    def text(self, path):
        raw = (self.base / path).read_bytes()
        self.digests[path] = hashlib.sha256(raw).hexdigest()
        return raw.decode('utf8')

    def lines(self, path):
        return [json.loads(line) for line in self.text(path).splitlines() if line.strip()]


def exchanges(text):
    """Split a recorded console session into (request, response lines)."""
    out = []
    for line in text.splitlines():
        if line.startswith('### '):
            out.append((line[4:], []))
        elif out:
            out[-1][1].append(line)
    return out


def answer(ex, prefix, index=0):
    found = [body for req, body in ex if req.startswith(prefix)]
    assert len(found) > index, 'missing request ' + prefix
    return found[index]


def cache_runs(n):
    runs = n.lines(CACHE)
    assert len(runs) == 2
    probes = ('after_count', 'after_zero', 'uncached', 'top10', 'clear1_count', 'clear1_zero')
    for r in runs:
        assert r['version'] == '9.6.0' and r['reload'] == [['words']]
        assert r['clear'] == {'failed': 0, 'successful': 1, 'total': 1}
        # Each probe records matches, cache hits and cache misses, in that order.
        assert r['warm_zero'][1:] == r['updated'] == [2, 2]
        assert [r[key][1:] for key in probes] == [[3, 2], [4, 2], [4, 2], [4, 2], [4, 3], [4, 4]]
    return [{key: r[key][0] for key in probes} for r in runs]


def synonyms(n):
    live = n.load('labs/search/synonyms/results/exp_h.json')
    strict = n.load('labs/search/synonyms/results/exp_c.json')
    modes = n.load('labs/search/synonyms/results/exp_a.json')
    bad = strict['2_put_bad_rule_response']
    return {
        'cacheRuns': cache_runs(n),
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


def bursts(n):
    # Two independent experiments. Pair arms within a payload and run only.
    small = n.load(BURST)['runs']
    assert len(small) == len(BURST_512) == 2
    out = []
    for four, path in zip(small, BURST_512):
        rows = []
        for payload, arms, large in ((4, four, 131072), (512, n.load(path)['conditions'], 262144)):
            assert [a['requested'] for a in arms] == [4096, large], path
            for arm in arms:
                if payload == 4:
                    assert arm['sent'] == list(range(64))
                    ids, effective = arm['read'], arm['actual']
                    assert arm['after'] - arm['before'] == 64 - len(set(ids))
                else:
                    assert arm['sent_bytes'] == [512] * 64
                    ids, effective = arm['received_ids'], arm['effective']
                assert set(ids) <= set(range(64)) and len(set(ids)) == len(ids)
                rows.append({'payload': payload, 'effective': effective, 'missing': 64 - len(set(ids))})
        out.append(rows)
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


def storage(n):
    """Primary bytes after force merge, run 2 on 9.6.0, as data/03-storage-footprint reports."""
    out = {}
    for row in n.lines('labs/data/storage-footprint/results/9.6.0/raw_run2.jsonl'):
        assert row['run'] == 2
        d = out.setdefault(row['dataset'], {'docs': row['docs'], 'bytes': {}})
        assert d['docs'] == row['docs']
        d['bytes'][row['config']] = row['store_after_fm']
    # Largest gap between the two runs in bytes per document, over every dataset and setting.
    gap = 0
    for row in n.lines('labs/data/storage-footprint/results/9.6.0/raw_run1.jsonl'):
        d = out[row['dataset']]
        first, second = row['store_after_fm'] / row['docs'], d['bytes'][row['config']] / d['docs']
        gap = max(gap, abs(second / first - 1))
    return {'datasets': out, 'runGap': round(gap, 4)}


def field_limit(n):
    d = n.load('labs/data/mappings-and-fields/results/exp_b_field_limit.json')
    lg = d['logsdb']
    fs = d['standard_data_stream_with_failure_store']
    limits = lg['total_fields_settings']['lab-limit-logsdb']['defaults']['index']['mapping']['total_fields']
    return {
        'standard': {'status': d['standard']['status'], 'error': d['standard']['error'].split('] ', 1)[-1].split(' while')[0]},
        'logsdb': {
            'status': lg['status'],
            'sent': lg['attr_keys_sent'],
            'mapped': lg['attr_keys_mapped'],
            'ignored': lg['_ignored_count'],
            'existsOnUnmapped': lg['exists_query_on_unmapped_key'],
            'limit': int(limits['limit']),
            'ignoreBeyondLimit': limits['ignore_dynamic_beyond_limit'] == 'true',
        },
        'failureStore': {'status': fs['status'], 'store': fs['failure_store'], 'error': fs['failure_row'][0][0]},
    }


def upgrade(n):
    """9.5.7 to 9.6.0 on one local node, as change/11-upgrade-95-96 reports."""
    base = 'labs/change/upgrade-95-96/results/'
    ex = {Path(p).stem if 'rerun' not in p else 'rerun-960-after': exchanges(n.text(p)) for p in UPGRADE}
    warnings = {}
    for v, name in (('9.5.7', '957-state-before'), ('9.6.0', '960-state-after-start')):
        dep = json.loads(answer(ex[name], 'GET /_migration/deprecations')[0])
        warnings[v] = sum(len(x) for x in dep.values())

    def vector(lines):
        hits = json.loads(lines[0])['hits']['hits']
        return {h['_id']: 'string' if isinstance(h['fields']['v'][0], str) else 'array' for h in hits}

    def managed(name, stream, request='GET /_data_stream/'):
        streams = json.loads(answer(ex[name], request)[0])['data_streams']
        return next(s for s in streams if s['name'] == stream)['indices'][0]['managed_by']

    lookup = ex['960-lookup']
    retry = json.loads(answer(lookup, 'POST /notes-lookup2/_ilm/retry')[0])
    move = json.loads(answer(lookup, 'POST /_ilm/move/notes-lookup2')[0])
    final = answer(lookup, 'GET /_cat/indices/notes-lookup2?h=index')
    size = [json.loads(b[0]) for req, b in ex['960-pipeline-size'] if req == 'PUT /_ingest/pipeline/notes-big']
    sim = json.loads(answer(ex['960-pipeline-size'], 'POST /_ingest/pipeline/notes-big/_simulate')[0])
    precheck = n.text(base + 'precheck-957.txt')
    big = re.search(r'notes-big: ~(\d+)kb', precheck)
    return {
        'deprecationWarnings': warnings,
        'tsds': {
            'unmanaged': {'9.5.7': managed('957-state-before', 'notes-tsds-unmanaged'), '9.6.0': managed('960-state-after-start', 'notes-tsds-unmanaged')},
            'preferFalse': {'9.5.7': managed('957-preferfalse', 'notes-tsds-preferfalse'), '9.6.0': managed('960-preferfalse', 'notes-tsds-preferfalse')},
        },
        'lookup': {
            'deletedByIlmOn957': 'index_not_found_exception' in ''.join(answer(ex['957-lookup-move'], 'GET /_cat/indices/notes-lookup')),
            'retryStatus': retry['status'],
            'moveStatus': move['status'],
            'lookupKept': 'notes-lookup2' in final,
            'plainDeleted': 'no such index [notes-plain-ttl]' in ''.join(final),
        },
        'pipeline': {
            'kb': int(big.group(1)),
            'put957': int(answer(ex['957-fixtures'], 'PUT /_ingest/pipeline/notes-big')[0]),
            'put960': [d['status'] for d in size],
            'simulate960': sim['docs'][0]['doc']['_source']['msg'],
        },
        'vector': {
            '9.5.7': vector(answer(ex['957-state-before'], 'POST /notes-vec/_search')),
            '9.6.0': vector(answer(ex['960-state-after-start'], 'POST /notes-vec/_search')),
            'binary': vector(answer(ex['rerun-960-after'], 'POST /notes-vec/_search')),
        },
    }


def esql(n):
    d = n.load('labs/search/esql/results/exp_a.json')
    out = {}
    for field in ('match_only_text', 'text'):
        row = out.setdefault(field, {})
        for op in ('like', 'match', 'match_phrase'):
            runs = [d[f'{field}_{op}_round{r}'] for r in (1, 2)]
            assert runs[0]['count'] == runs[1]['count']
            row[op] = {'ms': [x['took']['median_ms'] for x in runs], 'runs': runs[0]['took']['runs'], 'count': runs[0]['count']}
    return out


def alert_delay(n):
    """Two Alert delay 2 rules on the same 5-minute job, 1-minute and 5-minute check intervals."""
    d = n.load('labs/anomaly-detection/alert-ingested/results/ech-9.6.0.json')
    rules = d['_env']['rules']
    assert 'rule3 1m sev 25 alert_delay 2' in rules and 'rule4 5m sev 25 alert_delay 2' in rules
    assert 'bucket span 5m' in d['_env']['job']

    def events(rule):
        return [{'at': t, 'state': s} for line in d['alerts'][rule] for t, s in re.findall(r'(\d\d:\d\d:\d\d) (new|recovered)', line)]

    return {
        'buckets': [{'at': b['ts'], 'score': b.get('score', b.get('score_first')), 'ingested': b['event_ingested']} for b in d['buckets']],
        'renormalized': [{'at': b['ts'], 'first': b['score_first'], 'later': b['score_later']} for b in d['buckets'] if 'score_later' in b],
        'oneMinute': events('rule3'),
        'fiveMinute': events('rule4'),
    }


def build(base):
    n = Notes(base)
    facts = {
        'synonyms': synonyms(n),
        'nori': nori(n),
        'modelSwap': model_swap(n),
        'context': context(n),
        'ack': ack(n),
        'buffers': buffers(n),
        'bursts': bursts(n),
        'failureStore': failure_store(n),
        'windows': windows(n),
        'storage': storage(n),
        'fieldLimit': field_limit(n),
        'upgrade': upgrade(n),
        'esql': esql(n),
        'alertDelay': alert_delay(n),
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
