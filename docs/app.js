'use strict';
const { ko, pick, text: tr, localized, params: langParams } = window.labLocale;
window.labLocale.init();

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
const nameOf = (n) => (n ? pick('Top ' + n, '상위 ' + n + '개') : 'BM25');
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
    $('toast').textContent = pick(
      'Link copied with your settings',
      '설정을 포함한 링크를 복사했습니다',
    );
    clearTimeout(timer);
    timer = setTimeout(() => ($('toast').textContent = ''), 2500);
  } catch {
    dialog(
      '<h2 id="dialogtitle">' +
        pick('Share this view', '이 화면 공유') +
        '</h2><input readonly aria-label="URL" id="url">',
    );
    $('url').value = shareURL;
    $('url').select();
  }
};
function init({ meta, queries, passages }) {
  if (ko) {
    const { questions, documents } = window.airlineKorean;
    queries = queries.map((q) => ({ ...q, en: q.query, query: questions[Number(q.id) - 6] }));
    passages = passages.map((d) => ({
      ...d,
      en: d.passage,
      title: documents[d.id][0],
      passage: documents[d.id][1],
    }));
  }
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
  let w = Number(params.get('window') ?? (offline ? 30 : 10)),
    q = queries.find((x) => x.id === params.get('q')) ?? queries[6];
  if (!windows.includes(w)) w = offline ? 30 : 10;
  let base = Number(params.get('base') ?? 0);
  if (!windows.includes(base)) base = 0;
  let k = params.get('rows') === '10' ? 10 : 5,
    filter = [1, 2, 3].includes(+params.get('filter')) ? +params.get('filter') : 0;
  $('budget').value = params.get('budget') ?? 150;
  $('run').textContent =
    `Elasticsearch ${meta.es} · MiniLM L6 · ${meta.cpu} · ${pick('300 requests', '요청 300건')} · ${meta.date}`;
  $('query').replaceChildren(...queries.map((x) => new Option(x.query, x.id)));
  $('windows').innerHTML = windows
    .map(
      (n) =>
        `<button data-w="${n}" aria-label="${n ? pick('Rerank top ' + n, '상위 ' + n + '개 reranking') : pick('BM25 only', 'BM25만')}">${n || pick('Off', '끄기')}</button>`,
    )
    .join('');
  const delta = (item, a, b) => item.runs[b].ndcg - item.runs[a].ndcg;
  const changes = (a, b) =>
    [1, 0, -1].map((sign) => queries.filter((x) => Math.sign(delta(x, a, b)) === sign).length);
  function sync() {
    const p = new URLSearchParams({ q: q.id, base, window: w, budget: $('budget').value, rows: k });
    langParams(p);
    if (filter) p.set('filter', filter);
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
    $('count').textContent = w ? pick(w + ' documents', '상위 ' + w + '개') : pick('BM25 only', 'BM25만');
    $('ms').textContent = budget + ' ms';
    $('budget').style.setProperty('--fill', (budget / max) * 100 + '%');
    $('quality').textContent = fmt(current.quality);
    $('latency').innerHTML = current.p95.toFixed(1) + '<small> ms</small>';
    $('gain').textContent =
      w !== base
        ? pick(signed(diff) + ' vs ' + nameOf(base), nameOf(base) + ' 대비 ' + signed(diff))
        : pick('Same setting', '같은 설정');
    $('gain').className = tone(diff);
    $('slack').textContent =
      Math.abs(spare).toFixed(1) +
      ' ms ' +
      (spare < 0 ? pick('over', '초과') : pick('under', '여유'));
    $('slack').className = tone(spare);
    $('advice').classList.toggle('warn', spare < 0);
    $('advice').innerHTML =
      icon(spare < 0 ? 'warn' : 'check') +
      '<div>' +
      (!best
        ? pick('No measured option fits this budget.', '목표 응답 시간을 만족하는 설정이 없습니다.')
        : best.n === w
          ? pick(
              nameOf(w) + ' has the highest mean quality within budget.',
              '목표 응답 시간 안에서 평균 품질이 가장 높은 설정은 ' + nameOf(w) + '입니다.',
            )
          : `${pick('Best within budget', '목표 응답 시간 내 최고 품질')} · <button data-w="${best.n}">${pick('Use ' + nameOf(best.n), nameOf(best.n) + ' 적용')}</button>`) +
      '</div>';
    $('options').innerHTML =
      '<div class="line"><span>' +
      pick('Window', '후보 수') +
      '</span><span>nDCG@10</span><span>p95</span><span>' +
      pick('Over ' + budget + ' ms', budget + 'ms 초과') +
      '</span></div>' +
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
      s += `<g class="point" data-w="${a.n}" tabindex="0" role="button" aria-label="${pick('Select ', '선택 ')}${nameOf(a.n)}" aria-pressed="${w === a.n}"><circle cx="${x}" cy="${y}" r="${a.n === w ? 10 : 6}" fill="${a.n === w ? '#354fea' : 'white'}" stroke="#354fea" stroke-width="2.5"/><text x="${x}" y="${y - 18}" text-anchor="${x < 74 ? 'start' : x > 445 ? 'end' : 'middle'}">${nameOf(a.n)}</text></g>`;
    }
    $('plot').innerHTML =
      '<svg viewBox="0 0 500 235" aria-label="' +
      pick('Shaded area is within budget', '색칠한 영역이 목표 응답 시간 이내입니다') +
      '">' +
      s +
      '</svg>';
  }
  function showDocument(id) {
    const p = docs[id],
      grade = q.labels[id] || 0,
      rank = q.pool.indexOf(id) + 1;
    const top = q.runs[w].top.indexOf(id) + 1;
    if (ko)
      return dialog(
        `<div class="kicker">문서 ${id} · 관련성 등급 ${grade}/2</div><h2 id="dialogtitle">${p.title}</h2><p>${p.passage}</p><h3>선택한 문의</h3><p>${q.query}</p><p><strong>${['관련 없음', '참고 자료', '직접 답변'][grade]}</strong> · BM25 ${rank}위 → ${top ? top + '위' : '상위 10개 밖'}</p><p>${!w ? 'Reranking을 껐습니다.' : rank > w ? '선택한 후보 범위 밖이라 모델이 이 문서를 채점하지 않았습니다.' : 'MiniLM이 매긴 원점수(raw score)는 ' + fmt(q.runs[w].logits[rank - 1]) + '입니다. 이 값은 확률이 아닙니다.'}</p><details><summary>실험에 사용한 영어 원문</summary><p lang="en">${q.en}</p><p lang="en">${p.en}</p></details><p class="hint">가상의 항공사 문서입니다. 관련성 등급은 실험 전에 정해 두었습니다.</p>`,
      );
    dialog(`<div class="kicker">DOCUMENT ${id} / GRADE ${grade} OF 2</div><h2 id="dialogtitle">${p.title}</h2><p>${p.passage}</p>
      <h3>For this question</h3><p>${q.query}</p><p><strong>${['Unrelated', 'Supporting evidence', 'Direct answer'][grade]}</strong> · BM25 #${rank} → ${top ? '#' + top : 'outside the top 10'}</p>
      <p>${!w ? 'Reranking is off.' : rank > w ? 'Outside the selected window. The model never saw this passage.' : 'Inside the window. MiniLM assigned a raw score of ' + fmt(q.runs[w].logits[rank - 1]) + '. This score is not a probability.'}</p>
      <p class="hint">Fictional content · Relevance grades were assigned before scoring.</p>`);
  }
  function movement() {
    window.describeExample?.(q.id, (id) => select(queries.find((x) => x.id === id)));
    const pos = queries.indexOf(q);
    $('pos').textContent = pos + 1 + ' / ' + queries.length;
    $('pos').title = pick('Position in the question list', '문의 목록에서의 순서');
    $('query').value = q.id;
    $('query').title = q.query;
    $('target').textContent = w
      ? pick('Reranked · ' + w, '상위 ' + w + '개 rerank')
      : pick('Reranking off', 'Reranking 끔');
    for (const [id, n] of [
      ['score0', base],
      ['scoreW', w],
    ]) {
      $(id).textContent = fmt(q.runs[n].ndcg);
      $(id).title = pick('Query nDCG@10', '문의별 nDCG@10');
    }
    $('expand').textContent =
      k === 5 ? pick('Show top 10', '10개 보기') : pick('Show top 5', '5개 보기');
    $('expand').setAttribute('aria-expanded', String(k === 10));
    $('mobilequery').textContent = q.query;
    const ordered = (n) =>
      q.pool
        .slice(0, n)
        .map((id, i) => ({ id, score: q.runs[n].logits[i] }))
        .sort((a, b) => b.score - a.score)
        .map((x) => x.id)
        .concat(q.pool.slice(n));
    const order = ordered(base),
      selected = ordered(w);
    const left = order.slice(0, k),
      right = q.runs[w].top.slice(0, k);
    const direct = (n) => q.runs[n].top.filter((id) => q.labels[id] === 2).length;
    $('insight').innerHTML =
      '<strong>' +
      pick('Query nDCG@10', '문의별 nDCG@10') +
      '</strong> ' +
      fmt(q.runs[base].ndcg) +
      ' → ' +
      fmt(q.runs[w].ndcg) +
      ' <span>·</span> ' +
      pick('Direct answers in top 10', '상위 10개 중 직접 답변 수') +
      ' &nbsp;' +
      direct(base) +
      ' → ' +
      direct(w);
    const rank = (n) => pick('#' + n, n + '위');
    const movements = Object.keys(q.labels)
      .filter((id) => q.labels[id] === 2)
      .map(
        (id) =>
          docs[id].title +
          ' ' +
          (order.includes(id)
            ? rank(order.indexOf(id) + 1) + ' → ' + rank(selected.indexOf(id) + 1)
            : pick(
                'outside the first 50, so the model never saw it',
                'BM25가 찾은 50개에 없어 rerank 대상에서 제외',
              )),
      );
    $('rankReading').textContent =
      movements.join(' · ') +
      (movements.length ? '. ' : '') +
      pick(
        'nDCG@10 rewards relevant articles near the top. Anything below tenth place earns no points.',
        'nDCG@10은 상위 10개에서 관련 문서가 앞에 나올수록 높아집니다. 11위부터는 점수에 반영되지 않습니다.',
      );
    const takeaway = $('pilotOutcome');
    const moved = q.runs[30].top.find((d) => q.labels[d] === 2 && !q.runs[10].top.includes(d));
    takeaway.textContent =
      q.id === '12' && base === 0 && w === 10
        ? pick(
            'The cabin policy is first. Try 30 to see what happens to the article at #21.',
            '기내 반입 안내가 1위입니다. 30개를 고르면 21위였던 대형 악기 운송 안내는 어떻게 될까요?',
          )
        : q.id === '12' && base === 0 && w === 30 && moved
          ? pick(
              `The cabin policy stays first. “${docs[moved].title}” moves from #${q.pool.indexOf(moved) + 1} to #${q.runs[30].top.indexOf(moved) + 1}, raising the score.`,
              `1위는 그대로입니다. ‘${docs[moved].title}’ 안내가 ${q.pool.indexOf(moved) + 1}위에서 ${q.runs[30].top.indexOf(moved) + 1}위로 올라와 점수가 높아졌습니다.`,
            )
          : pick(
              `Direct answers in the top ten · ${direct(base)} → ${direct(w)}.`,
              `상위 10개에 포함된 직접 답변 수는 ${direct(base)}개 → ${direct(w)}개입니다.`,
            );
    const grade = (id) => ['', 'partial', 'direct'][q.labels[id] || 0];
    function card(id, i, target) {
      const p = docs[id],
        d = order.indexOf(id) - i;
      const change =
        target && d
          ? `<span class="move ${d > 0 ? 'up' : 'down'}">${d > 0 ? '↑' : '↓'}${Math.abs(d)}</span>`
          : '';
      return `<button class="doc ${grade(id)}" data-doc="${id}" title="${p.title}" aria-label="${target ? pick('Selected', '선택 결과') : nameOf(base)} ${pick('rank ', '순위 ')}${i + 1}, ${p.title}, ${pick('grade', '관련성')} ${q.labels[id] || 0}"><span class="rank">${i + 1}</span><span class="name">${p.title}</span>${change}</button>`;
    }
    let html = left.map((id, i) => card(id, i, false) + card(right[i], i, true)).join('');
    const incoming = right.filter((id) => !left.includes(id));
    html += `<div class="bus">${incoming.length ? pick('From below #' + k, k + '위 밖에서 올라옴') : pick('Same ' + k + ' documents', '같은 문서 ' + k + '개')}</div><span class="bus">${incoming.length ? pick(incoming.length + ' new in top ' + k, '새 문서 ' + incoming.length + '개') : pick('No new entries', '신규 진입 없음')}</span>`;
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
          `<button data-filter="${i}" aria-pressed="${i === filter}">${tr(t)} ${[queries.length, ...counts][i]}</button>`,
      )
      .join('');
    $('rows').innerHTML =
      queries
        .filter((x) => !filter || Math.sign(delta(x, base, w)) === 2 - filter)
        .map((x) => {
          const d = delta(x, base, w);
          return `<button class="row" data-q="${x.id}"><span>${x.query}</span><span>${fmt(x.runs[base].ndcg)}</span><span>${fmt(x.runs[w].ndcg)}</span><span class="${tone(d)}">${signed(d)}</span>${icon('right')}</button>`;
        })
        .join('') ||
      pick('<p>No questions in this group.</p>', '<p>이 조건에 맞는 문의가 없습니다.</p>');
  }
  const [wins, ties, losses] = changes(30, 50);
  if (ko) {
    $('finding').innerHTML =
      '<strong>상위 30개 → 50개</strong> · 평균 nDCG@10은 ' +
      signed(all[3].quality - all[2].quality) +
      ', p95 응답 시간은 ' +
      (all[3].p95 - all[2].p95).toFixed(1) +
      'ms 늘었습니다. 색칠한 영역은 목표 응답 시간 이내입니다.';
    $('conclusion').textContent =
      `후보를 30개에서 50개로 늘리자 문의 ${wins}개는 좋아졌고, ${ties}개는 같았고, ${losses}개는 나빠졌습니다. 평균이 올라도 개별 문의의 결과는 나빠질 수 있습니다. 1차 검색에서 놓친 문서는 reranking으로 찾을 수 없습니다.`;
  } else {
    $('finding').innerHTML =
      `<strong>Top 30 → Top 50</strong> · ${signed(all[3].quality - all[2].quality)} mean nDCG@10 for ${(all[3].p95 - all[2].p95).toFixed(1)} ms of additional p95 latency. The shaded area shows your budget.`;
    $('conclusion').textContent =
      `Going from 30 to 50 candidates improved ${wins} questions, tied ${ties} and hurt ${losses}. A higher average can hide a worse answer. A reranker also cannot promote an answer the first stage never retrieved.`;
  }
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
    w = offline ? 30 : 10;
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
      sync();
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
    dialog(
      ko
        ? `<div class="kicker">실험 001 · 항공사 예제</div><h2 id="dialogtitle">순위 변화 보는 법</h2>
<p>왼쪽에서 비교 기준과 rerank할 후보 수를 고르세요. 실선은 화면 안에서 순위가 바뀐 문서를, 점선은 목록 밖으로 밀려난 문서를 나타냅니다. 문서를 누르면 내용과 원래 순위, 관련성 등급을 볼 수 있습니다. 5개만 보이게 해도 점수는 상위 10개 기준으로 계산합니다.</p>
<h3>무엇을 바꿨나요?</h3><p>Elasticsearch ${meta.es} BM25로 가상 항공사 문서 80개 중 50개를 검색했습니다. MiniLM L6 cross-encoder가 그중 상위 10개, 30개 또는 50개를 rerank했습니다. 끄면 BM25 순서 그대로입니다. 영어로 측정한 결과를 한국어로 보여 줍니다.</p>
<h3>점수의 의미</h3><p>문의마다 직접 답변 2개(2점), 참고 자료 1개(1점), 관련 없는 문서 77개(0점)가 있습니다. 좋은 답변이 앞에 나올수록 nDCG@10이 1에 가까워집니다. 평균을 낼 때 문의 15개의 가중치는 같습니다.</p>
<h3>목표 응답 시간과 p95</h3><p>개발용 문의 5개로 warm-up한 뒤, 설정마다 문의 15개를 섞은 순서로 75회 실행했습니다. 로컬 HTTP, 토큰화, 추론, 정렬을 모두 합친 응답 시간 중 72번째로 빠른 값이 p95입니다. p95가 목표 이내여도 일부 요청은 목표를 넘을 수 있습니다.</p>
<p>${meta.cpu} · ${meta.system} · ONNX Runtime ${meta.runtime} · CPU 스레드 ${meta.threads}개 · ${meta.date} UTC</p>
<a href="https://github.com/Munsik/engineering-mythbusters/blob/main/experiments/001-reranking/PROTOCOL.md">실험 설계(PROTOCOL) 보기 ↗</a>`
        : `
    <div class="kicker">EXPERIMENT 001</div><h2 id="dialogtitle">How to read this replay</h2>
    <p>Choose a window. Change the left dropdown from BM25 to compare two rerankers with different windows. Open a document to see its text, original rank and grade. Solid curves track the displayed results. Dashed curves leave the visible list. The two small scores above the rows are nDCG@10 for this question, even when only five rows are visible.</p>
    <h3>What changed?</h3><p>Elasticsearch ${meta.es} retrieved 50 of 80 fictional airline articles with BM25. Every article shares a Flight / Flights category to keep the pool full. The local <a href="https://huggingface.co/${meta.model}/tree/${meta.revision}">MiniLM L6 cross-encoder</a> rescored the first 10, 30 or 50. Off keeps the original order. This page replays measurements, with no live inference.</p>
    <h3>How good were the results?</h3><p>Each question has two direct answers (2), one supporting article (1) and 77 unrelated ones (0). These authored labels were frozen before scoring. nDCG@10 rewards better answers near the top. A perfect list scores 1. The mean weights all 15 test questions equally.</p>
    <h3>What does the budget mean?</h3><p>Five development questions warmed up the system. Each configuration ran 75 times across 15 questions in shuffled order. p95 is the 72nd fastest total elapsed time, including local HTTP, tokenization, inference and sorting. A setting fits if p95 is within budget. Individual requests may still exceed it.</p>
    <p>${meta.cpu} · ${meta.system} · ONNX Runtime ${meta.runtime}, ${meta.threads} CPU threads · ${meta.date} UTC. Results depend on this setup.</p>
    <a href="https://github.com/Munsik/engineering-mythbusters/blob/main/experiments/001-reranking/PROTOCOL.md">Read the protocol ↗</a>`,
    );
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
    $('loading').textContent = pick(
      'Could not open the replay. Reload the page or serve the docs directory over HTTP.',
      '실험을 불러올 수 없습니다. 페이지를 새로고침하거나 HTTP 서버를 통해 열어 주세요.',
    );
    console.error(error);
  });
