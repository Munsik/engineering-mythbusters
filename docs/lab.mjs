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
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const link =
  'https://github.com/Munsik/engineering-mythbusters/tree/main/experiments/001-reranking/scifact';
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
    modal('<h2 id="dialogTitle">Share this view</h2><input readonly id="copy" aria-label="Link">');
    $('copy').value = url;
    $('copy').select();
  }
};
$('method').onclick = () =>
  modal(`<div class="eyebrow">EXPERIMENT 001 · METHODS</div>
<h2 id="dialogTitle">Two ways to explore retrieval</h2>
<h3>Recorded benchmark</h3><p>The test covers all 300 labeled BEIR SciFact queries and 5,183 abstracts. Elasticsearch 9.6.0 retrieves up to 50 BM25 matches. The original MiniLM L6 cross-encoder runs in a separate CPU client and rescores the first 10, 30 or 50 documents. Each query and document share 256 tokens. All four conditions use identical candidate IDs for each query.</p>
<p>nDCG@10 rewards highly ranked relevant papers. MRR@10 measures the reciprocal rank of the first relevant hit. Recall@10 is the fraction of each query’s known relevant documents found in ten results. A paper counts as relevant whether it supports or refutes the claim. Unjudged papers receive zero credit.</p>
<p>Each setting has 300 sequential client observations after warm-up, including retrieval and scoring. The p95 is the 285th fastest. Paired 95% intervals resample query IDs 10,000 times. The primary comparison is 30 → 50. Other contrasts are exploratory. Queries can share evidence.</p>
<h3>Live Playground</h3><p>Search runs in a Web Worker. A local BM25 implementation splits Unicode words and numbers, then a quantized MiniLM model rescores batches of up to four with ONNX Runtime Web. Tokenization, quantization, batching and hardware can change the order and timing. Rankings are computed from your text. Arbitrary queries have no benchmark grades.</p>
<p>The optional smaller baseline reuses scores from the selected window. It has no separate timing measurement. The page requests static assets. Query text stays in your browser. Share copies it into a link fragment and Export includes it in a local file. Avoid sharing sensitive text.</p>
<a href="${link}">Protocol, measurements and limitations ↗</a>`);

