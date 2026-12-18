const $ = (id) => document.getElementById(id);
const live = document.documentElement.dataset.mode === 'live';
const windows = [0, 10, 30, 50],
  input = new URLSearchParams(location.search);
const label = (n) => (n ? 'Top ' + n : 'BM25');
const safeWindow = (n, def) => (n !== null && windows.includes(+n) ? +n : def);
const fmt = (x) => x.toFixed(3),
  signed = (x) => (x > 0 ? '+' : '') + x.toFixed(4);
const color = (x) => (x > 0 ? 'good' : x < 0 ? 'bad' : 'neutral');
const esc = (str) =>
  String(str).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const link =
  'https://github.com/Munsik/engineering-mythbusters/tree/main/experiments/002-retrieval';
let share = () => location.href,
  timer;
function modal(html) {
  $('body').innerHTML = html;
  $('modal').showModal();
  $('modal').scrollTop = 0;
}
$('modal').onclick = (e) => {
  if (e.target === $('modal')) $('modal').close();
};
$('share').onclick = async () => {
  const url = share();
  try {
    await navigator.clipboard.writeText(url);
    $('toast').textContent = live
      ? 'Link copied · Includes the query text'
      : 'Link copied with your settings';
    clearTimeout(timer);
    timer = setTimeout(() => ($('toast').textContent = ''), 3200);
  } catch {
    modal(
      '<h2 id="dialogTitle">Share this view</h2><input readonly id="copy" aria-label="Link">',
    );
    $('copy').value = url;
    $('copy').select();
  }
};

const methods = ['bm25', 'dense', 'hybrid', 'rerank'];
const names = {
  bm25: 'BM25',
  dense: 'Dense vector',
  hybrid: 'Hybrid',
  rerank: 'Hybrid + reranker',
};
const read = async (path) => {
  const r = await fetch(path);
  if (!r.ok) throw Error(path + ' ' + r.status);
  return r.json();
};
let topics,
  metrics,
  rows,
  docs = {},
  lists = {},
  id = null,
  phrase = '',
  more = false,
  times = {},
  source = null;
const title = (q) => topics[q].text;
const rank = (m, key) => lists[m]?.indexOf(key) + 1 || null;
const relevant = (key) => id && topics[id].relevant.includes(key);
const first = (m) => lists[m]?.findIndex(relevant) + 1 || null;
const say = (r) => (r ? '#' + r : 'Miss');
const style = (r) => (!r ? '' : r <= 10 ? 'rescued' : 'partial');
function quality(m) {
  const gold = topics[id].relevant;
  let sum = 0,
    ideal = 0;
  lists[m].slice(0, 10).forEach((key, i) => {
    if (gold.includes(key)) sum += 1 / Math.log2(i + 2);
  });
  for (let i = 0; i < Math.min(gold.length, 10); i++)
    ideal += 1 / Math.log2(i + 2);
  return sum / ideal;
}

$('method').onclick = () =>
  modal(`<div class="eyebrow">EXPERIMENT 002</div>
<h2 id="dialogTitle">What counts as recovery?</h2>
<p>The original 36 queries have no labeled paper in Experiment 001B’s BM25 top 50. All 300 ordered BM25 lists matched when we retested them. A recovery means at least one labeled paper appears in the top 50. The top-10 count measures first-page visibility.</p>
<h3>Four methods</h3><p>Elasticsearch 9.6.0 retrieves 50 BM25 results and 50 exact cosine neighbors using all-MiniLM-L6-v2. Hybrid adds 1/(60 + rank) for each list containing the document and keeps 50. The cross-encoder rescores ranks 1–30 and preserves the last 20. It cannot recover documents outside this pool.</p>
<h3>Reading the evidence</h3><p>nDCG@10 rewards labeled papers near the top. MRR@10 measures the reciprocal rank of the first relevant result. Recall@K averages the fraction of known relevant papers found per query. Hits count queries with at least one match. Unjudged papers receive zero gain. Relevant papers may contradict the claim.</p>
<p>Hybrid versus BM25 is the primary comparison. Its paired 95% interval resamples 300 query IDs 10,000 times. The 36 original misses were selected for BM25 failure. They are not an independent test set.</p>
<h3>Different environments</h3><p>Benchmark ranks, model scores and elapsed times come from 1,200 full pipeline runs on an Apple M4 Pro. Each query has one observation per method. The table reports the 285th fastest of 300 observations per method as p95. An independent Linux replay matched all 1,200 top-50 lists in order. Browser search uses local BM25 and quantized models. Live timings show incremental stages and exclude setup. Only exact test queries receive labels.</p>
<p>Queries stay on this device. A shared link or exported file can contain your text.</p>
<a href="${link}">Reproduce the experiment ↗</a>`);

