'use strict';
const $ = (id) => document.getElementById(id);
const icons = {
  book: 'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0zM12 6v14',
  git: 'M8 20C-2 16 1 2 12 2s14 14 4 18v-3c0-1 0-2-1-2 5-1 5-6 3-8V4l-4 2h-4L6 4v3c-2 2-2 7 3 8-1 0-1 1-1 2v3m0-2c-4 1-3-2-5-2',
  share: 'M9 15l6-6M6 12l-2 2a4.25 4.25 0 0 0 6 6l3-3M18 12l2-2a4.25 4.25 0 0 0-6-6l-3 3',
  sliders:
    'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  flow: 'M3 6h4c5 0 5 12 10 12h4M3 18h4c5 0 5-12 10-12h4M18 3l3 3-3 3m0 6 3 3-3 3',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  search: 'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  close: 'M6 6l12 12M6 18 18 6',
  database: 'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 6v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
  trend: 'M3 3v18h18M6 16l5-6 4 3 6-8m-5 0h5v5',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  check: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
  warn: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v6m0 4v-.5',
};
const svg = (icon) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[icon]}"/></svg>`;
const icon = (name) => '<i>' + svg(name) + '</i>';
document.querySelectorAll('[data-icon]').forEach((e) => (e.innerHTML = svg(e.dataset.icon)));
const fmt = (x) => x.toFixed(3),
  signed = (x) => (x > 0 ? '+' : '') + fmt(x);
