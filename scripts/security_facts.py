"""Collect the security decision exercises published in Engineering Notes.

Engineering Notes runs 34 synthetic decision exercises (03 to 36). Each one
fixes a policy, a set of labeled cases and alternative rules in plan.json,
runs the rules twice on the same inputs (run1/run2) and shows the result in an
article. This script reads those files from a checkout of
Munsik/engineering-notes at the commit below, checks that both runs and both
article languages agree, records the SHA-256 of every file it read and writes
docs/security/practice-facts.json. Nothing is run again.

    git clone https://github.com/Munsik/engineering-notes /tmp/notes
    git -C /tmp/notes checkout <COMMIT>
    python3 scripts/security_facts.py --notes /tmp/notes          # write
    python3 scripts/security_facts.py --notes /tmp/notes --check  # verify

Without --notes, --check only confirms that the published file is well formed.
The article's key takeaway is linked, not copied, so its wording stays with
the article.
"""
import csv
import hashlib
import html
import io
import json
import re
import sys
from pathlib import Path

COMMIT = 'fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc'
REPO = 'https://github.com/Munsik/engineering-notes'
SITE = 'https://munsik.github.io/engineering-notes/'
root = Path(__file__).resolve().parents[1]
target = root / 'docs' / 'security' / 'practice-facts.json'

# Notes groups the exercises by these hubs, in this reading order.
AREAS = [
    ('detection', 'security-detection'),
    ('identity', 'security/identity'),
    ('data-loss', 'security/data-loss'),
    ('agents', 'security/agents'),
    ('architecture', 'security/architecture'),
    ('assurance', 'security/assurance'),
]
IDS = [f'{n:02d}' for n in range(3, 37)]
STATES = ('1', '0', '?')
CRITERIA = 'public/labs/security-decisions/criteria.mjs'
DECISIONS = 'labs/security/decisions'
RECHECKS = 'labs/security/rechecks'
# Browser labs that Notes runs inside two articles. Their modules are copied
# byte for byte to docs/security/notes/, so the wording and logic stay identical.
COPIES = {
    'public/labs/control-placement/replay.mjs': 'control-placement/replay.mjs',
    'public/labs/control-placement/replay.json': 'control-placement/replay.json',
    'public/labs/security-detection/demo.mjs': 'security-detection/demo.mjs',
    'public/labs/security-detection/cases.mjs': 'security-detection/cases.mjs',
    'public/labs/security-detection/rules.mjs': 'security-detection/rules.mjs',
}
copies = root / 'docs' / 'security' / 'notes'
PLACEMENT = 'labs/security/architecture/01-control-placement'
DETECTION = 'labs/security-detection'
# (id, area, article, anchor, module)
TOOLS = [
    ('placement', 'architecture', 'security/architecture/01-control-placement', 'placement-lab', 'control-placement/replay.mjs'),
    ('triage', 'detection', 'security-detection/01-what-to-detect', 'triage-lab', 'security-detection/demo.mjs'),
    ('rules', 'detection', 'security-detection/01-what-to-detect', 'rule-lab', 'security-detection/demo.mjs'),
]


class Notes:
    def __init__(self, base):
        self.base = Path(base)
        self.digests = {}

    def text(self, path):
        raw = (self.base / path).read_bytes()
        self.digests[path] = hashlib.sha256(raw).hexdigest()
        return raw.decode('utf8')

    def json(self, path):
        return json.loads(self.text(path))

    def glob_names(self, folder):
        return sorted(p.name for p in (self.base / folder).iterdir() if p.is_dir())

    def glob(self, pattern):
        return sorted(p.relative_to(self.base).as_posix() for p in self.base.glob(pattern))


def title(text):
    m = re.search(r'^title:\s*(.+)$', text, re.M)
    assert m, 'missing title'
    return m.group(1).strip().strip('"\'')


def criteria(n):
    body = n.text(CRITERIA)
    body = body[body.index('{'):body.rindex('}') + 1]
    body = re.sub(r"'(\d\d)':", r'"\1":', body)
    body = re.sub(r',(\s*[\]}])', r'\1', body)
    return json.loads(body)


