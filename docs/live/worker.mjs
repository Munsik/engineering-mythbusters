// The corpus, tokenizer and model are static same-origin files. Queries never leave this worker.
const terms = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
let index, neural;
const send = (type, payload = {}) => self.postMessage({ type, ...payload });
async function get(path) {
  const res = await fetch(new URL(path, import.meta.url));
  if (!res.ok) throw Error('Asset failed: ' + path + ' (' + res.status + ')');
  return res;
}
async function build() {
  const corpus = await (await get('../scifact/corpus.json')).json();
  const ids = Object.keys(corpus),
    postings = new Map(),
    lengths = [];
  let total = 0;
  ids.forEach((id, i) => {
    const words = terms(corpus[id].join(' ')),
      freq = new Map();
    lengths.push(words.length);
    total += words.length;
    for (const word of words) freq.set(word, (freq.get(word) || 0) + 1);
    for (const [word, tf] of freq) {
      if (!postings.has(word)) postings.set(word, []);
      postings.get(word).push(i, tf);
    }
  });
  return { corpus, ids, postings, lengths, avg: total / ids.length };
}
function retrieve(query) {
  const { ids, postings, lengths, avg } = index,
    scores = new Float64Array(ids.length);
  for (const term of terms(query)) {
    const list = postings.get(term);
    if (!list) continue;
    const df = list.length / 2,
      idf = Math.log(1 + (ids.length - df + 0.5) / (df + 0.5));
    for (let j = 0; j < list.length; j += 2) {
      const i = list[j],
        tf = list[j + 1];
      scores[i] += (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * lengths[i]) / avg));
    }
  }
  const hits = [];
  for (let i = 0; i < scores.length; i++)
    if (scores[i] > 0) hits.push({ id: ids[i], bm: scores[i] });
  hits.sort((a, b) => b.bm - a.bm || (a.id < b.id ? -1 : 1));
  return hits.slice(0, 50).map((x, i) => ({ ...x, rank: i + 1, doc: index.corpus[x.id] }));
}
async function loadModel() {
  const [ort, { Tokenizer }, config, weights] = await Promise.all([
    import('./vendor/ort.wasm.min.mjs'),
    import('./vendor/tokenizers.min.mjs'),
    get('vendor/tokenizer.json').then((r) => r.json()),
    get('vendor/q8.onnx').then((r) => r.arrayBuffer()),
  ]);
  ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href;
  ort.env.wasm.numThreads = 1;
  const tokenizer = new Tokenizer(config, { do_lower_case: true });
  const model = await ort.InferenceSession.create(new Uint8Array(weights), {
    executionProviders: ['wasm'],
  });
  return { ort, model, tokenizer };
}
async function predict(query, batch) {
  const { ort, model, tokenizer } = neural;
  const encode = (text) => tokenizer.encode(text, { add_special_tokens: false }).ids;
  const q = encode(query);
  const pairs = batch.map((item) => {
    const a = q.slice(),
      b = encode(item.doc.join(' '));
    while (a.length + b.length > 253) (a.length > b.length ? a : b).pop();
    return { ids: [101, ...a, 102, ...b, 102], offset: a.length + 2 };
  });
  const width = Math.max(...pairs.map((x) => x.ids.length));
  const shape = [pairs.length, width];
  const ids = new BigInt64Array(width * shape[0]),
    types = new BigInt64Array(ids.length),
    mask = new BigInt64Array(ids.length);
  pairs.forEach((p, i) => {
    const start = i * width;
    ids.set(p.ids.map(BigInt), start);
    types.fill(1n, start + p.offset, start + p.ids.length);
    mask.fill(1n, start, start + p.ids.length);
  });
  const tensor = (array) => new ort.Tensor('int64', array, shape);
  const out = await model.run({
    input_ids: tensor(ids),
    attention_mask: tensor(mask),
    token_type_ids: tensor(types),
  });
  const logits = Array.from(out[model.outputNames[0]].data);
  if (logits.length !== batch.length || !logits.every(Number.isFinite))
    throw Error('Invalid model output');
  return logits;
}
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
    const pool = retrieve(query),
      ms = performance.now() - start;
    const limit = Math.min(window, pool.length);
    send('pool', { pool, ms, limit });
    if (!limit) return;
    if (!neural) {
      send('status', { text: 'Loading MiniLM and WebAssembly (33 MB on first use)…' });
      neural = await loadModel();
    }
    const before = performance.now(),
      scores = [];
    for (let i = 0; i < limit; i += 4) {
      scores.push(...(await predict(query, pool.slice(i, Math.min(limit, i + 4)))));
      send('progress', { done: scores.length, limit });
    }
    send('ranked', { scores, ms: performance.now() - before });
  } catch (error) {
    send('error', { message: String(error) });
  } finally {
    busy = false;
  }
};
