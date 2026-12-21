const { ko, pick, text: tr, localized, params: langParams } = window.labLocale;
window.labLocale.init();
const $ = (id) => document.getElementById(id);
const live = document.documentElement.dataset.mode === 'live';
const windows = [0, 10, 30, 50],
  input = new URLSearchParams(location.search);
const label = (n) => (n ? pick('Top ' + n, '상위 ' + n + '개') : 'BM25');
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
window.labLocale.currentView = () => share();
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
  const url = localized(share());
  try {
    await navigator.clipboard.writeText(url);
    $('toast').textContent = live
      ? pick('Link copied · Includes the query text', '검색어가 포함된 링크를 복사했습니다')
      : pick('Link copied with your settings', '현재 설정이 담긴 링크를 복사했습니다');
    clearTimeout(timer);
    timer = setTimeout(() => ($('toast').textContent = ''), 3200);
  } catch {
    modal(
      '<h2 id="dialogTitle">' +
        pick('Share this view', '이 화면 공유') +
        '</h2><input readonly id="copy" aria-label="URL">',
    );
    $('copy').value = url;
    $('copy').select();
  }
};
$('method').onclick = () =>
  modal(
    ko
      ? `<div class="eyebrow">실험 001 · 측정 방법</div>
<h2 id="dialogTitle">검색 결과를 비교하는 두 가지 방법</h2>
<h3>측정 벤치마크</h3><p>BEIR SciFact의 평가용 쿼리 300개와 논문 초록 5,183건을 사용했습니다. Elasticsearch 9.6.0이 BM25로 찾은 최대 50개 중 상위 10개, 30개 또는 50개를 별도의 CPU 클라이언트에서 MiniLM L6 cross-encoder로 rerank했습니다. 쿼리와 문서를 합쳐 256토큰으로 제한했고, 네 가지 설정 모두 같은 후보를 썼습니다.</p>
<p>nDCG@10은 관련 논문이 위에 있을수록 높아집니다. MRR@10은 상위 10개 중 첫 관련 문서 순위의 역수를 평균한 값입니다. Recall@10은 관련 문서 중 상위 10개 안에서 찾은 비율입니다. 주장을 반박하는 논문도 관련 문서로 보며, 정답 표시가 없는 문서는 0점입니다.</p>
<p>warm-up 후 설정마다 검색과 reranking을 포함한 300건을 순차 측정했습니다. p95는 285번째로 빠른 값입니다. 쿼리별 차이로 paired bootstrap을 1만 번 수행해 95% 신뢰구간을 구했습니다. 주된 비교는 후보 30개와 50개이며 나머지는 탐색적 비교입니다. 여러 쿼리가 같은 논문을 정답으로 공유할 수 있습니다.</p>
<h3>브라우저 검색</h3><p>브라우저 Web Worker에서 BM25로 단어와 숫자를 검색합니다. 양자화한 MiniLM이 ONNX Runtime Web에서 한 번에 최대 4개씩 rerank합니다. 토큰화, 양자화, 배치 처리, 하드웨어에 따라 순위와 시간이 달라질 수 있습니다. 직접 입력한 검색어에는 평가 점수가 없습니다.</p>
<p>더 작은 후보 수와 비교할 때는 이미 계산한 점수를 재사용하므로 시간을 따로 측정하지 않습니다. 검색어는 이 기기 안에서만 처리합니다. 공유 링크와 내보낸 파일에는 검색어가 포함되므로 민감한 내용은 공유하지 마세요.</p>
<a href="${link}">실험 설계, 측정 결과, 한계 ↗</a>`
      : `<div class="eyebrow">EXPERIMENT 001 · METHODS</div>
<h2 id="dialogTitle">Two ways to explore retrieval</h2>
<h3>Recorded benchmark</h3><p>The test covers all 300 labeled BEIR SciFact queries and 5,183 abstracts. Elasticsearch 9.6.0 retrieves up to 50 BM25 matches. The original MiniLM L6 cross-encoder runs in a separate CPU client and rescores the first 10, 30 or 50 documents. Each query and document share 256 tokens. All four conditions use identical candidate IDs for each query.</p>
<p>nDCG@10 rewards highly ranked relevant papers. MRR@10 measures the reciprocal rank of the first relevant hit. Recall@10 is the fraction of each query’s known relevant documents found in ten results. A paper counts as relevant whether it supports or refutes the claim. Unjudged papers receive zero credit.</p>
<p>Each setting has 300 sequential client observations after warm-up, including retrieval and scoring. The p95 is the 285th fastest. Paired 95% intervals resample query IDs 10,000 times. The primary comparison is 30 → 50. Other contrasts are exploratory. Queries can share evidence.</p>
<h3>Live Playground</h3><p>Search runs in a Web Worker. A local BM25 implementation splits Unicode words and numbers, then a quantized MiniLM model rescores batches of up to four with ONNX Runtime Web. Tokenization, quantization, batching and hardware can change the order and timing. Rankings are computed from your text. Arbitrary queries have no benchmark grades.</p>
<p>The optional smaller baseline reuses scores from the selected window. It has no separate timing measurement. The page requests static assets. Query text stays in your browser. Share copies it into a link fragment and Export includes it in a local file. Avoid sharing sensitive text.</p>
<a href="${link}">Protocol, measurements and limitations ↗</a>`,
  );

