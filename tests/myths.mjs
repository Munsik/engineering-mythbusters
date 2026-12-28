// Check every claim, control and chart against the published facts without a browser.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { evaluateBudget } from '../docs/retrieval/budget.mjs';

const file = (path) => new URL('../docs/' + path, import.meta.url);
const read = (path) => JSON.parse(readFileSync(file(path)));
const facts = { ...read('myths/facts.json'), notesRuns: read('myths/notes-facts.json') };
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(file('myths/content.js'), 'utf8'), sandbox);

const labs = ['001', '002', '004', 'budget', '010', 'es', '011', '005', '006', '003', '007', '008', '009', 'notes'];
// Engineering Notes articles a claim may link to. Each one was checked to cover the claim's topic.
const articles = [
  'search/04-korean-analysis',
  'search/05-synonyms',
  'search/06-retrieval-layer',
  'search/07-context-assembly',
  'search/08-model-dependency',
  'search/12-context-metrics',
  'ingest/02-where-to-parse',
  'ingest/04-syslog-udp',
  'ingest/06-flow-dashboard',
  'detection/03-silencing',
  'data/03-storage-footprint',
  'data/06-mappings-and-fields',
  'change/11-upgrade-95-96',
  'search/03-esql',
  'ml/anomaly-detection/06-operations',
];
const pinned = 'https://github.com/Munsik/engineering-notes/tree/' + facts.notesRuns.source.commit + '/';
const verdicts = ['true', 'false', 'depends', 'partly', 'unproven'];
const bad = /undefined|NaN|\[object|null/;

const combos = (controls = []) =>
  controls.reduce(
    (all, c) => all.flatMap((s) => c.options.map(([v]) => ({ ...s, [c.key]: v }))),
    [{}],
  );

for (const lang of ['en', 'ko']) {
  const t = (en, ko) => (lang === 'ko' ? ko : en);
  const { myths, topics } = sandbox.window.mythBoard(t);
  assert.equal(myths.length, 29);
  assert.equal(myths.find(m => m.id === 'udp-buffer').verdict, 'depends');
  assert.equal(myths.find(m => m.id === 'synonym-live').verdict, 'partly');
  assert.equal(new Set(myths.map((m) => m.id)).size, myths.length);
  for (const m of myths) {
    assert.ok(topics.some(([k]) => k === m.topic), m.id);
    assert.ok(verdicts.includes(m.verdict), m.id);
    assert.ok(labs.includes(m.lab), m.id + ' lab');
    if (m.lab === 'notes') {
      assert.ok(m.route.startsWith(pinned), m.id + ' route must use the pinned commit');
      for (const [url, label] of m.evidence || []) {
        assert.ok(label && url.startsWith(pinned), m.id);
        assert.ok(Object.keys(facts.notesRuns.source.files).some(path => path.startsWith(url.slice(pinned.length) + '/')), url);
      }
      const dir = m.route.slice(pinned.length);
      assert.ok(Object.keys(facts.notesRuns.source.files).some((f) => f.startsWith(dir + '/')), m.id + ' route holds its sources');
    } else {
      const route = new URL(m.route, 'https://x/').pathname.slice(1);
      assert.ok(existsSync(file(route.endsWith('/') ? route + 'index.html' : route)), m.id + ' route');
    }
    if (m.notes) assert.ok(articles.includes(m.notes), m.id + ' notes');
    // The prompt must not hint at the answer before the reader makes a call.
    assert.ok(!/쉽습니다|같습니다|보입니다|feels|seems|sounds|looks like/.test(m.context), m.id + ' context leads: ' + m.context);
    assert.ok(m.version && m.sample && m.sample.text && typeof m.sample.small === 'boolean', m.id + ' version and sample');
    for (const text of [m.claim, m.context, m.scope, m.action, m.sample.text, m.takeaway(facts)])
      assert.ok(text && !bad.test(text), m.id + ': ' + text);
    for (const [kind, text] of m.why(facts)) {
      assert.ok(['measured', 'docs', 'estimate', 'note'].includes(kind), m.id);
      assert.ok(!bad.test(text), m.id + ': ' + text);
    }
    for (const c of m.controls || [])
      if (c.initial) assert.ok(c.options.some(([v]) => v === c.initial), m.id + ' initial');
    for (const state of combos(m.controls)) {
      const blocks = m.chart(facts, state);
      assert.ok(blocks.length > 0, m.id);
      if (m.id === 'udp-buffer' || m.id === 'synonym-live') {
        const expected = m.id === 'udp-buffer' ? [55, 0, 57, 0] : [0, 0, 1, 1, 1, 1];
        assert.deepEqual(Array.from(blocks[1].rows, row => row.value), expected, m.id);
      }
      for (const b of blocks) {
        assert.ok(['bars', 'dots', 'split'].includes(b.type));
        assert.ok(!bad.test(b.title), m.id + ' title');
        if (b.type === 'split')
          assert.equal(
            b.parts.reduce((s, p) => s + p.value, 0),
            b.total,
            m.id + ' split adds up',
          );
        for (const r of b.rows || []) {
          assert.ok(!bad.test(String(r.text ?? r.value)), m.id + ' row ' + r.label);
          if (b.type === 'bars') assert.ok(r.value >= 0 && r.value <= b.max, m.id + ' bar range');
          if (b.type === 'dots' && r.value != null) {
            assert.ok(r.value >= b.domain[0] && r.value <= b.domain[1], m.id + ' dot in view');
            if (r.ci) assert.ok(r.ci[0] >= b.domain[0] && r.ci[1] <= b.domain[1], m.id + ' ci in view');
          }
        }
      }
    }
  }
}

// The deadline grid must agree with the simulator used on the 002 page.
const { results: rows } = read('retrieval/run.json');
const topics = read('scifact/topics.json');
for (const k of facts.deadline.depths)
  for (const ms of facts.deadline.budgets) {
    const { results, best } = evaluateBudget(rows, topics, k, ms);
    const cell = facts.deadline.grid[k + '/' + ms];
    for (const r of results) assert.equal(cell[r.method], r.onTime.length, `${k}/${ms} ${r.method}`);
    assert.equal(cell.best, best?.method ?? null, `${k}/${ms} best`);
  }

// Spot checks against the figures quoted in the README.
assert.deepEqual(facts.rerankDepth.from30to50, {
  better: 3,
  same: 279,
  worse: 18,
  mean: -0.0077,
  ci: [-0.0162, 0.0003],
});
assert.equal(facts.recovery.rescued50.dense, 23);
assert.equal(facts.native.filter.post.overlap10, 0.493);
assert.equal(facts.basic.status.basic.rrf, 403);
assert.equal(facts.korean.routing.retry.calls - facts.korean.routing.nori.calls, 14);
// Fixed statements in the Engineering Notes claims must still hold for the data.
{
  const n = facts.notesRuns;
  assert.equal(n.synonyms.cacheRuns.length, 2);
  assert.equal(n.bursts.length, 2);
  for (const run of n.bursts) {
    assert.deepEqual(run.map(r => [r.payload, r.effective]), [[4, 8192], [4, 262144], [512, 8192], [512, 425984]]);
  }
  for (const run of ['1', '2']) {
    const loss = size => { const x = n.buffers[`${run}-pair-${size}`]; return x.sent - x.unique; };
    assert.deepEqual([loss(64), loss(256)], run === '1' ? [30483, 1144] : [3355, 8734]);
  }
  assert.deepEqual(n.synonyms.ruleKept, { discard: true, mixed: false, none: true });
  assert.equal(n.modelSwap.sections, 65);
  assert.ok(n.modelSwap.sameDimsAccepted && n.modelSwap.otherDimsRejected);
  for (const q of n.nori.queries) if (q !== '휴대폰') for (const m of ['discard', 'mixed', 'none']) assert.equal(n.nori.match[q][m], n.nori.truth[q], q + ' ' + m);
  assert.ok(n.nori.match['휴대폰'].discard > n.nori.truth['휴대폰']);
  assert.equal(n.nori.phrase['휴대폰'].discard, n.nori.truth['휴대폰']);
  assert.ok(Object.values(n.buffers).every((x) => x.filebeatDrops === 0 && x.kernelErrors === x.sent - x.unique));
  assert.ok(Object.values(n.ack).every((x) => x.acked === x.received && x.received === x.unique));
  for (const k of ['1-stop-500', '2-stop-500']) assert.equal(n.ack[k].unique, n.ack[k].sent);
  assert.equal(n.context[0]['1'].questions, 8);
  assert.ok(n.windows.filter((w) => w.kind === 'unscoped').every((w) => w.suppress === 0 && w.scope === null));
  assert.equal(n.windows.length, 4);
  // Storage, field limit, upgrade, ES|QL and Alert delay, as the claims and checks state them.
  const st = n.storage.datasets;
  const cut = (d, from) => Math.round((1 - st[d].bytes.logsdb / st[d].bytes[from]) * 1000) / 10;
  assert.deepEqual([cut('base', 'std'), cut('base', 'std-bc')], [64.8, 44.8]);
  const range = (from) => Object.keys(st).map((d) => cut(d, from)).sort((a, b) => a - b);
  assert.deepEqual([range('std-bc')[0], range('std-bc').at(-1), range('std')[0], range('std').at(-1)], [34.2, 52.4, 59.1, 72.7]);
  assert.ok(n.storage.runGap < 0.01);
  assert.deepEqual([n.fieldLimit.standard.status, n.fieldLimit.logsdb.status, n.fieldLimit.failureStore.status], [400, 201, 201]);
  assert.equal(n.fieldLimit.logsdb.mapped + n.fieldLimit.logsdb.ignored, n.fieldLimit.logsdb.sent);
  assert.equal(n.fieldLimit.logsdb.ignored, 702);
  const u = n.upgrade;
  assert.deepEqual(u.deprecationWarnings, { '9.5.7': 0, '9.6.0': 0 });
  assert.ok(u.lookup.deletedByIlmOn957 && u.lookup.lookupKept && u.lookup.plainDeleted && u.lookup.retryStatus === 400 && u.lookup.moveStatus === 400);
  assert.ok(u.pipeline.put957 === 200 && u.pipeline.put960.every((x) => x === 400) && u.pipeline.kb > 1024);
  assert.deepEqual(u.vector, { '9.5.7': { 1: 'string', 2: 'array' }, '9.6.0': { 1: 'array', 2: 'array' }, binary: { 1: 'string', 2: 'string' } });
  assert.notEqual(u.tsds.unmanaged['9.6.0'], u.tsds.unmanaged['9.5.7']);
  assert.notEqual(u.tsds.preferFalse['9.6.0'], u.tsds.preferFalse['9.5.7']);
  for (const f of ['match_only_text', 'text']) {
    const e = n.esql[f];
    assert.ok(e.like.count === e.match.count && e.match.count === e.match_phrase.count);
    assert.ok(e.like.ms.every((x, i) => x > e.match.ms[i] * 10), f);
  }
  const ad = n.alertDelay;
  assert.ok(ad.buckets.filter((b) => b.at === '12:20' || b.at === '12:25').every((b) => b.score >= 25));
  assert.deepEqual(ad.fiveMinute.map((e) => e.state), ['new', 'recovered']);
  assert.equal(ad.oneMinute.filter((e) => e.state === 'new' && e.at >= '12:25').length, 0);
}
// My environment: every claim says which work, data language and license it was measured with.
// "Enter my value" may only point at a control whose options are numbers that were measured.
// "Check on my cluster" runs entirely on pasted text: feed each check a realistic sample.
{
  const sandboxChecks = { window: {} };
  vm.runInNewContext(readFileSync(file('myths/checks.js'), 'utf8'), sandboxChecks);
  const samples = {
    ranking: (c) => Object.fromEntries([['rel', 'q1: a, b\nq2: c'], ...c.inputs.slice(1).map((i, n) => [i.id, n ? 'q1: b, a\nq2: x, c' : 'q1: a, x, b\nq2: c'])]),
    candidates: () => ({ rel: 'q1: a\nq2: z', c0: 'q1: b, a\nq2: b, c' }),
    latency: () => ({ took: '10 12 9 70 15', budget: '50' }),
    license: () => ({ lic: '{"license":{"type":"basic","status":"active"}}' }),
    order: () => ({ a: 'd1, d2, d3', b: 'd1, d3, d2' }),
    disk: () => ({ du: '{"_shards":{},"lab":{"fields":{"vec":{"knn_vectors_in_bytes":9952000},"title":{"total_in_bytes":5}}}}', n: '5183', d: '384' }),
    model: () => ({
      map: '{"lab":{"mappings":{"properties":{"body":{"type":"semantic_text","inference_id":"e1","search_inference_id":"e2"}}}}}',
      inf: '{"endpoints":[{"inference_id":"e1","service":"elastic","service_settings":{"model_id":"m-a"}},{"inference_id":"e2","service":"elastic","service_settings":{"model_id":"m-b"}}]}',
    }),
    cache: () => ({ a: '0', b: '1' }),
    settings: () => ({ s: '{"lab":{"settings":{"index":{"analysis":{"filter":{"syn":{"type":"synonym_graph","synonyms_set":"s1","updateable":"true"}}}}}}}' }),
    analyze: () => ({
      discard: '{"tokens":[{"token":"휴대","position":0},{"token":"폰","position":1}]}',
      mixed: '{"tokens":[{"token":"휴대폰","position":0},{"token":"휴대","position":0},{"token":"폰","position":1}]}',
      none: '{"tokens":[{"token":"휴대폰","position":0}]}',
    }),
    counts: (c) => Object.fromEntries(c.inputs.map((i) => [i.id, i.placeholder])),
    indexResponse: () => ({ res: '{"_index":".ds-x","_id":"1","result":"created","failure_store":"used"}' }),
    upgrade: () => ({
      dep: '{"cluster_settings":[],"node_settings":[],"index_settings":{},"data_streams":{},"ilm_policies":{},"templates":{}}',
      idx: '{"lk":{"settings":{"index":{"mode":"lookup","lifecycle":{"name":"p"}}}},"logs":{"settings":{"index":{"mode":"logsdb"}}}}',
      pipe: '{"small":{"processors":[]}}',
    }),
    adRule: () => ({ rule: '{"id":"r","schedule":{"interval":"1m"},"alert_delay":{"active":2}}', job: '{"jobs":[{"job_id":"j","analysis_config":{"bucket_span":"5m"}}]}' }),
    window: () => ({ mw: '{"title":"db patch","enabled":true,"schedule":{},"scope":{"alerting":{"enabled":false,"query":{"kql":""}},"alerting_v2":{"enabled":true}}}' }),
  };
  for (const lang of ['en', 'ko']) {
    const t = (en, ko) => (lang === 'ko' ? ko : en);
    const { myths } = sandbox.window.mythBoard(t);
    const checks = sandboxChecks.window.mythChecks(t);
    assert.equal(JSON.stringify(Object.keys(checks).sort()), JSON.stringify(myths.map((m) => m.id).sort()), 'one check per claim');
    for (const m of myths) {
      assert.ok(Array.isArray(m.fit?.work) && m.fit.work.length, m.id + ' fit.work');
      for (const w of m.fit.work) assert.ok(['search', 'rag', 'ingest', 'alerting'].includes(w), m.id + ' work ' + w);
      assert.ok([null, 'en', 'ko'].includes(m.fit.lang), m.id + ' fit.lang');
      if ((m.mine || []).some((c) => c.from === 'budget')) assert.equal(m.fit.budget, true, m.id + ' budget fit');
      for (const e of m.fit.eps || []) assert.ok(m.controls.find((c) => c.key === 'rate')?.options.some(([v]) => v === e) || m.id === 'udp-buffer', m.id + ' eps ' + e);
      for (const cfg of m.mine || []) {
        const c = m.controls.find((x) => x.key === cfg.key);
        assert.ok(c, m.id + ' mine control ' + cfg.key);
        assert.ok(c.options.every(([v]) => Number.isFinite(Number(v))), m.id + ' mine options are numbers');
        assert.ok(['floor', 'exact'].includes(cfg.mode));
      }
      const c = checks[m.id];
      assert.ok(c.inputs.length && typeof c.run === 'function', m.id + ' check shape');
      for (const [label, code] of c.steps || []) {
        assert.ok(label && code, m.id + ' step');
        // Request bodies must parse once placeholders are filled in.
        const body = code.split('\n').slice(1).join('\n').trim();
        if (body.startsWith('{')) JSON.parse(body.replace(/\[\/\* … \*\/\]/g, '[0.1]'));
      }
      const r = c.run(samples[c.kind](c));
      const text = JSON.stringify(r);
      assert.ok((r.lines || []).length || r.table, m.id + ' result');
      assert.doesNotMatch(text, /undefined|NaN|\[object/, m.id + ' ' + text);
      assert.throws(() => c.run({}), (e) => typeof e.message === 'string' && e.message.length > 5 && !/undefined|null/.test(e.message), m.id + ' empty input explains itself');
    }
    // Spot-check the judgments against hand-computed answers.
    const rk = checks['rerank-depth'].run({ rel: 'q1: a\nq2: b', c0: 'q1: a, x\nq2: x, b', c1: 'q1: x, a\nq2: b, x' });
    assert.equal(JSON.stringify(rk.table.rows.map((row) => row[1])), JSON.stringify(['0.500', '0.500']));
    assert.match(checks['rerank-rescue'].run(samples.candidates()).lines[0], /1/);
    assert.equal(checks['synonym-live'].run({ a: '3', b: '3' }).tone, 'good');
    assert.equal(checks['model-swap'].run(samples.model()).tone, 'warn');
    assert.equal(checks['mw-scope'].run({ mw: '{"title":"x","enabled":true,"schedule":{}}' }).tone, 'warn');
    const udp = checks['udp-buffer'];
    const sample = { sent: '100', stored: '0', before: '0', after: '99' };
    assert.equal(udp.run(sample).tone, 'warn');
    assert.throws(() => udp.run({ ...sample, stored: '101' }));
    assert.throws(() => udp.run({ ...sample, before: '100' }));
    assert.throws(() => udp.run({ ...sample, sent: '0' }));
    assert.equal(udp.run({ ...sample, stored: '100', after: '0' }).tone, 'good');
    assert.equal(checks['udp-buffer'].run({ sent: '64000', stored: '51706', before: '0', after: '12294' }).tone, 'info');
    assert.equal(checks['udp-buffer'].run({ sent: '64000', stored: '38520', before: '0', after: '0' }).tone, 'warn');
    assert.equal(checks['failure-store'].run({ old: '60', new: '0', created: '60', total: '60' }).tone, 'good');
    assert.equal(checks['ad-alert-delay'].run(samples.adRule()).tone, 'warn');
    assert.equal(checks['ad-alert-delay'].run({ ...samples.adRule(), rule: '{"schedule":{"interval":"5m"},"alert_delay":{"active":2}}' }).tone, 'info');
    assert.equal(checks['upgrade-deprecations'].run(samples.upgrade()).tone, 'warn');
    assert.equal(checks['field-limit'].run({ res: '{"error":{"type":"document_parsing_exception","reason":"Limit of total fields [1000] has been exceeded"},"status":400}' }).tone, 'warn');
    assert.match(checks['logsdb-savings'].run({ curBytes: '64029970', curDocs: '300000', newBytes: '35369642', newDocs: '300000' }).lines[0], /44[.,]8/);
  }
}
console.log('myths: 29 claims, every control state and the deadline grid check out');
