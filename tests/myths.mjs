// Check every claim, control and chart against the published facts without a browser.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { evaluateBudget } from '../docs/retrieval/budget.mjs';

const file = (path) => new URL('../docs/' + path, import.meta.url);
const read = (path) => JSON.parse(readFileSync(file(path)));
const facts = read('myths/facts.json');
const sandbox = { window: {} };
vm.runInNewContext(readFileSync(file('myths/content.js'), 'utf8'), sandbox);

const labs = ['001', '002', '004', 'budget', '010', 'es', '011', '005', '006', '003', '007', '008', '009'];
const articles = [
  '02-query-dsl',
  '04-korean-analysis',
  '06-retrieval-layer',
  '07-context-assembly',
  '08-model-dependency',
  '10-rag-evaluation',
  '12-context-metrics',
];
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
  assert.equal(myths.length, 15);
  assert.equal(new Set(myths.map((m) => m.id)).size, myths.length);
  for (const m of myths) {
    assert.ok(topics.some(([k]) => k === m.topic), m.id);
    assert.ok(verdicts.includes(m.verdict), m.id);
    assert.ok(labs.includes(m.lab), m.id + ' lab');
    const route = new URL(m.route, 'https://x/').pathname.slice(1);
    assert.ok(existsSync(file(route.endsWith('/') ? route + 'index.html' : route)), m.id + ' route');
    if (m.notes) assert.ok(articles.includes(m.notes), m.id + ' notes');
    for (const text of [m.claim, m.context, m.scope, m.takeaway(facts)])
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
console.log('myths: 15 claims, every control state and the deadline grid check out');
