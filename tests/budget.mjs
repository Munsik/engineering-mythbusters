import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { evaluateBudget } from '../docs/retrieval/budget.mjs';
const read = (path) => JSON.parse(readFileSync(new URL('../docs/' + path, import.meta.url)));
const { results: rows } = read('retrieval/run.json');
const topics = read('scifact/topics.json');
const summary = read('retrieval/summary.json');
for (const k of [1, 3, 5, 10, 20, 50]) {
  for (const ms of [1, 5, 10, 20, 550, 1000]) {
    const { results } = evaluateBudget(rows, topics, k, ms);
    for (const r of results) {
      const keys = Object.keys(rows);
      const hits = keys.filter((q) => (summary.topics[q][r.method].first ?? Infinity) <= k);
      assert.deepEqual(r.hits, hits);
      assert.deepEqual(
        r.onTime,
        hits.filter((q) => rows[q].ms[r.method] <= ms),
      );
      assert.equal(r.p95, summary.metrics[r.method].p95);
      assert.equal(r.fits, r.late.length <= 15);
    }
  }
}
const best = (k, limit) => evaluateBudget(rows, topics, k, limit).best?.method;
assert.equal(best(5, 1), undefined);
assert.equal(best(5, 5), 'bm25');
assert.equal(best(5, 10), 'dense');
assert.equal(best(5, 20), 'hybrid');
assert.equal(best(1, 550), 'hybrid');
assert.equal(best(1, 1000), 'rerank');
console.log('Verified 36 cutoff and deadline scenarios against the original SciFact trace.');
