import { build, retrieve, loadModel, predict, get } from '../live/core.mjs';

let index, encoder, reranker, vectors, ids;
const send = (type, data = {}) => self.postMessage({ type, ...data });
async function prepare() {
  const [network, keys, buffer] = await Promise.all([
    loadModel(true),
    get('../retrieval/ids.json').then((r) => r.json()),
    get('../retrieval/vectors.f32').then((r) => r.arrayBuffer()),
  ]);
  if (
    keys.length !== 5183 ||
    buffer.byteLength !== keys.length * 384 * 4 ||
    keys.some((id) => !Object.hasOwn(index.corpus, id))
  )
    throw Error('Unexpected vector index');
  ids = keys;
  vectors = new Float32Array(buffer);
  encoder = network;
}

function best(items) {
  return items.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1)).slice(0, 50);
}

async function vectorSearch(query) {
  const { ort, model, tokenizer } = encoder;
  const tokens = [
    101,
    ...tokenizer.encode(query, { add_special_tokens: false }).ids.slice(0, 254),
    102,
  ];
  const len = tokens.length;
  const tensor = (a) => new ort.Tensor('int64', a, [1, len]);
  const output = await model.run({
    input_ids: tensor(BigInt64Array.from(tokens, BigInt)),
    attention_mask: tensor(new BigInt64Array(len).fill(1n)),
    token_type_ids: tensor(new BigInt64Array(len)),
  });
  const hidden = output[model.outputNames[0]].data;
  if (hidden.length !== len * 384) throw Error('Unexpected encoder shape');
  const v = new Float64Array(384);
  for (let k = 0; k < hidden.length; k++) v[k % 384] += hidden[k] / len;
  const norm = Math.hypot(...v);
  if (!(norm > 0 && Number.isFinite(norm))) throw Error('Invalid vector');
  for (let j = 0; j < 384; j++) v[j] /= norm;
  return best(
    ids.map((id, i) => {
      let score = 0;
      for (let j = 0; j < 384; j++) score += vectors[i * 384 + j] * v[j];
      return { id, score };
    }),
  );
}

function fuse(a, b) {
  const scores = new Map();
  for (const list of [a, b])
    list.forEach(({ id }, i) => scores.set(id, (scores.get(id) || 0) + 1 / (61 + i)));
  return best(Array.from(scores, ([id, score]) => ({ id, score })));
}

let busy = false,
  previous;
self.onmessage = async ({ data }) => {
  if (busy) return;
  busy = true;
  const query = String(data.query).slice(0, 320).trim();
  const publish = (lists, times, final = false) => {
    const docs = Object.fromEntries(
      Object.values(lists)
        .flat()
        .map(({ id }) => [id, index.corpus[id]]),
    );
    for (const id of data.gold || [])
      if (Object.hasOwn(index.corpus, id)) docs[id] = index.corpus[id];
    send(final ? 'complete' : 'partial', { lists, times, docs });
  };
  try {
    if (!data.rerank) {
      previous = null;
      if (!index) {
        send('status', { text: 'Preparing 5,183 abstracts…' });
        index = await build();
      }
      let t = performance.now();
      const bm25 = retrieve(query, index).map((x) => ({ id: x.id, score: x.bm }));
      const times = { bm25: performance.now() - t };
      publish({ bm25 }, times);
      if (!encoder) {
        send('status', {
          text: 'Loading the sentence encoder and vector index…',
        });
        await prepare();
      }
      t = performance.now();
      const dense = await vectorSearch(query);
      times.dense = performance.now() - t;
      t = performance.now();
      const hybrid = fuse(bm25, dense);
      times.hybrid = performance.now() - t;
      previous = { query, lists: { bm25, dense, hybrid }, times };
      publish(previous.lists, times, true);
      return;
    }
    if (!previous || previous.query !== query) throw Error('No matching search');
    const {
      lists: { bm25, dense, hybrid },
      times,
    } = previous;
    let t;
    if (!reranker) {
      send('status', { text: 'Loading the cross-encoder…' });
      reranker = await loadModel();
    }
    const scored = [];
    t = performance.now();
    for (let i = 0; i < 30; i += 4) {
      const part = hybrid
        .slice(i, Math.min(i + 4, 30))
        .map(({ id }) => ({ id, doc: index.corpus[id] }));
      const logits = await predict(query, part, reranker);
      part.forEach(({ id }, j) => scored.push({ id, score: logits[j] }));
      send('status', {
        text: 'Rescoring hybrid candidates · ' + scored.length + ' / 30',
        done: scored.length,
      });
    }
    const rerank = scored
      .sort((a, b) => b.score - a.score)
      .concat(hybrid.slice(30).map(({ id }) => ({ id, score: null })));
    times.rerank = performance.now() - t;
    publish({ bm25, dense, hybrid, rerank }, times, true);
  } catch (error) {
    send('error', { message: String(error) });
  } finally {
    busy = false;
  }
};
