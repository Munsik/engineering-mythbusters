import { build, retrieve, loadModel, predict } from './core.mjs';
let index, neural;
const send = (type, payload = {}) => self.postMessage({ type, ...payload });
let busy = false;
self.onmessage = async ({ data: { query, window } }) => {
  if (busy) return;
  busy = true;
  try {
    if (!index) {
      send('status', { text: 'Preparing 5,183 abstracts…' });
      index = await build();
    }
    const start = performance.now();
    const pool = retrieve(query, index),
      ms = performance.now() - start;
    const limit = Math.min(window, pool.length);
    send('pool', { pool, ms, limit });
    if (!limit) return;
    if (!neural) {
      send('status', {
        text: 'Loading MiniLM and WebAssembly (33 MB on first use)…',
      });
      neural = await loadModel();
    }
    const before = performance.now(),
      scores = [];
    for (let i = 0; i < limit; i += 4) {
      scores.push(
        ...(await predict(
          query,
          pool.slice(i, Math.min(limit, i + 4)),
          neural,
        )),
      );
      send('progress', { done: scores.length, limit });
    }
    send('ranked', { scores, ms: performance.now() - before });
  } catch (error) {
    send('error', { message: String(error) });
  } finally {
    busy = false;
  }
};