function showArticle(hit, graded, query, extra) {
  const [title, text] = hit.doc;
  modal(`<div class="eyebrow">SCIFACT · ${esc(hit.id)}</div><h2 id="dialogTitle">${esc(title)}</h2>
 <p><strong>${pick('Query', '쿼리')}</strong> · ${esc(query)}</p><p>${graded ? (hit.gold ? pick('Labeled relevant · May support or refute the claim.', '정답 표시된 관련 논문 · 주장을 뒷받침하거나 반박할 수 있습니다.') : pick('Unjudged · No published relevance label for this pair.', '정답 표시 없음 · 이 쿼리와 논문 쌍에는 공개된 관련성 평가가 없습니다.')) : pick('Custom query · No relevance judgments.', '직접 입력 · 정답 데이터가 없습니다.')}</p>
 <p>${esc(extra)}</p><h3>${pick('Abstract', '논문 초록 · 영어 원문')}</h3><p>${esc(text)}</p><a target="_blank" rel="noopener noreferrer" href="https://www.semanticscholar.org/search?q=${encodeURIComponent(title)}">${pick('Find by title on Semantic Scholar', 'Semantic Scholar에서 제목 검색')} ↗</a>`);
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
        ? pick('<span class="badge">Relevant</span>', '<span class="badge">관련</span>')
        : pick(' · Unjudged', ' · 정답 표시 없음')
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
        (more
          ? pick('Show top 5', '5개 보기')
          : pick('Show top ' + Math.min(10, left.length), Math.min(10, left.length) + '개 보기')) +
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
  let a = safeWindow(input.get('base'), 0),
    b = safeWindow(input.get('window'), 30);
  let id = Object.hasOwn(topics, input.get('id')) ? input.get('id') : '800';
  let group = ['All', 'Improved', 'Tied', 'Worse'].includes(input.get('group'))
    ? input.get('group')
    : 'All';
  let more = input.get('rows') === '10';
  $('simpleHeading').textContent = pick(
    'How many papers should the model rerank?',
    'Rerank할 논문 수',
  );
  $('rankDetailTitle').textContent = pick(
    'Compare two settings, view metrics and set a latency target',
    '두 설정 비교, 상세 지표, 목표 응답 시간 보기',
  );
  $('rankDetails').open =
    input.get('details') === 'open' ||
    (!input.has('details') && document.body.dataset.layout === 'play');
  $('rankDetails').ontoggle = () => {
    if (id) sync();
  };
  $('simpleOptions').replaceChildren(
    ...windows.map((n) => {
      const button = document.createElement('button');
      button.textContent = n ? label(n) : pick('Keywords only', '키워드 검색만');
      button.onclick = () => change(a, n);
      return button;
    }),
  );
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
    if ($('rankDetails').open) params.set('details', 'open');
    history.replaceState(null, '', '?' + langParams(params));
  }
  function budget() {
    const ms = +slider.value;
    const best = windows
      .filter((n) => scores[n].p95 <= ms)
      .sort((x, y) => scores[y].ndcg - scores[x].ndcg || scores[x].p95 - scores[y].p95)[0];
    $('limit').textContent = ms + ' ms';
    $('recommend').textContent =
      best == null
        ? pick('No setting fits', '목표를 지킨 설정 없음')
        : pick('Best in budget · ', '목표 안에서 최고 품질 · ') + label(best);
    $('recommend').style.color = best == null ? 'var(--orange)' : '';
    sync();
  }
  slider.oninput = budget;
  function overview() {
    $('base').value = a;
    $('target').value = b;
    $('scores').innerHTML =
      '<div class="score"><span>' +
      pick('Window', '후보 수') +
      '</span><span class="metric">nDCG@10</span><span>MRR@10</span><span>Recall@10</span><span>p95 (ms)</span></div>' +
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
      `<strong class="${color(diff)}">${signed(diff)}</strong><span>${pick('95% CI', '95% 신뢰구간')} [${signed(ci[0])}, ${signed(ci[1])}]</span>
    <p>${a === b ? pick('Choose two different windows to compare.', '비교하려면 서로 다른 후보 수를 고르세요.') : `${lag > 0 ? '+' : ''}${lag.toFixed(1)} ms p95 · ${ci[0] <= 0 && ci[1] >= 0 ? pick('The interval includes zero.', '신뢰구간에 0이 포함됩니다.') : diff > 0 ? pick('Higher mean quality on this set.', '평균 검색 품질이 높아졌습니다.') : pick('Lower mean quality on this set.', '평균 검색 품질이 낮아졌습니다.')}`}</p>`;
    const groups = {
      All: ids,
      Improved: ids.filter((q) => delta(q) > 0),
      Tied: ids.filter((q) => delta(q) === 0),
      Worse: ids.filter((q) => delta(q) < 0),
    };
    for (const [i, button] of Array.from($('simpleOptions').children).entries())
      button.setAttribute('aria-pressed', String(windows[i] === b));
    const countsByChange = [groups.Improved.length, groups.Tied.length, groups.Worse.length];
    $('simpleSummary').textContent =
      a === b
        ? pick(
            'Both settings are the same. Choose a different number to see the effect.',
            '비교 기준과 같은 설정입니다. 다른 후보 수를 골라 차이를 확인하세요.',
          )
        : pick(
            'Compared with ' +
              label(a) +
              ', ' +
              countsByChange[0] +
              ' of 300 queries improved and ' +
              countsByChange[2] +
              ' got worse. The other ' +
              countsByChange[1] +
              ' were unchanged.',
            label(a) +
              ' 대비 쿼리 300개 중 ' +
              countsByChange[0] +
              '개는 nDCG@10이 올랐고 ' +
              countsByChange[2] +
              '개는 떨어졌습니다. 나머지 ' +
              countsByChange[1] +
              '개는 같았습니다.',
          );
    $('simpleBars').innerHTML =
      [...new Set([a, b])]
        .map(
          (n) =>
            `<div><span>${label(n)}</span><strong>${scores[n].p95.toFixed(1)} ms</strong></div>`,
        )
        .join('') +
      `<small>${pick('p95 is the time within which 95% of these searches finished. A higher nDCG@10 means relevant papers ranked closer to the top.', 'p95는 검색의 95%가 끝나는 시간입니다. nDCG@10은 관련 논문이 상위 10개 안에서 위에 나올수록 높습니다.')}</small>`;
    if (!groups[group].length) group = 'All';
    const counts = Object.entries(groups).slice(1);
    $('counts').innerHTML =
      '<div class="stack">' +
      counts.map(([, arr]) => '<i style="flex:' + arr.length + '"></i>').join('') +
      '</div><div class="key">' +
      counts
        .map(
          ([name, arr]) =>
            '<span>' + arr.length + ' ' + (ko ? tr(name) : name.toLowerCase()) + '</span>',
        )
        .join('') +
      '</div>';
    $('filters').replaceChildren(
      ...Object.entries(groups).map(([g, qs]) => {
        const btn = document.createElement('button');
        btn.textContent = tr(g) + ' ' + qs.length;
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
    $('query').replaceChildren(
      ...list.map((q) => new Option('#' + q + ' · ' + window.claimTitle(q, topics[q].text), q)),
    );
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
    window.showClaim($('current'), id, topic.text);
    $('page').textContent = pick('Query #' + id, '쿼리 ' + id + '번');
    $('page').title = list.indexOf(id) + 1 + ' / ' + list.length;
    const found = pool.filter((x) => x.gold).length;
    $('topicStats').innerHTML =
      `<span>${pick('Query', '쿼리')} #${id}</span><span>${pick(found + ' of ' + topic.relevant.length + ' labeled papers retrieved', '관련 논문 ' + topic.relevant.length + '개 중 ' + found + '개 찾음')}</span><strong class="${color(delta(id))}">Δ ${signed(delta(id))} nDCG@10</strong><button class="textlink" id="gold">${pick('View labels', '관련 문서 보기')}</button><a href="?mode=live&lang=${window.labLocale.lang}#${new URLSearchParams({ text: topic.text, window: b || 10 })}">${pick('Try live', '직접 실행')} ↗</a>`;
    window.linkRankingExample?.(id);
    window.describeExample?.(id, (q) => {
      id = q;
      group = 'All';
      overview();
    });
    const rank = (list) => list.findIndex((doc) => doc.gold) + 1;
    $('queryReading').textContent = found
      ? pick(
          `First labeled paper in each list, #${rank(left)} → #${rank(right)}. Only the first ten places contribute to the score.`,
          `첫 관련 논문은 ${rank(left)}위 → ${rank(right)}위입니다. 점수에는 상위 10개만 반영됩니다.`,
        )
      : pick(
          'The first 50 papers contain no labeled evidence. Both scores are zero. Reranking all 50 still leaves the right paper out.',
          'BM25가 찾은 50개 안에 관련 논문이 없어 두 점수 모두 0입니다. 50개 전부를 rerank해도 후보에 없는 논문은 찾을 수 없습니다.',
        );
    $('gold').onclick = () =>
      modal(
        `<div class="eyebrow">${pick('PUBLISHED RELEVANCE LABELS', '공개된 정답 데이터')}</div><h2 id="dialogTitle">${esc(topic.text)}</h2>` +
          topic.relevant
            .map(
              (d) =>
                `<p><strong>${esc(docs[d][0])}</strong><br>ID ${d} · ${row.pool.includes(d) ? 'BM25 #' + (row.pool.indexOf(d) + 1) : pick('Missing from the candidate pool', '후보에 없음')}</p>`,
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
      foot: pick(
        'Green marks labeled evidence. A match may support or refute the claim.',
        '초록색은 정답 표시된 관련 논문입니다. 쿼리의 주장을 뒷받침하거나 반박할 수 있습니다.',
      ),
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
          pick('Original rank ', '기존 순위 ') +
            x.rank +
            ' · ' +
            info(a, left) +
            ' → ' +
            info(b, right),
        );
      },
    });
    sync();
  }
  const c = summary.contrasts['30-50'];
  $('findings').innerHTML = ko
    ? `<p><b>후보 30개 → 50개</b>쿼리 ${c.wins}개는 좋아지고 ${c.losses}개는 나빠졌습니다. 평균 변화는 ${signed(c.mean)}입니다. ${c.ci[0] <= 0 && c.ci[1] >= 0 ? '신뢰구간이 0을 포함하므로 평균적으로 효과가 있다고 단정할 수 없습니다.' : '신뢰구간에 0이 포함되지 않습니다.'}</p>
<p><b>1차 검색이 정하는 한계</b>평균 Recall@50은 ${fmt(summary.recall50)}입니다. 쿼리 ${summary.misses}개는 후보에 관련 문서가 없었습니다. 이 쿼리들도 모든 평균에 포함했습니다.</p>
<p><b>기기 한 대에서 요청 1,200건</b>${esc(meta.cpu)}에서 Elasticsearch ${esc(meta.es)}와 MiniLM L6를 실행했습니다. ${esc(meta.date)} 측정 기준이며 p95는 설정별 300건으로 계산했습니다.</p>`
    : `<p><b>The 30 → 50 test</b>${c.wins} queries improved and ${c.losses} fell. The mean change was ${signed(c.mean)}. ${c.ci[0] <= 0 && c.ci[1] >= 0 ? 'These data are consistent with no average gain.' : 'This interval excludes zero for this sample.'}</p>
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
    $('submit').textContent = flag ? pick('Stop', '중지') : pick('Search ↵', '검색 ↵');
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
        node.textContent = n || pick('Off', '끄기');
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
      pick(' candidates · BM25 ', '개 후보 · BM25 ') +
      searchMs.toFixed(1) +
      ' ms' +
      (scores
        ? ' · MiniLM ' +
          modelMs.toFixed(1) +
          pick(' ms · This device, excluding setup', ' ms · 이 기기 기준, 준비 시간 제외')
        : pick(' · Browser search', ' · 브라우저 검색'));
    if (!pool.length) {
      $('rankings').textContent = pick(
        'No matching words in this corpus. Try fewer terms or an English synonym.',
        '일치하는 단어가 없습니다. 검색어를 줄이거나 다른 영어 표현을 입력하세요.',
      );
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
    $('liveReading').textContent = !pool.length
      ? pick(
          'No keyword matches. Try fewer words or use the next step to search by meaning.',
          '일치하는 단어가 없습니다. 검색어를 줄이거나 다음 단계에서 의미가 비슷한 논문을 찾아보세요.',
        )
      : (right?.length
          ? pick(
              `The new top paper was #${right[0].rank} in keyword search. `,
              `Reranking 후 1위 논문은 키워드 검색에서 ${right[0].rank}위였습니다. `,
            )
          : '') +
        pick(
          'This view has no relevance labels. Open the abstract to check whether it answers your question.',
          '직접 검색한 결과에는 정답 표시가 없습니다. 초록을 열어 검색 의도에 맞는 논문인지 확인하세요.',
        );
    lists($('rankings'), {
      left,
      right,
      query,
      headA: active ? 'MiniLM · Top ' + active : 'BM25',
      headB: 'MiniLM · Top ' + limit,
      subA: active ? pick('Raw model score', '모델 원점수') : pick('Keyword score', '키워드 점수'),
      subB: pick('Raw model score', '모델 원점수'),
      more,
      toggle: () => {
        more = !more;
        render();
      },
      foot: right
        ? `${pick(overlap + ' of ' + k + ' documents in common', k + '개 중 공통 문서 ' + overlap + '개')} · ${active ? pick('Both columns reuse the same model scores.', '두 결과 모두 같은 모델 점수를 재사용합니다.') : pick('Compare ranks across the different scoring scales.', '점수 척도가 서로 다르므로 순위로 비교하세요.')}`
        : pick(
            'Keyword matches in the SciFact corpus.',
            'SciFact에서 키워드가 일치하는 결과입니다.',
          ),
      open: (x) => {
        const pos = right?.findIndex((y) => y.id === x.id);
        const detail = right
          ? pos >= 0
            ? ' → MiniLM #' + (pos + 1) + ' (logit ' + fmt(right[pos].logit) + ')'
            : pick(' · Outside the reranking window', ' · rerank 범위 밖')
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
    if (d.type === 'status') state(tr(d.text));
    else if (d.type === 'pool') {
      Object.assign(latest, { pool: d.pool, searchMs: d.ms, limit: d.limit });
      if (!d.limit) {
        wait(false);
        state(
          d.pool.length
            ? pick(
                'Reranking is off. Select a window to compare.',
                'Reranking이 꺼져 있습니다. 비교할 후보 수를 고르세요.',
              )
            : pick('No keyword matches.', '일치하는 키워드가 없습니다.'),
        );
      }
      render();
    } else if (d.type === 'progress') {
      $('bar').hidden = false;
      $('bar').max = d.limit;
      $('bar').value = d.done;
      state(
        pick(
          'Reranking ' + d.done + ' of ' + d.limit + ' documents…',
          '문서 ' + d.limit + '개 중 ' + d.done + '개 rerank 완료…',
        ),
      );
    } else if (d.type === 'ranked') {
      latest.scores = d.scores;
      latest.modelMs = d.ms;
      wait(false);
      render();
      state(
        pick(
          'Search complete. Change the window to rerun. Custom queries have no relevance labels.',
          '검색이 끝났습니다. 후보 수를 바꾸면 다시 실행합니다. 직접 입력한 검색어에는 정답 데이터가 없습니다.',
        ),
      );
    } else if (d.type === 'error') {
      console.error(d.message);
      stop(
        latest.pool
          ? pick(
              'MiniLM could not load. BM25 matches remain available. Retry in a WebAssembly-enabled browser.',
              'MiniLM을 불러오지 못했습니다. BM25 결과는 볼 수 있습니다. WebAssembly 지원 브라우저에서 다시 시도하세요.',
            )
          : pick(
              'Corpus unavailable. Check your connection and retry.',
              '데이터를 불러오지 못했습니다. 연결을 확인하고 다시 시도하세요.',
            ),
        true,
      );
    }
  }
  function search() {
    if (busy) {
      stop(
        pick(
          'Stopped. Change the query or press Search to try again.',
          '중지했습니다. 검색어를 바꾸거나 검색을 눌러 다시 실행하세요.',
        ),
      );
      return;
    }
    const query = chosen();
    if (!query) {
      state(
        pick(
          'Enter an English question or choose an example.',
          '영어 검색어를 입력하거나 예시를 고르세요.',
        ),
        true,
      );
      box.focus();
      return;
    }
    history.replaceState(null, '', localized('?mode=live'));
    more = false;
    latest = { query, window: depth };
    $('hits').hidden = true;
    $('empty').hidden = true;
    state(pick('Searching abstracts…', '논문 초록 검색 중…'));
    wait(true);
    try {
      if (!worker) {
        worker = new Worker(new URL('./live/worker.mjs', import.meta.url), { type: 'module' });
        worker.onmessage = receive;
        worker.onerror = () =>
          stop(
            pick(
              'Could not start the search worker. Try a current browser and reload.',
              '검색을 시작할 수 없습니다. 최신 브라우저에서 다시 시도하세요.',
            ),
            true,
          );
      }
      worker.postMessage({ query, window: depth });
    } catch {
      stop(
        pick(
          'The search worker is unavailable in this browser.',
          '이 브라우저에서는 검색을 실행할 수 없습니다.',
        ),
        true,
      );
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
    $('loading').textContent = pick(
      'Could not load the recorded run. Check your connection and reload.',
      '측정 기록을 불러오지 못했습니다. 연결을 확인하고 다시 시도하세요.',
    );
  });