def observations(n, path):
    rows = list(csv.DictReader(io.StringIO(n.text(path))))
    assert rows and list(rows[0]) == ['case', 'rule', 'decision'], path
    out = {}
    for row in rows:
        assert row['decision'] in STATES, path
        out.setdefault(row['case'], {})[int(row['rule'])] = row['decision']
    return out


def section(text, ident):
    m = re.search(r'<section id="decision-' + ident + r'"(.*?)>\n(.*?)</section>', text, re.S)
    assert m, 'missing decision-' + ident
    attrs = {k: html.unescape(v) for k, v in re.findall(r'data-([a-z]+)="([^"]*)"', m.group(1))}
    blocks = [b.strip() for b in m.group(2).split('\n\n') if b.strip()]
    assert blocks[0].startswith('**') and blocks[0].endswith('**'), ident
    intro = []
    for block in blocks[1:]:
        if block.startswith('<div'):
            break
        assert not re.search(r'[\[\]<>`*]', block), 'markup in intro ' + ident
        intro.append(block)
    rows = []
    for line in m.group(2).splitlines():
        r = re.match(r'^\| (.+) \(([A-Z])\) \| (.+) \|$', line)
        if r:
            rows.append((r.group(2), r.group(1), r.group(3).split(' · ')))
    nxt = re.search(r'<aside id="key-takeaway" data-next="([^"]*)"', text)
    assert nxt, 'missing takeaway ' + ident
    return {
        'question': blocks[0].strip('*'),
        'intro': ' '.join(intro),
        'reasons': json.loads(attrs['reasons']),
        'decisions': json.loads(attrs['decisions']),
        'methods': json.loads(attrs['methods']),
        'outcomes': json.loads(attrs['outcomes']),
        'start': int(attrs['start']),
        'rows': rows,
        'next': html.unescape(nxt.group(1)),
    }


def recheck_section(text, ident):
    m = re.search(r'<section id="recheck-' + ident + r'" data-recheck="([^"]*)">\n(.*?)</section>', text, re.S)
    if not m:
        return None
    data = json.loads(html.unescape(m.group(1)))
    blocks = [b.strip() for b in m.group(2).split('\n\n') if b.strip()]
    intro = []
    for block in blocks:
        if block.startswith('**') or block.startswith('<div'):
            break
        assert not re.search(r'[\[\]<>`*]', block), 'markup in recheck intro ' + ident
        intro.append(block)
    return data, ' '.join(intro)


def recheck(n, ident, ko_text, en_text):
    ko, en = recheck_section(ko_text, ident) or (None, None), recheck_section(en_text, ident) or (None, None)
    if ko[0] is None:
        assert en[0] is None, ident + ': recheck in one language only'
        return None
    (kd, ki), (ed, ei) = ko, en
    base = f'{RECHECKS}/{ident}'
    plan_raw = n.text(base + '/plan.json')
    expected_raw = n.text(base + '/expected.json')
    plan, expected = json.loads(plan_raw), json.loads(expected_raw)
    run1, run2 = json.loads(n.text(base + '/run1.json')), json.loads(n.text(base + '/run2.json'))
    assert run1 == run2, ident + ': recheck runs differ'
    for name, raw in (('plan.json', plan_raw), ('expected.json', expected_raw)):
        assert run1['inputs'][name] == hashlib.sha256(raw.encode('utf8')).hexdigest(), ident + ': ' + name + ' changed after the run'
    keys = list(kd['rows'])
    assert keys == list(ed['rows']) == list(run1['rows']) == list(expected), ident + ': recheck cases'
    assert kd['start'] == ed['start'] and kd['start'] in keys, ident
    assert len(kd['methods']) == len(ed['methods']) == 2 and len(kd['outcomes']) == len(ed['outcomes']) == 3, ident
    state = lambda v: '?' if v is None else str(v)
    cases = []
    for k in keys:
        a, b = kd['rows'][k], ed['rows'][k]
        for field in ('before', 'after', 'target'):
            assert a[field] == b[field] in STATES, f'{ident} {k}: {field}'
        assert a['before'] == state(run1['rows'][k]['before']), f'{ident} {k}: before'
        assert a['after'] == state(run1['rows'][k]['after']), f'{ident} {k}: after'
        assert a['target'] == expected[k], f'{ident} {k}: policy label'
        facts = (a['display'].split(' · '), b['display'].split(' · '))
        assert len(facts[0]) == len(facts[1]), f'{ident} {k}: facts'
        cases.append({
            'key': k,
            'name': pair(a['name'], b['name']),
            'facts': pair(*facts),
            'reason': pair(a['trace'], b['trace']),
            'label': pair(a['reference'], b['reference']),
            'policy': a['target'],
            'rules': [a['before'], a['after']],
        })
    return {
        'intro': pair(ki, ei),
        'reference': pair(kd['reference'], ed['reference']),
        'methods': pair(kd['methods'], ed['methods']),
        'outcomes': pair(kd['outcomes'], ed['outcomes']),
        'predicates': [plan['baseline'], plan['challenge']],
        'start': keys.index(kd['start']),
        'plan': f'{REPO}/blob/{COMMIT}/{base}/plan.json',
        'cases': cases,
    }


