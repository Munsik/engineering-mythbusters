import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fuse, evaluate } from '../docs/retrieval/fusion.mjs';
const read = (name) => JSON.parse(readFileSync('docs/' + name + '.json'));
const rows = read('retrieval/run').results,
  topics = read('scifact/topics');
globalThis.window = {};
await import('../docs/claims-ko.js');
assert.deepEqual(Object.keys(window.claimsKo), Object.keys(topics));
for (const q of Object.keys(topics)) {
  assert.match(window.claimsKo[q], /[가-힣]/);
  assert.deepEqual(fuse(rows[q], 60), rows[q].hybrid);
}
for (const [c, hits, saved] of [
  [60, 232, 0],
  [20, 235, 2],
  [10, 237, 3],
  [5, 239, 5],
  [1, 236, 6],
]) {
  const { stats, misses } = evaluate(rows, topics, c, 5);
  assert.equal(misses, 36);
  assert.equal(stats.tuned.hits, hits);
  assert.equal(stats.tuned.saved, saved);
  assert.equal(stats.dense.saved, 11);
  assert.equal(stats.rerank.saved, 6);
  assert.equal(stats.rerank.hits, 229);
}
console.log('Verified all 300 translations, original RRF order and five alternative settings.');