const windows = [0, 10, 30, 50];
const nameOf = (n) => (n ? 'Top ' + n : 'BM25');
const tone = (x) => (x > 0 ? 'good' : x < 0 ? 'bad' : 'muted');
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
function dialog(html) {
  $('body').innerHTML = html;
  $('modal').showModal();
  $('modal').scrollTop = 0;
}
$('modal').onclick = (e) => {
  if (e.target === $('modal')) $('modal').close();
};
let timer;
const offline = location.protocol === 'file:';
let shareURL = location.href;
$('share').onclick = async () => {
  try {
    await navigator.clipboard.writeText(shareURL);
    $('toast').textContent = 'Link copied with your settings';
    clearTimeout(timer);
    timer = setTimeout(() => ($('toast').textContent = ''), 2500);
  } catch {
    dialog(
      '<h2 id="dialogtitle">Share this view</h2><input readonly aria-label="View URL" id="url">',
    );
    $('url').value = shareURL;
    $('url').select();
  }
};
function init({ meta, queries, passages }) {
  const docs = Object.fromEntries(passages.map((x) => [x.id, x]));
  const all = windows.map((n) => {
    const times = queries.flatMap((q) => q.runs[n].ms).sort((a, b) => a - b);
    return {
      n,
      quality: mean(queries.map((q) => q.runs[n].ndcg)),
      p95: times[Math.ceil(times.length * 0.95) - 1],
      times,
    };
  });
  const max = Math.max(300, Math.ceil(Math.max(...all.map((a) => a.p95)) / 50) * 50);
  $('budget').max = max;
  $('max').textContent = max + ' ms';
  const params = new URLSearchParams(offline ? location.hash.slice(1) : location.search);
  let w = Number(params.get('window') ?? 30),
    q = queries.find((x) => x.id === params.get('q')) ?? queries[6];
  if (!windows.includes(w)) w = 30;
  let base = Number(params.get('base') ?? 0);
  if (!windows.includes(base)) base = 0;
  let k = params.get('rows') === '10' ? 10 : 5,
    filter = 0;
  $('budget').value = params.get('budget') ?? 150;
  $('run').textContent =
    `Elasticsearch ${meta.es} · MiniLM L6 · ${meta.cpu} · 300 requests · ${meta.date}`;
  $('query').replaceChildren(...queries.map((x) => new Option(x.query, x.id)));
  $('windows').innerHTML = windows
    .map(
      (n) =>
        `<button data-w="${n}" aria-label="${n ? 'Rerank top ' + n : 'BM25 only'}">${n || 'Off'}</button>`,
    )
    .join('');
  const delta = (item, a, b) => item.runs[b].ndcg - item.runs[a].ndcg;
  const changes = (a, b) =>
    [1, 0, -1].map((sign) => queries.filter((x) => Math.sign(delta(x, a, b)) === sign).length);
  function sync() {
    const p = new URLSearchParams({ q: q.id, base, window: w, budget: $('budget').value, rows: k });
    history.replaceState(null, '', (offline ? '#' : '?') + p);
    shareURL = offline ? 'https://munsik.github.io/engineering-mythbusters/?' + p : location.href;
  }
  function config() {
    const budget = +$('budget').value;
    const current = all.find((x) => x.n === w);
    const diff = current.quality - all.find((x) => x.n === base).quality;
    $('base').value = base;
    const spare = budget - current.p95;
    const best = all
      .filter((x) => x.p95 <= budget)
      .sort((a, b) => b.quality - a.quality || a.p95 - b.p95)[0];
    $('count').textContent = w ? w + ' documents' : 'BM25 only';
    $('ms').textContent = budget + ' ms';
    $('budget').style.setProperty('--fill', (budget / max) * 100 + '%');
    $('quality').textContent = fmt(current.quality);
    $('latency').innerHTML = current.p95.toFixed(1) + '<small> ms</small>';
    $('gain').textContent = w !== base ? signed(diff) + ' vs ' + nameOf(base) : 'Same setting';
    $('gain').className = tone(diff);
    $('slack').textContent = Math.abs(spare).toFixed(1) + ' ms ' + (spare < 0 ? 'over' : 'under');
    $('slack').className = tone(spare);
    $('advice').classList.toggle('warn', spare < 0);
    $('advice').innerHTML =
      icon(spare < 0 ? 'warn' : 'check') +
      '<div>' +
      (!best
        ? 'No measured option fits this budget.'
        : best.n === w
          ? nameOf(w) + ' has the highest mean quality within budget.'
          : `Best within budget · <button data-w="${best.n}">Use ${nameOf(best.n)}</button>`) +
      '</div>';
    $('options').innerHTML =
      '<div class="line"><span>Window</span><span>nDCG@10</span><span>p95</span><span>Over ' +
      budget +
      ' ms</span></div>' +
      all
        .map(
          (a) =>
            `<button class="line" data-w="${a.n}"><span>${nameOf(a.n)}</span><span>${fmt(a.quality)}</span><span>${a.p95.toFixed(1)} ms</span><span class="${a.p95 <= budget ? 'good' : 'bad'}">${a.times.filter((t) => t > budget).length} / 75</span></button>`,
        )
        .join('');
    document
      .querySelectorAll('[data-w]')
      .forEach((e) => e.setAttribute('aria-pressed', String(+e.dataset.w === w)));
    plot(budget);
    sync();
  }
  function plot(budget) {
    const lo = Math.max(0, Math.floor(Math.min(...all.map((a) => a.quality)) * 10) / 10 - 0.05);
    const hi = Math.min(1, Math.ceil(Math.max(...all.map((a) => a.quality)) * 10) / 10 + 0.05);
    const X = (x) => 50 + (423 * x) / max,
      Y = (y) => 202 - (174 * (y - lo)) / (hi - lo);
    let s = `<rect x="50" y="16" width="${X(budget) - 50}" height="186" fill="#e9f9f4"/>`;
    for (let i = 0; i <= 4; i++) {
      const val = lo + ((hi - lo) * i) / 4,
        y = Y(val);
      s += `<path d="M50 ${y}h423" stroke="#d9e2ec" stroke-dasharray="4 3"/><text x="42" y="${y + 4}" text-anchor="end">${val.toFixed(2)}</text><text x="${X((max * i) / 4)}" y="224" text-anchor="middle">${(max * i) / 4}</text>`;
    }
    s += `<path d="M${X(budget)} 16V202" stroke="#0b9578" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${X(budget)}" y="12" text-anchor="${budget > max * 0.8 ? 'end' : 'middle'}" style="fill:#087864">${budget} ms</text>`;
    s += `<polyline points="${all.map((a) => X(a.p95) + ',' + Y(a.quality)).join(' ')}" fill="none" stroke="#738aff" stroke-width="2.5"/>`;
    for (const a of all) {
      const x = X(a.p95),
        y = Y(a.quality);
      s += `<g class="point" data-w="${a.n}" tabindex="0" role="button" aria-label="Select ${nameOf(a.n)}" aria-pressed="${w === a.n}"><circle cx="${x}" cy="${y}" r="${a.n === w ? 10 : 6}" fill="${a.n === w ? '#354fea' : 'white'}" stroke="#354fea" stroke-width="2.5"/><text x="${x}" y="${y - 18}" text-anchor="${x < 74 ? 'start' : x > 445 ? 'end' : 'middle'}">${nameOf(a.n)}</text></g>`;
    }
    $('plot').innerHTML =
      '<svg viewBox="0 0 500 235" aria-label="Shaded area is within budget">' + s + '</svg>';
  }
  function showDocument(id) {
    const p = docs[id],
      grade = q.labels[id] || 0,
      rank = q.pool.indexOf(id) + 1;
    const top = q.runs[w].top.indexOf(id) + 1;
    dialog(`<div class="kicker">DOCUMENT ${id} / GRADE ${grade} OF 2</div><h2 id="dialogtitle">${p.title}</h2><p>${p.passage}</p>
      <h3>For this question</h3><p>${q.query}</p><p><strong>${['Unrelated', 'Supporting evidence', 'Direct answer'][grade]}</strong> · BM25 #${rank} → ${top ? '#' + top : 'outside the top 10'}</p>
      <p>${!w ? 'Reranking is off.' : rank > w ? 'Outside the selected window. The model never saw this passage.' : 'Inside the window. MiniLM assigned a raw score of ' + fmt(q.runs[w].logits[rank - 1]) + '. This score is not a probability.'}</p>
      <p class="hint">Fictional content · Relevance grades were assigned before scoring.</p>`);
  }
  function movement() {
    const pos = queries.indexOf(q);
    $('pos').textContent = pos + 1 + ' / ' + queries.length;
    $('query').value = q.id;
    $('query').title = q.query;
    $('target').textContent = w ? 'Reranked · ' + w : 'Reranking off';
    for (const [id, n] of [
      ['score0', base],
      ['scoreW', w],
    ]) {
      $(id).textContent = fmt(q.runs[n].ndcg);
      $(id).title = 'Query nDCG@10';
    }
    $('expand').textContent = k === 5 ? 'Show top 10' : 'Show top 5';
    $('expand').setAttribute('aria-expanded', String(k === 10));
    $('mobilequery').textContent = q.query;
    const logits = q.runs[base].logits;
    const order = q.pool
      .slice(0, base)
      .map((id, i) => ({ id, score: logits[i] }))
      .sort((a, b) => b.score - a.score)
      .map((x) => x.id)
      .concat(q.pool.slice(base));
    const left = order.slice(0, k),
      right = q.runs[w].top.slice(0, k);
    const direct = (n) => q.runs[n].top.filter((id) => q.labels[id] === 2).length;
    $('insight').innerHTML =
      '<strong>Query nDCG@10</strong> ' +
      fmt(q.runs[base].ndcg) +
      ' → ' +
      fmt(q.runs[w].ndcg) +
      ' <span>·</span> Direct answers in top 10 &nbsp;' +
      direct(base) +
      ' → ' +
      direct(w);
    const grade = (id) => ['', 'partial', 'direct'][q.labels[id] || 0];
    function card(id, i, target) {
      const p = docs[id],
        d = order.indexOf(id) - i;
      const change =
        target && d
          ? `<span class="move ${d > 0 ? 'up' : 'down'}">${d > 0 ? '↑' : '↓'}${Math.abs(d)}</span>`
          : '';
      return `<button class="doc ${grade(id)}" data-doc="${id}" title="${p.title}" aria-label="${target ? 'Selected' : nameOf(base)} rank ${i + 1}, ${p.title}, grade ${q.labels[id] || 0}"><span class="rank">${i + 1}</span><span class="name">${p.title}</span>${change}</button>`;
    }
    let html = left.map((id, i) => card(id, i, false) + card(right[i], i, true)).join('');
    const incoming = right.filter((id) => !left.includes(id));
    html += `<div class="bus">${incoming.length ? 'From below #' + k : 'Same ' + k + ' documents'}</div><span class="bus">${incoming.length ? incoming.length + ' new in top ' + k : 'No new entries'}</span>`;
    $('flow').innerHTML = html;
    const row = $('flow').firstChild.offsetHeight;
    const center = (i) => 10 + row / 2 + i * (row + 8);
    const h = $('flow').offsetHeight;
    let paths = right.map((id, i) => {
      const original = left.indexOf(id);
      const y = original === -1 ? h - 9 : center(original),
        z = center(i);
      return {
        g: q.labels[id] || 0,
        s: `<path data-path="${id}" class="${grade(id)}" d="M0 ${y} C45 ${y} 55 ${z} 100 ${z}"/>`,
      };
    });
    for (let i = 0; i < k; i++)
      if (!right.includes(left[i])) {
        paths.push({
          g: -1,
          s: `<path style="opacity:.52" stroke-dasharray="4 4" data-path="${left[i]}" d="M0 ${center(i)} C45 ${center(i)} 55 ${h - 9} 100 ${h - 9}"/>`,
        });
      }
    $('flow').insertAdjacentHTML(
      'beforeend',
      `<svg aria-hidden="true" class="flowlines" viewBox="0 0 100 ${h}" preserveAspectRatio="none">${paths
        .sort((a, b) => a.g - b.g)
        .map((x) => x.s)
        .join('')}</svg>`,
    );
    $('flow')
      .querySelectorAll('button')
      .forEach((b) => {
        const highlight = (active) =>
          document
            .querySelectorAll(
              '[data-doc="' + b.dataset.doc + '"],[data-path="' + b.dataset.doc + '"]',
            )
            .forEach((el) => el.classList.toggle('hover', active));
        b.onmouseenter = b.onfocus = () => highlight(true);
        b.onmouseleave = b.onblur = () => highlight(false);
        b.onclick = () => showDocument(b.dataset.doc);
      });
  }
  function breakdown() {
    const counts = changes(base, w);
    $('pair').textContent = nameOf(base) + ' → ' + nameOf(w) + ' · Δ nDCG@10';
    $('filters').innerHTML = ['All', 'Improved', 'Tied', 'Worse']
      .map(
        (t, i) =>
          `<button data-filter="${i}" aria-pressed="${i === filter}">${t} ${[queries.length, ...counts][i]}</button>`,
      )
      .join('');
    $('rows').innerHTML =
      queries
        .filter((x) => !filter || Math.sign(delta(x, base, w)) === 2 - filter)
        .map((x) => {
          const d = delta(x, base, w);
          return `<button class="row" data-q="${x.id}"><span>${x.query}</span><span>${fmt(x.runs[base].ndcg)}</span><span>${fmt(x.runs[w].ndcg)}</span><span class="${tone(d)}">${signed(d)}</span>${icon('right')}</button>`;
        })
        .join('') || '<p>No questions in this group.</p>';
  }
  const [wins, ties, losses] = changes(30, 50);
  $('finding').innerHTML =
    `<strong>Top 30 → Top 50</strong> · ${signed(all[3].quality - all[2].quality)} mean nDCG@10 for ${(all[3].p95 - all[2].p95).toFixed(1)} ms of additional p95 latency. The shaded area shows your budget.`;
  $('conclusion').textContent =
    `Going from 30 to 50 candidates improved ${wins} questions, tied ${ties} and hurt ${losses}. A higher average can hide a worse answer. A reranker also cannot promote an answer the first stage never retrieved.`;
  function render() {
    config();
    movement();
    breakdown();
  }
  function select(item) {
    q = item;
    movement();
    sync();
  }
  $('query').onchange = (e) => select(queries.find((x) => x.id === e.target.value));
  $('prev').onclick = () => select(queries.at(queries.indexOf(q) - 1));
  $('next').onclick = () => select(queries[(queries.indexOf(q) + 1) % queries.length]);
  $('expand').onclick = () => {
    k = k === 5 ? 10 : 5;
    select(q);
  };
  $('base').onchange = () => {
    base = +$('base').value;
    filter = 0;
    render();
  };
  $('budget').oninput = config;
  $('reset').onclick = () => {
    q = queries[6];
    w = 30;
    base = 0;
    k = 5;
    filter = 0;
    $('budget').value = 150;
    render();
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-w],[data-q],[data-filter]');
    if (!b) return;
    if (b.dataset.w != null) {
      const parent = b.parentNode.id || 'plot';
      w = +b.dataset.w;
      filter = 0;
      render();
      if (parent === 'options' || parent === 'plot')
        $(parent)
          .querySelector('[data-w="' + w + '"]')
          .focus({ preventScroll: true });
    } else if (b.dataset.q) {
      select(queries.find((x) => x.id === b.dataset.q));
      $('query').focus({ preventScroll: true });
      document.querySelector('.explorer').scrollIntoView({ block: 'start' });
    } else {
      filter = +b.dataset.filter;
      breakdown();
      $('filters').children[filter].focus({ preventScroll: true });
    }
  });
  $('plot').onkeydown = (e) => {
    if (['Enter', ' '].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  };
  $('method').onclick = $('details').onclick = () =>
    dialog(`
    <div class="kicker">EXPERIMENT 001</div><h2 id="dialogtitle">How to read this replay</h2>
    <p>Choose a window. Change the left dropdown from BM25 to compare two rerankers with different windows. Open a document to see its text, original rank and grade. Solid curves track the displayed results. Dashed curves leave the visible list. The two small scores above the rows are nDCG@10 for this question, even when only five rows are visible.</p>
    <h3>What changed?</h3><p>Elasticsearch ${meta.es} retrieved 50 of 80 fictional airline articles with BM25. Every article shares a Flight / Flights category to keep the pool full. The local <a href="https://huggingface.co/${meta.model}/tree/${meta.revision}">MiniLM L6 cross-encoder</a> rescored the first 10, 30 or 50. Off keeps the original order. This page replays measurements, with no live inference.</p>
    <h3>How good were the results?</h3><p>Each question has two direct answers (2), one supporting article (1) and 77 unrelated ones (0). These authored labels were frozen before scoring. nDCG@10 rewards better answers near the top. A perfect list scores 1. The mean weights all 15 test questions equally.</p>
    <h3>What does the budget mean?</h3><p>Five development questions warmed up the system. Each configuration ran 75 times across 15 questions in shuffled order. p95 is the 72nd fastest total elapsed time, including local HTTP, tokenization, inference and sorting. A setting fits if p95 is within budget. Individual requests may still exceed it.</p>
    <p>${meta.cpu} · ${meta.system} · ONNX Runtime ${meta.runtime}, ${meta.threads} CPU threads · ${meta.date} UTC. Results depend on this setup.</p>
    <a href="https://github.com/Munsik/engineering-mythbusters/blob/main/experiments/001-reranking/PROTOCOL.md">Read the protocol ↗</a>`);
  $('app').hidden = false;
  render();
  $('loading').hidden = true;
  const mobile = matchMedia('(max-width:650px)');
  mobile.addEventListener('change', movement);
}
async function loadRun() {
  const embedded = $('snapshot');
  if (embedded) return JSON.parse(embedded.textContent);
  const r = await fetch('results.json');
  if (!r.ok) throw Error(r.status);
  return r.json();
}
loadRun()
  .then(init)
  .catch((error) => {
    $('loading').textContent =
      'Could not open the replay. Reload the page or serve the docs directory over HTTP.';
    console.error(error);
  });