def catalog(n):
    """Title and one-line description of each lab from the Notes experiments page."""
    text = n.text('src/site-assets.mjs')
    out = {}
    for ident, _, _, anchor, _ in TOOLS:
        at = text.index("'#" + anchor + "'")
        found = re.findall(r"koEn\(\s*'((?:[^'\\]|\\.)*)',\s*'((?:[^'\\]|\\.)*)',?\s*\)", text[at:at + 1200])
        assert len(found) >= 2, anchor
        out[ident] = found[:2]
    return out


def tools(n):
    for path in COPIES:
        n.text(path)
    # The placement replay must be the export of two identical recorded runs.
    run1 = {f: n.text(f'{PLACEMENT}/run1/{f}') for f in ('sender.csv', 'receiver.csv')}
    run2 = {f: n.text(f'{PLACEMENT}/run2/{f}') for f in ('sender.csv', 'receiver.csv')}
    assert run1 == run2, 'placement runs differ'
    for name in ('cases.csv', 'verify.py', 'run.py', 'README.md'):
        n.text(f'{PLACEMENT}/{name}')
    replay = json.loads(n.text('public/labs/control-placement/replay.json'))
    sender = list(csv.DictReader(io.StringIO(run1['sender.csv'])))
    receipts = {r['number'] for r in csv.DictReader(io.StringIO(run1['receiver.csv']))}
    for trial, rows in replay['trials'].items():
        recorded = [r for r in sender if r['trial'] == trial]
        assert [r['id'] for r in rows] == [r['id'] for r in recorded], trial
        for got, want in zip(rows, recorded):
            for key, value in want.items():
                assert got[key] == value, f'{trial} {got["id"]} {key}'
            assert not got['receipt'] or got['receipt'] in receipts, f'{trial} {got["id"]} receipt'
    # The detection lab ships its own regression oracle; record what it was checked against.
    for name in ('expected.json', 'test.mjs', 'export.py', 'check_detection.py', 'results.csv'):
        n.text(f'{DETECTION}/{name}')
    for _, _, article, anchor, _ in TOOLS:
        for prefix in ('', 'en/'):
            text = n.text(f'src/content/docs/{prefix}{article}.md')
            for target_id in (anchor, 'key-takeaway'):
                assert text.count(f'id="{target_id}"') == 1, (prefix, article, target_id)
    titles = catalog(n)
    return [
        {
            'id': ident,
            'area': area,
            'title': list(titles[ident][0]),
            'blurb': list(titles[ident][1]),
            'url': pair(f'{SITE}{article}/#{anchor}', f'{SITE}en/{article}/#{anchor}'),
            'takeaway': pair(f'{SITE}{article}/#key-takeaway', f'{SITE}en/{article}/#key-takeaway'),
            'anchor': anchor,
            'module': 'notes/' + module,
            'source': f'{REPO}/tree/{COMMIT}/{PLACEMENT if ident == "placement" else DETECTION}',
            'labels': replay['labels'] if ident == 'placement' else None,
        }
        for ident, area, article, anchor, module in TOOLS
    ]


def pair(ko, en):
    return [ko, en]