function paper(key) {
  const [name, text] = docs[key];
  const label = id
    ? relevant(key)
      ? 'Labeled evidence'
      : 'Unjudged'
    : 'Custom query · No judgments';
  const lines = methods
    .map((m) => {
      const r = rank(m, key);
      let score = '';
      if (r && live) {
        const v = source[m][r - 1].score;
        score =
          v == null
            ? 'Unchanged tail'
            : (m === 'bm25'
                ? 'BM25 '
                : m === 'dense'
                  ? 'Cosine '
                  : m === 'hybrid'
                    ? 'RRF '
                    : 'Logit ') + v.toFixed(5);
      } else if (!live) {
        if (m === 'hybrid' && (rank('bm25', key) || rank('dense', key))) {
          const fusion = ['bm25', 'dense'].reduce(
            (sum, k) => sum + (rank(k, key) ? 1 / (60 + rank(k, key)) : 0),
            0,
          );
          score = 'RRF ' + fusion.toFixed(5) + (r ? '' : ' · cut');
        }
        if (m === 'rerank' && r)
          score =
            r > 30
              ? 'Unchanged tail'
              : 'Logit ' + rows[id].logits[rank('hybrid', key) - 1].toFixed(4);
      }
      return (
        '<tr><td>' +
        names[m] +
        '</td><td>' +
        (!lists[m] ? '—' : r ? '#' + r : 'Outside 50') +
        '</td><td>' +
        score +
        '</td></tr>'
      );
    })
    .join('');
  modal(
    `<div class="eyebrow">SCIFACT · ${esc(key)}</div><h2 id="dialogTitle">${esc(name)}</h2><p>${label} · ${esc(phrase)}</p><table><tbody>${lines}</tbody></table><h3>Abstract</h3><p>${esc(text)}</p><a href="https://www.semanticscholar.org/search?q=${encodeURIComponent(name)}" target="_blank" rel="noopener noreferrer">Find by title ↗</a>`,
  );
}
function labels() {
  modal(
    `<div class="eyebrow">BEIR · QUERY #${id}</div><h2 id="dialogTitle">Labeled papers</h2><p>${esc(phrase)}</p>` +
      topics[id].relevant
        .map(
          (key) =>
            `<button class="labeldoc" data-id="${key}">${esc(docs[key][0])}<br><small>${methods.map((m) => names[m] + ' ' + (lists[m] ? say(rank(m, key)) : '—')).join(' · ')}</small></button>`,
        )
        .join(''),
  );
  $('body')
    .querySelectorAll('button')
    .forEach((b) => (b.onclick = () => paper(b.dataset.id)));
}