function showArticle(hit, graded, query, extra) {
  const [title, text] = hit.doc;
  modal(`<div class="eyebrow">SCIFACT · ${esc(hit.id)}</div><h2 id="dialogTitle">${esc(title)}</h2>
 <p><strong>Query</strong> · ${esc(query)}</p><p>${graded ? (hit.gold ? 'Labeled relevant · May support or refute the claim.' : 'Unjudged · No published relevance label for this pair.') : 'Custom query · No relevance judgments.'}</p>
 <p>${esc(extra)}</p><h3>Abstract</h3><p>${esc(text)}</p><a target="_blank" rel="noopener noreferrer" href="https://www.semanticscholar.org/search?q=${encodeURIComponent(title)}">Find by title on Semantic Scholar ↗</a>`);
}
const graphObserver = new ResizeObserver((entries) =>
  entries.forEach(({ target }) => drawPaths(target)),
);
function drawPaths(container) {
  const links = container.querySelector('.arcs');
  if (!links) return;
  const rows = [...container.querySelectorAll('.duo')];
  if (!rows.length || !container.offsetWidth) return;
  const mid = (b) => b.offsetTop + b.offsetHeight / 2;
  const end = container.clientWidth / 2;
  const width = rows[0].lastElementChild.offsetLeft - rows[0].firstElementChild.offsetWidth;
  const start = end - width / 2;
  const curves = rows.map((row, i) => {
    const b = row.lastElementChild;
    const j = rows.findIndex((r) => r.firstElementChild.dataset.id === b.dataset.id);
    const y = mid(b),
      from = j < 0 ? y : mid(rows[j].firstElementChild);
    const cls = b.classList.contains('correct') ? 'known' : j !== i ? 'moved' : '';
    const d =
      j < 0
        ? 'M' + (end + width / 5) + ' ' + y + 'H' + (end + width / 2)
        : 'M' +
          start +
          ' ' +
          from +
          ' C' +
          end +
          ' ' +
          from +
          ' ' +
          end +
          ' ' +
          y +
          ' ' +
          (end + width / 2) +
          ' ' +
          y;
    return '<path class="' + cls + '" data-path="' + b.dataset.id + '" d="' + d + '"/>';
  });
  links.innerHTML = curves.join('');
}
function lists(
  el,
  {
    left,
    right,
    headA,
    headB,
    subA,
    subB,
    query,
    graded = false,
    more = false,
    toggle,
    foot,
    open,
  },
) {
  const size = more ? 10 : 5;
  const words = new Set(query.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []);
  function title(s) {
    return s
      .split(/([\p{L}\p{N}]+)/gu)
      .map((t) => (words.has(t.toLowerCase()) ? '<mark>' + esc(t) + '</mark>' : esc(t)))
      .join('');
  }
  const hits = new Map();
  function card(row, idx, second) {
    const x = row[idx];
    if (!x) return '';
    hits.set(x.id, x);
    const delta = left.findIndex((t) => t.id === x.id) - idx;
    const change =
      second && delta
        ? `<span class="change ${color(delta)}">${delta > 0 ? '↑' : '↓'} ${Math.abs(delta)}</span>`
        : '';
    const meta = graded
      ? x.gold
        ? '<span class="badge">Relevant</span>'
        : ' · Unjudged'
      : x.logit != null
        ? ' · logit ' + fmt(x.logit)
        : ' · BM25 ' + fmt(x.bm);
    return `<button class="hit ${x.gold ? 'correct' : ''}" data-id="${esc(x.id)}" title="${esc(x.doc[0])}"><span class="number">${idx + 1}</span><span class="copy"><span class="title">${title(x.doc[0])}</span><small>ID ${esc(x.id)}${meta}</small></span>${change}</button>`;
  }
  const count = Math.min(size, left.length);
  let html = `<div class="rankhead"><div><strong>${headA}</strong><small>${subA}</small></div>${right ? `<div><strong>${headB}</strong><small>${subB}</small></div>` : ''}</div>`;
  for (let i = 0; i < count; i++)
    html +=
      '<div class="' +
      (right ? 'duo' : 'single') +
      '">' +
      card(left, i, false) +
      (right ? card(right, i, true) : '') +
      '</div>';
  html +=
    '<div class="statusbar"><span>' +
    foot +
    '</span>' +
    (left.length > 5
      ? '<button class="more">' +
        (more ? 'Show top 5' : 'Show top ' + Math.min(10, left.length)) +
        '</button>'
      : '') +
    '</div>';
  el.innerHTML = html;
  graphObserver.unobserve(el);
  if (right) {
    el.insertAdjacentHTML('beforeend', '<svg class="arcs" aria-hidden="true"></svg>');
    graphObserver.observe(el);
    drawPaths(el);
  }
  const buttons = [...el.querySelectorAll('.hit')];
  for (const button of buttons) {
    const id = button.dataset.id;
    button.onclick = () => open(hits.get(id));
    const highlight = (on) => {
      buttons.filter((b) => b.dataset.id === id).forEach((b) => b.classList.toggle('hover', on));
      el.querySelector('[data-path="' + id + '"]')?.classList.toggle('hover', on);
    };
    button.onmouseenter = button.onfocus = () => highlight(true);
    button.onmouseleave = button.onblur = () => highlight(false);
  }
  const moreBtn = el.querySelector('.more');
  if (moreBtn) moreBtn.onclick = toggle;
}