# Notes #100 uses neutral case names so the title does not give away the answer.
# Only these reviewed keys have display names independent of the original plan.
DISPLAY_NAMES = {
    '05': 'H', '07': 'CDEFGH', '13': 'ADEFG', '17': 'ABCDE', '18': 'BCDEFG',
    '19': 'ABCDEFG', '20': 'ABCDEFG', '21': 'ABEFGH', '22': 'ADEF', '28': 'ABCDEFGH',
    '29': 'ABCDEFG', '30': 'ABCDEFG', '32': 'BCDEFGH', '34': 'ABCDEFG',
    '35': 'ABCDEF', '36': 'BCDEF',
}
# Published labels for the same numbered rules. Predicates and answers still
# come from the plans and must agree with the articles and both archived runs.
DISPLAY_METHODS = {
    ('18', 3): ['지시·도구·대상 대조', 'Task, tool and target'],
    ('20', 1): ['경보만 확인', 'Alert only'],
    ('20', 2): ['경보와 차단 가능 여부', 'Alert and ability to stop'],
    ('20', 3): ['차단 가능 여부와 위반', 'Ability to stop and verified violation'],
    ('33', 2): ['첫 복사본 포함', 'First copy'],
}


def build(base):
    n = Notes(base)
    hints = criteria(n)
    assert sorted(hints) == IDS, 'criteria.mjs must cover 03 to 36'
    areas, exercises = [], []
    seen_ids = set()
    for key, hub in AREAS:
        ko_hub = n.text(f'src/content/docs/{hub}/index.md')
        en_hub = n.text(f'src/content/docs/en/{hub}/index.md')
        areas.append({'id': key, 'title': pair(title(ko_hub), title(en_hub))})
        for path in n.glob(f'src/content/docs/{hub}/[0-9][0-9]-*.md'):
            ko_text = (n.base / path).read_text(encoding='utf8')
            found = re.search(r'<section id="decision-(\d\d)"', ko_text)
            if not found:
                continue
            ident = found.group(1)
            ko_text = n.text(path)
            en_path = path.replace('src/content/docs/', 'src/content/docs/en/', 1)
            en_text = n.text(en_path)
            ko, en = section(ko_text, ident), section(en_text, ident)
            plan_dir = n.glob(f'{DECISIONS}/{ident}-*')
            assert len(plan_dir) == 1, ident
            plan_dir = plan_dir[0]
            plan = n.json(plan_dir + '/plan.json')
            run1 = observations(n, plan_dir + '/run1/observations.csv')
            run2 = observations(n, plan_dir + '/run2/observations.csv')
            assert run1 == run2, ident + ': run1 and run2 differ'
            for name in ('input.sha256',):
                n.text(plan_dir + '/run1/' + name)
                n.text(plan_dir + '/run2/' + name)
            rules = sorted(int(k) for k in plan['rules'])
            assert rules == list(range(1, len(rules) + 1)), ident
            keys = list(plan['cases'])
            assert ko['decisions'] == en['decisions'], ident + ': languages differ'
            assert list(ko['decisions']) == keys, ident + ': case order'
            assert [r[0] for r in ko['rows']] == keys == [r[0] for r in en['rows']], ident + ': case table'
            assert sorted(run1) == sorted(keys), ident
            assert len(ko['methods']) == len(en['methods']) == len(rules) == len(hints[ident]), ident
            for rule, labels in zip(rules, zip(ko['methods'], en['methods'])):
                expected = DISPLAY_METHODS.get((ident, rule), plan['methods'][str(rule)])
                assert list(labels) == expected, (ident, rule, labels)
            assert len(ko['outcomes']) == len(en['outcomes']) == 3, ident
            assert ko['outcomes'][:2] == plan['labels'][0] and en['outcomes'][:2] == plan['labels'][1], ident
            assert 0 <= ko['start'] == en['start'] < len(keys), ident
            cases = []
            for i, k in enumerate(keys):
                d = ko['decisions'][k]
                assert d[0] == plan['answers'][k], f'{ident} {k}: policy decision'
                assert d[1:] == [run1[k][r] for r in rules], f'{ident} {k}: recorded rule output'
                names = pair(ko['rows'][i][1], en['rows'][i][1])
                assert all(x.strip() for x in names), (ident, k)
                assert (names != plan['cases'][k]) == (k in DISPLAY_NAMES.get(ident, '')), f'{ident} {k}: name'
                assert len(ko['rows'][i][2]) == len(en['rows'][i][2]), f'{ident} {k}: facts'
                cases.append({
                    'key': k,
                    'name': names,
                    'facts': pair(ko['rows'][i][2], en['rows'][i][2]),
                    'reason': pair(ko['reasons'][k], en['reasons'][k]),
                    'policy': d[0],
                    'rules': d[1:],
                })
            slug = path[len('src/content/docs/'):-3]
            more = recheck(n, ident, ko_text, en_text)
            exercises.append({
                'id': ident,
                'area': key,
                'article': pair(title(ko_text), title(en_text)),
                'url': pair(SITE + slug + '/', SITE + 'en/' + slug + '/'),
                'title': pair(*plan['title']),
                'focus': pair(*plan['focus']),
                'opening': pair(*plan['opening']),
                'policy': pair(*plan['policy']),
                'question': pair(ko['question'], en['question']),
                'intro': pair(ko['intro'], en['intro']),
                'outcomes': pair(ko['outcomes'], en['outcomes']),
                'methods': pair(ko['methods'], en['methods']),
                'hints': [pair(*h) for h in hints[ident]],
                'predicates': [plan['rules'][str(r)] for r in rules],
                'start': ko['start'],
                'next': pair(ko['next'], en['next']),
                'plan': f'{REPO}/blob/{COMMIT}/{plan_dir}/plan.json',
                'cases': cases,
                **({'more': more} if more else {}),
            })
            seen_ids.add(ident)
    assert sorted(seen_ids) == IDS, 'expected exercises 03 to 36, found ' + ' '.join(sorted(seen_ids))
    found = sorted(e['id'] for e in exercises if 'more' in e)
    assert found == n.glob_names(RECHECKS), 'every recheck folder must appear in an article: ' + ' '.join(found)
    return {
        'areas': areas,
        'exercises': exercises,
        'tools': tools(n),
        'source': {'repo': REPO, 'commit': COMMIT, 'files': n.digests},
    }