let misses, recorded;
function render() {
  $('explorer').hidden = false;
  $('queryHeading').textContent = live ? phrase : 'Inspect a query';
  const target = live ? './?id=' + id + '#explorer' : '?mode=live#id=' + id;
  $('topicStats').innerHTML = id
    ? `<b>Query #${id}</b><span>${misses.includes(id) ? 'Original BM25 miss' : 'Original BM25 hit'} · ${topics[id].relevant.length} labeled</span><button id="labels" class="textlink">View evidence</button>
 <a class="textlink" href="${target}">${live ? 'Compare benchmark' : 'Run live'} ↗</a>`
    : 'Custom query · No judgments. Open a paper to inspect its ranks and abstract.';
  if (id) $('labels').onclick = labels;
  $('grid').innerHTML = methods
    .map((m) => {
      const ar = lists[m],
        r = first(m);
      const desc = id
        ? 'First hit ' + (r ? '#' + r : '· none')
        : 'Top ' + (ar?.length || 0);
      const detail = live
        ? (m === 'bm25'
            ? 'Lexical'
            : m === 'dense'
              ? 'Vector'
              : m === 'hybrid'
                ? 'Fusion only'
                : 'Rescore only') +
          ' · ' +
          (times[m]?.toFixed(1) ?? '—') +
          ' ms'
        : 'nDCG@10 · ' + quality(m).toFixed(3);
      const past = live
        ? (recorded[id] ? 'Recorded ' + say(recorded[id][m]) : '')
        : 'End to end · ' + rows[id].ms[m].toFixed(2) + ' ms';
      const head = `<div class="rank ${style(r)}"><h3>${names[m]}</h3><b>${ar ? desc : 'Waiting…'}</b><p>${ar ? detail : ''}</p><p>${past}</p></div>`;
      if (!ar) return '<div class="col">' + head + '</div>';
      return (
        '<div class="col">' +
        head +
        ar
          .slice(0, more ? 10 : 5)
          .map((key, i) => {
            const ok = relevant(key);
            return `<button class="paper ${ok ? 'relevant' : ''}" data-id="${key}" title="${esc(docs[key][0])}"><strong>${i + 1}</strong><span><em>${esc(docs[key][0])}</em><small>${ok ? '✓ Labeled · ' : ''}ID ${key}</small></span></button>`;
          })
          .join('') +
        (ar.length === 0 ? '<p>No keyword matches.</p>' : '') +
        '</div>'
      );
    })
    .join('');
  const cards = [...$('grid').querySelectorAll('button')];
  cards.forEach((b) => {
    b.onclick = () => paper(b.dataset.id);
    const glow = (on) =>
      cards
        .filter((x) => x.dataset.id === b.dataset.id)
        .forEach((x) => x.classList.toggle('hover', on));
    b.onmouseenter = b.onfocus = () => glow(true);
    b.onmouseleave = b.onblur = () => glow(false);
  });
  $('more').textContent = more ? 'Show top 5' : 'Show top 10';
}
$('more').onclick = () => {
  more = !more;
  render();
};