async function benchmark() {
  const download = async (path) => {
    const res = await fetch('scifact/' + path + '.json');
    if (!res.ok) throw Error(res.status);
    return res.json();
  };
  const [summary, topics, { meta, results }, docs] = await Promise.all(
    ['summary', 'topics', 'run', 'corpus'].map(download),
  );
  const scores = summary.metrics,
    ids = Object.keys(topics);
  let a = safeWindow(input.get('base'), 30),
    b = safeWindow(input.get('window'), 50);
  let id = Object.hasOwn(topics, input.get('id')) ? input.get('id') : null;
  let group = ['All', 'Improved', 'Tied', 'Worse'].includes(input.get('group'))
    ? input.get('group')
    : 'All';
  let more = input.get('rows') === '10';
  const delta = (q) => summary.topics[q][b].ndcg - summary.topics[q][a].ndcg;
  const options = windows.map((n) => new Option(label(n), n));
  $('base').replaceChildren(...options);
  $('target').replaceChildren(...windows.map((n) => new Option(label(n), n)));
  const slider = $('budget');
  slider.max = Math.ceil(Math.max(...windows.map((n) => scores[n].p95)) / 100) * 100 + 100;
  slider.value = input.get('budget') ?? Math.ceil(scores[30].p95 / 50) * 50;
  function sync() {
    const params = new URLSearchParams({
      mode: 'benchmark',
      id,
      base: a,
      window: b,
      group,
      rows: more ? 10 : 5,
      budget: slider.value,
    });
    history.replaceState(null, '', '?' + params);
  }
  function budget() {
    const ms = +slider.value;
    const best = windows
      .filter((n) => scores[n].p95 <= ms)
      .sort((x, y) => scores[y].ndcg - scores[x].ndcg || scores[x].p95 - scores[y].p95)[0];
    $('limit').textContent = ms + ' ms';
    $('recommend').textContent =
      best == null ? 'No setting fits' : 'Best in budget · ' + label(best);
    $('recommend').style.color = best == null ? 'var(--orange)' : '';
    sync();
  }
  slider.oninput = budget;
  function overview() {
    $('base').value = a;
    $('target').value = b;
    $('scores').innerHTML =
      '<div class="score"><span>Window</span><span class="metric">nDCG@10</span><span>MRR@10</span><span>Recall@10</span><span>p95 (ms)</span></div>' +
      windows
        .map(
          (n) =>
            `<button class="score ${n === b ? 'pick' : n === a ? 'reference' : ''}" data-n="${n}" aria-pressed="${n === b}"><span>${label(n)}</span><span class="metric"><span class="track"><i style="width:${scores[n].ndcg * 100}%"></i></span><b>${fmt(scores[n].ndcg)}</b></span><span>${fmt(scores[n].mrr)}</span><span>${fmt(scores[n].recall)}</span><span>${scores[n].p95.toFixed(1)}</span></button>`,
        )
        .join('');
    $('scores')
      .querySelectorAll('button')
      .forEach((x) => (x.onclick = () => change(a, +x.dataset.n)));
    const diff = scores[b].ndcg - scores[a].ndcg;
    const ci =
      a === b
        ? [0, 0]
        : a < b
          ? summary.contrasts[a + '-' + b].ci
          : summary.contrasts[b + '-' + a].ci.map((x) => -x).reverse();
    const lag = scores[b].p95 - scores[a].p95;
    $('difference').innerHTML =
      `<strong class="${color(diff)}">${signed(diff)}</strong><span>95% CI [${signed(ci[0])}, ${signed(ci[1])}]</span>
    <p>${a === b ? 'Choose two different windows to compare.' : `${lag > 0 ? '+' : ''}${lag.toFixed(1)} ms p95 · ${ci[0] <= 0 && ci[1] >= 0 ? 'The interval includes zero.' : diff > 0 ? 'Higher mean quality on this set.' : 'Lower mean quality on this set.'}`}</p>`;
    const groups = {
      All: ids,
      Improved: ids.filter((q) => delta(q) > 0),
      Tied: ids.filter((q) => delta(q) === 0),
      Worse: ids.filter((q) => delta(q) < 0),
    };
    if (!groups[group].length) group = 'All';
    const counts = Object.entries(groups).slice(1);
    $('counts').innerHTML =
      '<div class="stack">' +
      counts.map(([, arr]) => '<i style="flex:' + arr.length + '"></i>').join('') +
      '</div><div class="key">' +
      counts
        .map(([name, arr]) => '<span>' + arr.length + ' ' + name.toLowerCase() + '</span>')
        .join('') +
      '</div>';
    $('filters').replaceChildren(
      ...Object.entries(groups).map(([g, qs]) => {
        const btn = document.createElement('button');
        btn.textContent = g + ' ' + qs.length;
        btn.disabled = !qs.length;
        btn.setAttribute('aria-pressed', String(group === g));
        btn.onclick = () => {
          group = g;
          id = null;
          overview();
        };
        return btn;
      }),
    );
    const list = groups[group]
      .slice()
      .sort((x, y) => Math.abs(delta(y)) - Math.abs(delta(x)) || Number(x) - Number(y));
    if (!list.includes(id)) id = list[0];
    $('query').replaceChildren(...list.map((q) => new Option('#' + q + ' · ' + topics[q].text, q)));
    $('query').onchange = (e) => {
      id = e.target.value;
      detail(list);
    };
    $('prev').onclick = () => {
      id = list.at(list.indexOf(id) - 1);
      detail(list);
    };
    $('next').onclick = () => {
      id = list[(list.indexOf(id) + 1) % list.length];
      detail(list);
    };
    detail(list);
    budget();
  }
  function change(x, y) {
    a = x;
    b = y;
    group = 'All';
    overview();
  }
  $('base').onchange = (e) => change(+e.target.value, b);
  $('target').onchange = (e) => change(a, +e.target.value);
  function detail(list) {
    const topic = topics[id],
      row = results[id];
    const pool = row.pool.map((key, i) => ({
      id: key,
      doc: docs[key],
      gold: topic.relevant.includes(key),
      rank: i + 1,
    }));
    const ordered = (n) => {
      const logits = row.runs[n].logits;
      return pool
        .slice(0, n)
        .sort((x, y) => logits[y.rank - 1] - logits[x.rank - 1])
        .concat(pool.slice(n));
    };
    const left = ordered(a),
      right = ordered(b);
    const score = (n) => 'nDCG@10 · ' + fmt(summary.topics[id][n].ndcg);
    $('query').value = id;
    $('current').textContent = topic.text;
    $('page').textContent = list.indexOf(id) + 1 + ' / ' + list.length;
    const found = pool.filter((x) => x.gold).length;
    $('topicStats').innerHTML =
      `<span>Query #${id}</span><span>${found} of ${topic.relevant.length} labeled papers retrieved</span><strong class="${color(delta(id))}">Δ ${signed(delta(id))} nDCG@10</strong><button class="textlink" id="gold">View labels</button><a href="?mode=live#${new URLSearchParams({ text: topic.text, window: b || 10 })}">Try live ↗</a>`;
    $('gold').onclick = () =>
      modal(
        `<div class="eyebrow">PUBLISHED RELEVANCE LABELS</div><h2 id="dialogTitle">${esc(topic.text)}</h2>` +
          topic.relevant
            .map(
              (d) =>
                `<p><strong>${esc(docs[d][0])}</strong><br>ID ${d} · ${row.pool.includes(d) ? 'BM25 #' + (row.pool.indexOf(d) + 1) : 'Missing from the candidate pool'}</p>`,
            )
            .join(''),
      );
    lists($('graded'), {
      left,
      right,
      headA: label(a),
      headB: label(b),
      subA: score(a),
      subB: score(b),
      query: topic.text,
      graded: true,
      more,
      toggle: () => {
        more = !more;
        detail(list);
      },
      foot: 'Green marks labeled evidence. A match may support or refute the claim.',
      open: (x) => {
        const info = (n, arr) =>
          label(n) +
          ' #' +
          (arr.indexOf(x) + 1) +
          (n && x.rank <= n ? ' (logit ' + fmt(row.runs[n].logits[x.rank - 1]) + ')' : '');
        showArticle(
          x,
          true,
          topic.text,
          'Original rank ' + x.rank + ' · ' + info(a, left) + ' → ' + info(b, right),
        );
      },
    });
    sync();
  }
  const c = summary.contrasts['30-50'];
  $('findings').innerHTML =
    `<p><b>The 30 → 50 test</b>${c.wins} queries improved and ${c.losses} fell. The mean change was ${signed(c.mean)}. ${c.ci[0] <= 0 && c.ci[1] >= 0 ? 'These data are consistent with no average gain.' : 'This interval excludes zero for this sample.'}</p>
 <p><b>Retrieval sets the ceiling</b>Mean recall@50 was ${fmt(summary.recall50)}. For ${summary.misses} questions no labeled document reached the candidate pool. We kept those queries in every average.</p>
 <p><b>One machine, 1,200 requests</b>Elasticsearch ${esc(meta.es)} and MiniLM L6 on ${esc(meta.cpu)}. Each p95 uses 300 individual requests. This measures local response time on ${esc(meta.date)}.</p>`;
  $('benchdata').hidden = false;
  $('loading').hidden = true;
  overview();
}
function playground() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  let depth = safeWindow(fragment.get('window'), 10);
  let baseline = safeWindow(fragment.get('base'), 0);
  const compare = $('compareLive');
  compare.onchange = () => {
    baseline = +compare.value;
    render();
  };
  let worker,
    busy = false,
    latest = null,
    more = false;
  const box = $('phrase');
  box.value = (fragment.get('text') || '').slice(0, 320);
  const chosen = () => box.value.trim();
  share = () =>
    location.origin +
    location.pathname +
    '?mode=live#' +
    new URLSearchParams({ text: chosen(), window: depth, base: baseline });
  function state(text, error = false) {
    $('progress').classList.toggle('error', error);
    $('progress').textContent = text;
  }
  function wait(flag) {
    busy = flag;
    $('submit').textContent = flag ? 'Stop' : 'Search ↵';
    box.readOnly = flag;
    $('search').toggleAttribute('novalidate', flag);
    $('depth')
      .querySelectorAll('button')
      .forEach((btn) => (btn.disabled = flag));
    $('examples')
      .querySelectorAll('button')
      .forEach((btn) => (btn.disabled = flag));
    if (!flag) $('bar').hidden = true;
  }
  function buttons() {
    $('depth').replaceChildren(
      ...windows.map((n) => {
        const node = document.createElement('button');
        node.type = 'button';
        node.textContent = n || 'Off';
        node.setAttribute('aria-pressed', String(depth === n));
        node.onclick = () => {
          depth = n;
          buttons();
          if (chosen()) search();
        };
        return node;
      }),
    );
  }
  function render() {
    const { pool, query, scores, searchMs, modelMs, limit } = latest;
    $('hits').hidden = false;
    $('empty').hidden = true;
    $('resultsTitle').textContent = query;
    $('export').disabled = busy;
    const alternatives = windows.filter((n) => n === 0 || n < limit);
    $('liveBaseline').hidden = !scores || alternatives.length === 1;
    if (scores && !alternatives.includes(baseline)) baseline = 0;
    const active = scores ? baseline : 0;
    compare.replaceChildren(...alternatives.map((n) => new Option(label(n), n)));
    compare.value = active;
    latest.baseline = active;
    $('timings').textContent =
      pool.length +
      ' candidates · BM25 ' +
      searchMs.toFixed(1) +
      ' ms' +
      (scores
        ? ' · MiniLM ' + modelMs.toFixed(1) + ' ms · This device, excluding setup'
        : ' · Browser search');
    if (!pool.length) {
      $('rankings').textContent =
        'No matching words in this corpus. Try fewer terms or an English synonym.';
      return;
    }
    const right = scores
      ? pool
          .slice(0, limit)
          .map((x, i) => ({ ...x, logit: scores[i] }))
          .sort((x, y) => y.logit - x.logit)
      : null;
    const left = active
      ? pool
          .slice(0, active)
          .map((x, i) => ({ ...x, logit: scores[i] }))
          .sort((x, y) => y.logit - x.logit)
          .concat(pool.slice(active))
      : pool;
    latest.baselineRanking = left.map((x) => x.id);
    const k = Math.min(10, pool.length);
    const overlap = right
      ? right.slice(0, k).filter((x) => left.slice(0, k).some((y) => y.id === x.id)).length
      : 0;
    lists($('rankings'), {
      left,
      right,
      query,
      headA: active ? 'MiniLM · Top ' + active : 'BM25',
      headB: 'MiniLM · Top ' + limit,
      subA: active ? 'Raw model score' : 'Keyword score',
      subB: 'Raw model score',
      more,
      toggle: () => {
        more = !more;
        render();
      },
      foot: right
        ? `${overlap} of ${k} documents in common · ${active ? 'Both columns reuse the same model scores.' : 'Compare ranks across the different scoring scales.'}`
        : 'Keyword matches in the SciFact corpus.',
      open: (x) => {
        const pos = right?.findIndex((y) => y.id === x.id);
        const detail = right
          ? pos >= 0
            ? ' → MiniLM #' + (pos + 1) + ' (logit ' + fmt(right[pos].logit) + ')'
            : ' · Outside the reranking window'
          : '';
        showArticle(
          x,
          false,
          query,
          'BM25 #' +
            x.rank +
            ' (score ' +
            fmt(x.bm) +
            ')' +
            (active ? ' → Top ' + active + ' #' + (left.findIndex((y) => y.id === x.id) + 1) : '') +
            detail,
        );
      },
    });
  }
  function stop(msg, error = false) {
    worker?.terminate();
    if (!latest.pool) $('empty').hidden = false;
    worker = null;
    wait(false);
    state(msg, error);
    $('export').disabled = false;
  }
  function receive({ data: d }) {
    if (d.type === 'status') state(d.text);
    else if (d.type === 'pool') {
      Object.assign(latest, { pool: d.pool, searchMs: d.ms, limit: d.limit });
      if (!d.limit) {
        wait(false);
        state(
          d.pool.length ? 'Reranking is off. Select a window to compare.' : 'No keyword matches.',
        );
      }
      render();
    } else if (d.type === 'progress') {
      $('bar').hidden = false;
      $('bar').max = d.limit;
      $('bar').value = d.done;
      state('Reranking ' + d.done + ' of ' + d.limit + ' documents…');
    } else if (d.type === 'ranked') {
      latest.scores = d.scores;
      latest.modelMs = d.ms;
      wait(false);
      render();
      state(
        'Search complete. Change the window to rerun. Custom queries have no relevance labels.',
      );
    } else if (d.type === 'error') {
      console.error(d.message);
      stop(
        latest.pool
          ? 'MiniLM could not load. BM25 matches remain available. Retry in a WebAssembly-enabled browser.'
          : 'Corpus unavailable. Check your connection and retry.',
        true,
      );
    }
  }
  function search() {
    if (busy) {
      stop('Stopped. Change the query or press Search to try again.');
      return;
    }
    const query = chosen();
    if (!query) {
      state('Enter an English question or choose an example.', true);
      box.focus();
      return;
    }
    history.replaceState(null, '', location.pathname + '?mode=live');
    more = false;
    latest = { query, window: depth };
    $('hits').hidden = true;
    $('empty').hidden = true;
    state('Searching abstracts…');
    wait(true);
    try {
      if (!worker) {
        worker = new Worker(new URL('./live/worker.mjs', import.meta.url), { type: 'module' });
        worker.onmessage = receive;
        worker.onerror = () =>
          stop('Could not start the search worker. Try a current browser and reload.', true);
      }
      worker.postMessage({ query, window: depth });
    } catch {
      stop('The search worker is unavailable in this browser.', true);
    }
  }
  $('export').onclick = () => {
    const a = document.createElement('a');
    const payload = {
      mode: 'browser',
      corpus: 'BEIR/SciFact',
      model: 'MiniLM L6 quint8',
      ...latest,
      ranking: latest.scores
        ? latest.pool
            .slice(0, latest.limit)
            .sort((a, b) => latest.scores[b.rank - 1] - latest.scores[a.rank - 1])
            .concat(latest.pool.slice(latest.limit))
            .map((x) => x.id)
        : latest.pool.map((x) => x.id),
    };
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    );
    a.download = 'scifact-local-comparison.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $('search').onsubmit = (e) => {
    e.preventDefault();
    search();
  };
  $('examples')
    .querySelectorAll('button')
    .forEach(
      (btn) =>
        (btn.onclick = () => {
          box.value = btn.textContent;
          search();
        }),
    );
  buttons();
}
if (live) playground();
else
  benchmark().catch((err) => {
    console.error(err);
    $('loading').textContent = 'Could not load the recorded run. Check your connection and reload.';
  });