def dump(facts):
    return json.dumps(facts, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n'


def well_formed(facts):
    assert facts['source']['commit'] == COMMIT
    assert [t['id'] for t in facts['tools']] == [t[0] for t in TOOLS]
    for src, dst in COPIES.items():
        assert facts['source']['files'][src] == hashlib.sha256((copies / dst).read_bytes()).hexdigest(), dst
    assert sorted(e['id'] for e in facts['exercises']) == IDS
    for e in facts['exercises']:
        width = len(e['methods'][0])
        assert width == len(e['methods'][1]) == len(e['hints']) == len(e['predicates'])
        for c in e['cases']:
            assert c['policy'] in STATES and len(c['rules']) == width
            assert all(v in STATES for v in c['rules'])
        for c in e.get('more', {}).get('cases', []):
            assert c['policy'] in STATES and len(c['rules']) == 2
            assert all(v in STATES for v in c['rules'])


def main():
    args = sys.argv[1:]
    base = args[args.index('--notes') + 1] if '--notes' in args else None
    if base is None:
        if '--check' not in args:
            sys.exit('Pass --notes PATH to a checkout of engineering-notes at ' + COMMIT)
        well_formed(json.loads(target.read_text(encoding='utf8')))
        print('security practice facts are well formed; pass --notes to compare with the sources')
        return
    facts = build(base)
    text = dump(facts)
    stale = [dst for src, dst in COPIES.items() if not (copies / dst).exists() or (copies / dst).read_bytes() != (Path(base) / src).read_bytes()]
    if '--check' in args:
        published = json.loads(target.read_text(encoding='utf8'))
        for path, digest in published['source']['files'].items():
            assert facts['source']['files'].get(path) == digest, path + ' changed in engineering-notes'
        assert not stale, 'copied Notes modules differ: ' + ', '.join(stale)
        well_formed(facts)
        if target.read_text(encoding='utf8') != text:
            sys.exit('docs/security/practice-facts.json is out of date. Run python3 scripts/security_facts.py --notes PATH')
        print('security practice facts match engineering-notes at', COMMIT[:7])
        return
    target.parent.mkdir(exist_ok=True)
    target.write_text(text, encoding='utf8')
    for src, dst in COPIES.items():
        (copies / dst).parent.mkdir(parents=True, exist_ok=True)
        (copies / dst).write_bytes((Path(base) / src).read_bytes())
    well_formed(facts)
    print('wrote', target.relative_to(root))


if __name__ == '__main__':
    main()