async function benchmark() {
  [rows, docs] = await Promise.all([
    read('run.json').then((run) => run.results),
    read('../scifact/corpus.json'),
  ]);
  const all = Object.keys(topics),
    stats = metrics.metrics;
  const active = Object.hasOwn(topics, input.get('id'))
    ? input.get('id')
    : '800';
  const groups = {
    '36 misses': misses,
    Recovered: misses.filter((q) => recorded[q].hybrid),
    'Still missing': misses.filter((q) => !recorded[q].hybrid),
    'New losses': all.filter(
      (q) =>
        !misses.includes(q) &&
        !rows[q].hybrid.some((d) => topics[q].relevant.includes(d)),
    ),
    'All 300': all,
  };
  let group =
    Object.hasOwn(groups, input.get('group')) &&
    groups[input.get('group')].includes(active)
      ? input.get('group')
      : misses.includes(active)
        ? '36 misses'
        : 'All 300';
  more = input.get('rows') === '10';
  $('matrix').innerHTML =
    '<div class="matRow labels"><span>Method</span><div></div><b>Top 10</b><b>Top 50</b></div>' +
    methods
      .map((m) => {
        const cells = misses
          .map((q) => {
            const r = recorded[q][m];
            const hint = names[m] + ' · Query ' + q + ' · ' + say(r);
            return `<button class="cell ${r ? (r <= 10 ? 'hit10' : 'hit50') : ''}" data-q="${q}" aria-label="${hint}" title="${hint}"></button>`;
          })
          .join('');
        return `<div class="matRow"><span>${names[m]}</span><div class="tiles">${cells}</div><b>${stats[m].rescued10}</b><b>${stats[m].rescued50}</b></div>`;
      })
      .join('');
  $('table').innerHTML = methods
    .map((m) => {
      const s = stats[m];
      const best = s.ndcg === Math.max(...methods.map((k) => stats[k].ndcg));
      return `<tr><td>${names[m]}</td><td class="${best ? 'topscore' : ''}"><span class="bar"><i style="width:${100 * s.ndcg}%"></i></span>${s.ndcg.toFixed(4)}</td><td>${s.mrr.toFixed(4)}</td><td>${s.r10.toFixed(4)}</td><td>${s.r50.toFixed(4)}</td><td>${s.hits50}</td><td class="good">+${s.rescued50}</td><td class="bad">${s.lost50 ? '−' + s.lost50 : '0'}</td><td>${s.p95.toFixed(1)}</td></tr>`;
    })
    .join('');
  const c = metrics.contrasts['bm25-hybrid'];
  $('finding').innerHTML =
    `<b>Hybrid vs. BM25</b> · ${signed(c.mean)} mean nDCG@10 · 95% paired interval [${signed(c.ci[0])}, ${signed(c.ci[1])}] · ${stats.hybrid.hits50 - stats.bm25.hits50} more queries with evidence in the top 50.`;
  const cells = [...$('matrix').querySelectorAll('.cell')];
  function show(q) {
    const list = groups[group];
    id = q;
    phrase = title(q);
    lists = rows[q];
    $('page').textContent = list.indexOf(q) + 1 + ' / ' + list.length;
    $('query').value = q;
    $('current').textContent = phrase;
    cells.forEach((cell) =>
      cell.classList.toggle('active', cell.dataset.q === q),
    );
    $('readout').innerHTML =
      `<b>#${q}</b><span>${esc(phrase)}</span><a class="textlink" href="#explorer">Inspect ranks ↓</a>`;
    render();
    const url = new URL(location.href);
    url.search = new URLSearchParams({ id: q, group, rows: more ? 10 : 5 });
    history.replaceState(null, '', url);
  }
  function choose(q) {
    $('query').replaceChildren(
      ...groups[group].map((k) => new Option('#' + k + ' · ' + title(k), k)),
    );
    $('filters').replaceChildren(
      ...Object.keys(groups).map((g) => {
        const btn = document.createElement('button');
        btn.textContent = g;
        btn.title = 'Hybrid at 50 · ' + groups[g].length + ' queries';
        btn.disabled = !groups[g].length;
        btn.setAttribute('aria-pressed', String(g === group));
        btn.onclick = () => {
          group = g;
          choose(groups[g][0]);
        };
        return btn;
      }),
    );
    show(q);
  }
  cells.forEach(
    (cell) =>
      (cell.onclick = () => {
        group = '36 misses';
        choose(cell.dataset.q);
        $('explorer').scrollIntoView({ block: 'start' });
      }),
  );
  $('query').onchange = (e) => show(e.target.value);
  function move(d) {
    const list = groups[group];
    show(list[(list.indexOf(id) + d + list.length) % list.length]);
  }
  $('prev').onclick = () => move(-1);
  $('next').onclick = () => move(1);
  $('more').onclick = () => {
    more = !more;
    show(id);
  };
  $('measured').hidden = false;
  choose(active);
  if (location.hash === '#explorer')
    $('explorer').scrollIntoView({ block: 'start' });
  $('limitations').innerHTML =
    'Recovery filters use Hybrid at 50. Each time above is a single end-to-end measurement on an Apple M4 Pro. The 36 misses were selected for BM25 failure. Use all 300 queries to compare overall quality. <a href="summary.json" download>Per-query metrics ↓</a> · <a href="rankings.json" download>Independent Linux replay ↓</a>';
}

function playground() {
  const hash = new URLSearchParams(location.hash.slice(1)),
    field = $('phrase');
  let worker,
    busy = false;
  const sample = $('samples');
  sample.append(
    ...misses.map((q) => new Option('#' + q + ' · ' + title(q), q)),
  );
  $('browse').hidden = true;
  $('filters').hidden = true;
  field.value = Object.hasOwn(topics, hash.get('id'))
    ? title(hash.get('id'))
    : (hash.get('text') || '').slice(0, 320);
  function syncSample() {
    sample.value = misses.find((q) => title(q) === field.value.trim()) || '';
  }
  syncSample();
  field.oninput = syncSample;
  share = () =>
    location.origin +
    location.pathname +
    '?mode=live#' +
    new URLSearchParams({ text: field.value.trim() });
  function lock(value) {
    busy = value;
    field.readOnly = value;
    sample.disabled = value;
    $('example').disabled = value;
    $('go').textContent = value ? 'Stop' : 'Compare ↵';
    $('search').noValidate = value;
    if (!value) $('bar').hidden = true;
  }
  function fail(message) {
    worker?.terminate();
    worker = null;
    lock(false);
    $('progress').textContent = message;
    if (!lists.bm25) $('steps').hidden = false;
  }
  function receive({ data: d }) {
    if (d.type === 'error') {
      console.error(d.message);
      fail(
        'Could not complete all stages. Check the connection and retry in a browser with WebAssembly.',
      );
      return;
    }
    if (d.type === 'status') {
      $('progress').textContent = d.text;
      if (d.done) {
        $('bar').hidden = false;
        $('bar').value = d.done;
      }
      return;
    }
    docs = d.docs;
    source = d.lists;
    times = d.times;
    lists = Object.fromEntries(
      Object.entries(source).map(([m, list]) => [m, list.map((x) => x.id)]),
    );
    if (d.type === 'complete') {
      lock(false);
      $('export').hidden = false;
      $('progress').textContent =
        'Four rankings ready. Timings show individual stages on this device, excluding setup.';
    }
    render();
  }
  function start() {
    if (busy) {
      fail('Search stopped.');
      return;
    }
    const s = field.value.trim();
    if (!/[\p{L}\p{N}]/u.test(s)) {
      $('progress').textContent = 'Enter a question with words or numbers.';
      return;
    }
    lock(true);
    phrase = s;
    source = null;
    lists = {};
    docs = {};
    more = false;
    id = Object.keys(topics).find((q) => title(q) === s) || null;
    history.replaceState(null, '', '?mode=live');
    $('steps').hidden = true;
    $('explorer').hidden = true;
    $('export').hidden = true;
    $('progress').textContent = 'Starting local retrieval…';
    try {
      if (!worker) {
        worker = new Worker(new URL('./worker.mjs', import.meta.url), {
          type: 'module',
        });
        worker.onmessage = receive;
        worker.onerror = () =>
          fail('Worker unavailable. Reload this page in a modern browser.');
      }
      worker.postMessage({
        query: phrase,
        gold: id ? topics[id].relevant : [],
      });
    } catch {
      fail('Could not initialize the search. Check your connection and retry.');
    }
  }
  $('search').onsubmit = (e) => {
    e.preventDefault();
    start();
  };
  sample.onchange = () => {
    if (sample.value) {
      field.value = title(sample.value);
      start();
    }
  };
  $('example').onclick = () => {
    field.value = 'How does sleep affect learning and memory?';
    syncSample();
    start();
  };
  $('export').onclick = () => {
    const payload = {
      source: 'Browser · BEIR/SciFact',
      query: phrase,
      topicId: id,
      stageTimesMs: times,
      rankings: source,
      labels: id ? topics[id].relevant : null,
      recordedFirstRanks: recorded[id] || null,
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      }),
    );
    a.download = 'scifact-retrieval.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $('limitations').innerHTML =
    'Browser BM25 and quantized MiniLM can differ from Elasticsearch. Only exact test texts have labels. The cross-encoder reorders the first 30 of 50 fused results. <a href="./">See benchmark ↗</a>';
}
async function main() {
  const csv = await fetch('recovery.csv').then((r) => r.text());
  recorded = Object.fromEntries(
    csv
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => {
        const [q, positive, ...cells] = line.split(',');
        return [
          q,
          Object.fromEntries(
            methods.map((m, i) => [m, Number(cells[i]) || null]),
          ),
        ];
      }),
  );
  misses = Object.keys(recorded);
  if (misses.length !== 36) throw Error('Expected 36 original misses');
  [topics, metrics] = await Promise.all([
    read('../scifact/topics.json'),
    read('metrics.json'),
  ]);
  if (live) playground();
  else await benchmark();
  $('loading').hidden = true;
}
main().catch((error) => {
  console.error(error);
  $('loading').textContent = 'Could not load the experiment. Please reload.';
});
