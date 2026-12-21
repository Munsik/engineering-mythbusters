const { ko, pick, text: tr, localized, params: langParams } = window.labLocale;
window.labLocale.init();
import { mountFusion } from './fusion.mjs';
import { mountBudget } from './budget.mjs';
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
  'https://github.com/Munsik/engineering-mythbusters/tree/main/experiments/002-retrieval';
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

const methods = ['bm25', 'dense', 'hybrid', 'rerank'];
const names = {
  bm25: 'BM25',
  dense: pick('Dense vector', '벡터 검색'),
  hybrid: pick('Hybrid', '하이브리드'),
  rerank: pick('Hybrid + reranker', '하이브리드 + reranker'),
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
const say = (r) => (r ? '#' + r : pick('Miss', '없음'));
const style = (r) => (!r ? '' : r <= 10 ? 'rescued' : 'partial');
function quality(m) {
  const gold = topics[id].relevant;
  let sum = 0,
    ideal = 0;
  lists[m].slice(0, 10).forEach((key, i) => {
    if (gold.includes(key)) sum += 1 / Math.log2(i + 2);
  });
  for (let i = 0; i < Math.min(gold.length, 10); i++) ideal += 1 / Math.log2(i + 2);
  return sum / ideal;
}

$('method').onclick = () =>
  modal(
    ko
      ? `<div class="eyebrow">실험 002</div><h2 id="dialogTitle">무엇을 '다시 찾았다'고 보나요?</h2>
<p>실험 001에서 BM25 상위 50개에 관련 논문이 없던 쿼리는 36개였습니다. 이번에 쿼리 300개를 다시 검색했을 때 BM25 순위는 모두 같았습니다. 상위 50개 안에 관련 논문이 하나라도 들어오면 다시 찾은 것으로 셉니다. 처음에는 5개만 보이고, 목록을 펼치면 10위까지 볼 수 있습니다.</p>
<h3>네 가지 검색 방식</h3><p>Elasticsearch 9.6.0에서 BM25와 all-MiniLM-L6-v2 벡터의 cosine similarity 검색으로 각각 50개를 찾습니다. 하이브리드는 문서가 나온 검색 결과마다 1/(60+순위)를 더한 뒤 상위 50개를 남깁니다. cross-encoder는 그중 상위 30개만 rerank합니다. 31~50위는 그대로이고, 후보에 없는 문서는 찾을 수 없습니다.</p>
<h3>지표 보는 법</h3><p>nDCG@10은 관련 문서가 위에 있을수록 높아집니다. MRR@10은 상위 10개 중 첫 관련 문서 순위의 역수를 평균한 값입니다. Recall@K는 정답으로 표시된 관련 문서 중 상위 K개 안에서 찾은 비율을 쿼리별로 평균한 값입니다. Hits는 관련 문서를 하나 이상 찾은 쿼리 수입니다. 정답 표시가 없는 논문은 0점으로 계산하며, 관련 논문이 주장을 반박하는 내용일 수도 있습니다.</p>
<p>주된 비교는 하이브리드와 BM25입니다. 같은 쿼리 300개로 paired bootstrap을 1만 번 수행해 95% 신뢰구간을 구했습니다. BM25가 놓친 36개는 실패 사례만 골라 모은 집합입니다.</p>
<h3>응답 시간과 브라우저 검색</h3><p>Apple M4 Pro에서 쿼리와 방식마다 한 번씩 측정했습니다. p95는 방식별 300건을 빠른 순으로 정렬했을 때 285번째 값입니다. Linux에서 다시 계산한 결과 1,200개의 순위도 모두 같았습니다. 브라우저 검색은 브라우저용 BM25와 양자화 모델을 쓰며, 준비 시간을 뺀 단계별 시간을 표시합니다. 평가용 영어 원문과 똑같은 검색어일 때만 정답 표시가 나옵니다.</p>
<p>검색어는 이 기기 안에서만 처리됩니다. 공유 링크와 내보낸 파일에는 입력한 검색어가 포함될 수 있습니다.</p><a href="${link}">실험 재현 방법 ↗</a>`
      : `<div class="eyebrow">EXPERIMENT 002</div>
<h2 id="dialogTitle">What counts as recovery?</h2>
<p>The original 36 queries have no labeled paper in Experiment 001B’s BM25 top 50. All 300 ordered BM25 lists matched when we retested them. A recovery means at least one labeled paper appears in the top 50. The list shows five papers at first. Expand it to see all ten.</p>
<h3>Four methods</h3><p>Elasticsearch 9.6.0 retrieves 50 BM25 results and 50 exact cosine neighbors using all-MiniLM-L6-v2. Hybrid adds 1/(60 + rank) for each list containing the document and keeps 50. The cross-encoder rescores ranks 1–30 and preserves the last 20. It cannot recover documents outside this pool.</p>
<h3>Reading the evidence</h3><p>nDCG@10 rewards labeled papers near the top. MRR@10 measures the reciprocal rank of the first relevant result. Recall@K averages the fraction of known relevant papers found per query. Hits count queries with at least one match. Unjudged papers receive zero gain. Relevant papers may contradict the claim.</p>
<p>Hybrid versus BM25 is the primary comparison. Its paired 95% interval resamples 300 query IDs 10,000 times. The 36 original misses were selected for BM25 failure. They are not an independent test set.</p>
<h3>Different environments</h3><p>Benchmark ranks, model scores and elapsed times come from 1,200 full pipeline runs on an Apple M4 Pro. Each query has one observation per method. The table reports the 285th fastest of 300 observations per method as p95. An independent Linux replay matched all 1,200 top-50 lists in order. Browser search uses local BM25 and quantized models. Live timings show incremental stages and exclude setup. Only exact test queries receive labels.</p>
<p>Queries stay on this device. A shared link or exported file can contain your text.</p>
<a href="${link}">Reproduce the experiment ↗</a>`,
  );

function paper(key) {
  const [name, text] = docs[key];
  const label = id
    ? relevant(key)
      ? pick('Labeled evidence', '정답 표시된 논문')
      : pick('Unjudged', '정답 표시 없음')
    : pick('Custom query · No judgments', '직접 입력 · 정답 데이터 없음');
  const lines = methods
    .map((m) => {
      const r = rank(m, key);
      let score = '';
      if (r && live) {
        const v = source[m][r - 1].score;
        score =
          v == null
            ? pick('Unchanged tail', '순위 유지')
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
          score = 'RRF ' + fusion.toFixed(5) + (r ? '' : pick(' · cut', ' · 제외'));
        }
        if (m === 'rerank' && r)
          score =
            r > 30
              ? pick('Unchanged tail', '순위 유지')
              : 'Logit ' + rows[id].logits[rank('hybrid', key) - 1].toFixed(4);
      }
      return (
        '<tr><td>' +
        names[m] +
        '</td><td>' +
        (!lists[m] ? '—' : r ? '#' + r : pick('Outside 50', '50위 밖')) +
        '</td><td>' +
        score +
        '</td></tr>'
      );
    })
    .join('');
  modal(
    `<div class="eyebrow">SCIFACT · ${esc(key)}</div><h2 id="dialogTitle">${esc(name)}</h2><p>${label} · ${esc(phrase)}</p><table><tbody>${lines}</tbody></table><h3>${pick('Abstract', '논문 초록 · 영어 원문')}</h3><p>${esc(text)}</p><a href="https://www.semanticscholar.org/search?q=${encodeURIComponent(name)}" target="_blank" rel="noopener noreferrer">${pick('Find by title', '제목으로 검색')} ↗</a>`,
  );
}
function labels() {
  modal(
    `<div class="eyebrow">BEIR · ${pick('QUERY', '쿼리')} #${id}</div><h2 id="dialogTitle">${pick('Labeled papers', '정답 표시된 논문')}</h2><p>${esc(phrase)}</p>` +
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
  $('queryHeading').textContent = live
    ? phrase
    : pick('Rank of the first relevant paper', '첫 관련 논문의 순위');
  const target = live ? './?id=' + id + '#explorer' : '?mode=live#id=' + id;
  $('topicStats').innerHTML = id
    ? `<b>${pick('Query', '쿼리')} #${id}</b><span>${misses.includes(id) ? pick('Outside the BM25 top 50', 'BM25 상위 50개에 없음') : pick('In the BM25 top 50', 'BM25 상위 50개에 있음')} · ${pick(topics[id].relevant.length + ' labeled', '관련 논문 ' + topics[id].relevant.length + '개')}</span><button id="labels" class="textlink">${pick('View evidence', '정답 논문 보기')}</button>
 <a class="textlink" href="${localized(target)}">${live ? pick('Compare benchmark', '측정 결과와 비교') : pick('Run live', '브라우저에서 직접 검색')} ↗</a>`
    : pick(
        'Custom query · No judgments. Open a paper to inspect its ranks and abstract.',
        '직접 입력한 검색어에는 정답 데이터가 없습니다. 논문을 누르면 순위와 초록을 볼 수 있습니다.',
      );
  if (id) $('labels').onclick = labels;
  if ($('rankStrip') && id) {
    $('rankStrip').innerHTML = methods
      .map((m) => {
        const n = first(m);
        return `<div class="${!n ? 'missRank' : n <= 10 ? 'highRank' : ''}"><span>${names[m]}</span><strong>${n ? pick('#' + n, n + '위') : pick('Outside top 50', '50위 밖')}</strong></div>`;
      })
      .join('');
    const dense = first('dense'),
      hybrid = first('hybrid'),
      reranked = first('rerank');
    $('rankWhy').textContent =
      !first('bm25') && dense && hybrid && dense < hybrid && reranked && reranked < hybrid
        ? pick(
            `Vector search found evidence that BM25 missed. After fusion the first relevant paper ranked #${hybrid}. Reranking brought the first relevant result up to #${reranked}.`,
            `키워드 검색이 놓친 논문을 벡터 검색이 찾았습니다. 두 결과를 합치자 첫 관련 논문이 ${hybrid}위로 밀렸고, reranking 후 ${reranked}위로 올라왔습니다.`,
          )
        : !hybrid
          ? pick(
              'The hybrid list contains no labeled evidence. Reranking cannot bring in a missing paper.',
              '하이브리드 검색 결과 50개 안에 관련 논문이 없습니다. Rerank해도 후보에 없는 논문은 찾을 수 없습니다.',
            )
          : hybrid > 30
            ? pick(
                'The first relevant result falls outside the 30 papers the model reads.',
                '첫 관련 논문이 30위 밖에 있어 rerank 대상에서 빠졌습니다.',
              )
            : pick(
                `The first relevant paper ranked #${hybrid} before reranking and #${reranked} after it. Only the first 30 candidates were rescored.`,
                `상위 30개를 rerank했습니다. 첫 관련 논문의 순위는 reranking 전 ${hybrid}위, reranking 후 ${reranked}위입니다.`,
              );
  }
  const rank = (m) => (first(m) ? pick('#' + first(m), first(m) + '위') : pick('absent', '없음'));
  const reading = $('rankReading');
  if (id) {
    const positions = methods
      .filter((m) => lists[m])
      .map((m) => names[m] + ' ' + rank(m))
      .join(' · ');
    reading.textContent =
      pick('First labeled paper in each list', '검색 결과별 첫 관련 논문') +
      ' · ' +
      positions +
      '. ' +
      (!first('hybrid')
        ? pick(
            'The hybrid list has no labeled evidence for a reranker to promote.',
            '하이브리드 후보에 관련 논문이 없어 reranking으로 끌어올릴 수 없습니다.',
          )
        : first('hybrid') > 30
          ? pick(
              'The first relevant paper falls outside the 30 papers the model reads.',
              '첫 관련 논문이 reranker가 보는 상위 30개 밖에 있습니다.',
            )
          : pick(
              'Reranking changes the order of the first 30 hybrid results.',
              'Reranker는 하이브리드 상위 30개의 순서만 바꿉니다.',
            ));
  } else {
    const pos = lists.rerank?.length ? lists.hybrid.indexOf(lists.rerank[0]) + 1 : 0;
    reading.textContent = pos
      ? pick(
          `The top result was #${pos} in hybrid search. Read its abstract to decide whether it answers your query.`,
          `Reranking 후 1위 논문은 하이브리드 검색에서 ${pos}위였습니다. 초록을 읽고 검색어에 맞는 논문인지 판단해 보세요.`,
        )
      : pick(
          'Compare the first result in each column, then try reranking the top 30 hybrid results.',
          '검색 결과별 1위 논문을 비교한 뒤 하이브리드 상위 30개를 rerank해 보세요.',
        );
  }
  if (live && ko && window.claimsKo[id])
    $('queryHeading').textContent = window.claimsKo[id] + ' · ' + phrase;
  $('grid').innerHTML = methods
    .map((m) => {
      const ar = lists[m],
        r = first(m);
      const desc = id
        ? pick(
            'First hit ' + (r ? '#' + r : '· none'),
            r ? '첫 관련 문서 ' + r + '위' : '관련 문서 없음',
          )
        : pick('Top ' + (ar?.length || 0), '상위 ' + (ar?.length || 0) + '개');
      const detail = live
        ? (m === 'bm25'
            ? pick('Lexical', '키워드')
            : m === 'dense'
              ? pick('Vector', '벡터')
              : m === 'hybrid'
                ? pick('Fusion only', '순위 결합만')
                : pick('Rescore only', 'Rerank만')) +
          ' · ' +
          (times[m]?.toFixed(1) ?? '—') +
          ' ms'
        : 'nDCG@10 · ' + quality(m).toFixed(3);
      const past = live
        ? recorded[id]
          ? pick('Recorded ', '측정 ') + say(recorded[id][m])
          : ''
        : pick('End to end · ', '전체 시간 · ') + rows[id].ms[m].toFixed(2) + ' ms';
      const head = `<div class="rank ${style(r)}"><h3>${names[m]}</h3><b>${ar ? desc : m === 'rerank' && lists.hybrid ? pick('Optional', '선택 사항') : pick('Waiting…', '대기 중…')}</b><p>${ar ? detail : ''}</p><p>${past}</p></div>`;
      if (!ar) return '<div class="col">' + head + '</div>';
      return (
        '<div class="col">' +
        head +
        ar
          .slice(0, more ? 10 : 5)
          .map((key, i) => {
            const ok = relevant(key);
            return `<button class="paper ${ok ? 'relevant' : ''}" data-id="${key}" title="${esc(docs[key][0])}"><strong>${i + 1}</strong><span><em>${esc(docs[key][0])}</em><small>${ok ? pick('✓ Labeled · ', '✓ 정답 · ') : ''}ID ${key}</small></span></button>`;
          })
          .join('') +
        (ar.length === 0
          ? pick('<p>No keyword matches.</p>', '<p>일치하는 키워드가 없습니다.</p>')
          : '') +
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
  $('more').textContent = more ? pick('Show top 5', '5개 보기') : pick('Show top 10', '10개 보기');
}
$('more').onclick = () => {
  more = !more;
  render();
};

async function benchmark() {
  const view = document.body.dataset.lesson;
  const budget = view === 'budget',
    tuning = view === '004';
  for (const el of document.querySelectorAll('[data-recovery]')) el.hidden = budget || tuning;
  if (tuning) {
    // 004 only uses ranks and labels. Do not load the abstract corpus or the other labs.
    const rows = (await read('run.json')).results;
    const sync = mountFusion(rows, topics, names, choose);
    function choose(q) {
      const u = new URL(location.href);
      u.search = new URLSearchParams({ view: 'fusion', id: q });
      sync(u.searchParams, q);
      window.linkRankingExample(q);
      history.replaceState(null, '', '?' + langParams(u.searchParams));
    }
    choose(Object.hasOwn(topics, input.get('id')) ? input.get('id') : '800');
    $('fusion').hidden = false;
    $('measured').hidden = false;
    $('limitations').hidden = true;
    return;
  }
  $('scenario').hidden = !budget;

  [rows, docs] = await Promise.all([
    read('run.json').then((run) => run.results),
    read('../scifact/corpus.json'),
  ]);
  const all = Object.keys(topics),
    stats = metrics.metrics;
  const active = Object.hasOwn(topics, input.get('id')) ? input.get('id') : '800';
  if (!budget)
    $('topicStats').insertAdjacentHTML(
      'beforebegin',
      `<div id="rankStrip"></div><p id="rankWhy" class="reading" role="status"></p>`,
    );
  const groups = {
    '36 misses': misses,
    Recovered: misses.filter((q) => recorded[q].hybrid),
    'Still missing': misses.filter((q) => !recorded[q].hybrid),
    'New losses': all.filter(
      (q) => !misses.includes(q) && !rows[q].hybrid.some((d) => topics[q].relevant.includes(d)),
    ),
    'All 300': all,
  };
  let group =
    Object.hasOwn(groups, input.get('group')) && groups[input.get('group')].includes(active)
      ? input.get('group')
      : misses.includes(active)
        ? '36 misses'
        : 'All 300';
  more = input.get('rows') === '10';
  const gains = stats.hybrid.rescued50,
    losses = groups['New losses'].length;
  $('recoveryReading').textContent = pick(
    `Hybrid search found a relevant paper for ${gains} of the ${misses.length} missed queries but lost ${losses} that BM25 had answered. That’s a net gain of ${gains - losses} across ${all.length} queries.`,
    `하이브리드 검색은 BM25가 놓친 쿼리 ${misses.length}개 중 ${gains}개에서 관련 논문을 찾았습니다. 반대로 BM25가 찾은 쿼리 ${losses}개를 놓쳐, 전체 ${all.length}개 기준으로는 ${gains - losses}개가 늘었습니다.`,
  );
  const heading = methods.map((m) => `<span>${names[m]}</span>`).join('');
  const totals = [10, 50]
    .map(
      (n) =>
        `<div class="matrixRow totals"><b>${pick('Top ' + n, n + '위 이내')}</b>${methods.map((m) => `<span>${stats[m]['rescued' + n]} / ${misses.length}</span>`).join('')}</div>`,
    )
    .join('');
  $('matrix').innerHTML =
    `<div class="matrixRow titles"><span>${pick('Cutoff', '기준')}</span>${heading}</div>${totals}
    <p class="hint">${pick('Select a row to inspect the query. Each number is the rank of the first relevant paper. A dash means none appeared in the top 50.', '행을 눌러 쿼리를 확인해 보세요. 숫자는 첫 관련 논문의 순위이고, 상위 50개 안에 관련 논문이 없으면 대시(–)로 표시합니다.')}</p>
    <div class="matrixRows">
    <div class="matrixRow titles"><span>${pick('Query', '쿼리')}</span>${heading}</div>
    ${misses
      .map((q) => {
        const ranks = methods.map((m) => recorded[q][m]);
        const description = methods.map((m, i) => names[m] + ' ' + say(ranks[i])).join(', ');
        return `<button class="matrixRow queryRow" data-q="${q}" aria-label="${pick('Query ', '쿼리 ') + q + ', ' + description}"><b>#${q}</b>${ranks.map((r) => `<span class="cell ${r ? (r <= 10 ? 'hit10' : 'hit50') : ''}">${r || '–'}</span>`).join('')}</button>`;
      })
      .join('')}</div>`;
  $('table').innerHTML = methods
    .map((m) => {
      const s = stats[m];
      const best = s.ndcg === Math.max(...methods.map((k) => stats[k].ndcg));
      return `<tr><td>${names[m]}</td><td class="${best ? 'topscore' : ''}"><span class="bar"><i style="width:${100 * s.ndcg}%"></i></span>${s.ndcg.toFixed(4)}</td><td>${s.mrr.toFixed(4)}</td><td>${s.r10.toFixed(4)}</td><td>${s.r50.toFixed(4)}</td><td>${s.hits50}</td><td class="good">+${s.rescued50}</td><td class="bad">${s.lost50 ? '−' + s.lost50 : '0'}</td><td>${s.p95.toFixed(1)}</td></tr>`;
    })
    .join('');
  const c = metrics.contrasts['bm25-hybrid'];
  $('finding').innerHTML = ko
    ? `<b>하이브리드와 BM25 비교</b> · 평균 nDCG@10 ${signed(c.mean)} · 95% 신뢰구간 [${signed(c.ci[0])}, ${signed(c.ci[1])}] · 상위 50개 안에 관련 논문이 있는 쿼리가 ${stats.hybrid.hits50 - stats.bm25.hits50}개 늘었습니다.`
    : `<b>Hybrid vs. BM25</b> · ${signed(c.mean)} mean nDCG@10 · 95% paired interval [${signed(c.ci[0])}, ${signed(c.ci[1])}] · ${stats.hybrid.hits50 - stats.bm25.hits50} more queries with evidence in the top 50.`;
  const cells = [...$('matrix').querySelectorAll('.queryRow')];
  // Use a single tab stop for the list of questions.
  const focusCell = (cell) => cells.forEach((b) => (b.tabIndex = b === cell ? 0 : -1));
  focusCell(cells.find((b) => b.dataset.q === active) || cells[0]);
  $('matrix').onkeydown = (e) => {
    const i = cells.indexOf(e.target);
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -1,
      ArrowDown: 1,
      Home: -i,
      End: cells.length - 1 - i,
    }[e.key];
    if (i < 0 || !step) return;
    e.preventDefault();
    const next = cells[i + step];
    if (next) {
      focusCell(next);
      next.focus();
    }
  };
  const syncBudget =
    budget &&
    mountBudget(rows, topics, names, (method, late) => {
      const list = [...late].sort((a, b) => rows[b].ms[method] - rows[a].ms[method]);
      modal(
        '<h2 id="dialogTitle">' +
          names[method] +
          ' · ' +
          pick('Over budget', '목표 초과') +
          ' (' +
          list.length +
          ')</h2>' +
          list
            .map(
              (q) =>
                '<button class="labeldoc" data-open="' +
                q +
                '"><strong>#' +
                q +
                ' · ' +
                rows[q].ms[method].toFixed(2) +
                ' ms</strong><br>' +
                esc(window.claimTitle(q, title(q))) +
                '</button>',
            )
            .join(''),
      );
      $('body')
        .querySelectorAll('[data-open]')
        .forEach(
          (b) =>
            (b.onclick = () => {
              $('modal').close();
              group = 'All 300';
              $('explorer').hidden = false;
              choose(b.dataset.open);
              $('explorer').scrollIntoView({ block: 'start' });
            }),
        );
    });
  function show(q) {
    const list = groups[group];
    id = q;
    window.linkRankingExample?.(q);
    window.describeExample?.(q, (key) => {
      group = '36 misses';
      choose(key);
    });
    phrase = title(q);
    lists = rows[q];
    $('page').textContent = pick('Query #' + q, '쿼리 ' + q + '번');
    $('page').title = list.indexOf(q) + 1 + ' / ' + list.length;
    $('query').value = q;
    window.showClaim($('current'), q, phrase);
    cells.forEach((cell) => cell.setAttribute('aria-pressed', String(cell.dataset.q === q)));
    focusCell(cells.find((cell) => cell.dataset.q === q) || cells[0]);
    $('readout').innerHTML =
      `<b>#${q}</b><span>${esc(window.claimTitle(q, phrase))}</span><a class="textlink" href="#explorer">${pick('Inspect ranks', '순위 보기')} ↓</a>`;
    render();
    const url = new URL(location.href);
    url.search = new URLSearchParams({ id: q, group, rows: more ? 10 : 5 });
    if (budget) {
      url.searchParams.set('view', 'scenario');
      syncBudget(url.searchParams);
      if ($('measured').dataset.ready) url.hash = 'explorer';
    }
    langParams(url.searchParams);
    history.replaceState(null, '', url);
  }
  function choose(q) {
    $('query').replaceChildren(
      ...groups[group].map((k) => new Option('#' + k + ' · ' + window.claimTitle(k, title(k)), k)),
    );
    $('filters').replaceChildren(
      ...Object.keys(groups).map((g) => {
        const btn = document.createElement('button');
        btn.textContent = tr(g);
        btn.title = pick(
          'Hybrid at 50 · ' + groups[g].length + ' queries',
          '하이브리드 상위 50개 · 쿼리 ' + groups[g].length + '개',
        );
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
        focusCell(cell);
        group = '36 misses';
        choose(cell.dataset.q);
        $('query').focus({ preventScroll: true });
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
  $('measured').dataset.ready = 'true';
  const interval = metrics.contrasts['hybrid-rerank'];
  $('finding').innerHTML +=
    '<br>' +
    pick(
      'Adding the reranker changed mean nDCG@10 by ',
      'Reranker를 추가했을 때 nDCG@10 평균 변화는 ',
    ) +
    signed(interval.mean) +
    pick(' (95% interval ', ' (95% 신뢰구간 ') +
    interval.ci.map(signed).join(', ') +
    pick(
      '). The interval includes zero. We cannot conclude that reranking helped.',
      ')입니다. 신뢰구간이 0을 포함하므로 좋아졌다고 단정할 수 없습니다.',
    );
  if (budget) {
    $('explorer').hidden = location.hash !== '#explorer';
    $('limitations').hidden = true;
  }
  if (location.hash === '#explorer') $('explorer').scrollIntoView({ block: 'start' });
  $('limitations').innerHTML = ko
    ? '다시 찾았는지 여부는 하이브리드 상위 50개 기준입니다. 시간은 Apple M4 Pro에서 방식마다 한 번씩 실행한 전체 처리 시간입니다. 전체 품질은 쿼리 300개 전체로 비교하세요. <a href="summary.json" download>쿼리별 지표 ↓</a> · <a href="rankings.json" download>Linux 재검증 기록 ↓</a>'
    : 'Recovery filters use Hybrid at 50. Each time above is a single end-to-end measurement on an Apple M4 Pro. The 36 misses were selected for BM25 failure. Use all 300 queries to compare overall quality. <a href="summary.json" download>Per-query metrics ↓</a> · <a href="rankings.json" download>Independent Linux replay ↓</a>';
}

function playground() {
  const hash = new URLSearchParams(location.hash.slice(1)),
    field = $('phrase');
  let worker,
    busy = false;
  const sample = $('samples');
  sample.append(
    ...misses.map((q) => new Option('#' + q + ' · ' + window.claimTitle(q, title(q)), q)),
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
  field.oninput = () => {
    syncSample();
    $('rerankNow').hidden =
      !worker || !lists.hybrid || !!lists.rerank || field.value.trim() !== phrase;
  };
  share = () =>
    location.origin +
    location.pathname +
    '?mode=live#' +
    new URLSearchParams({ text: field.value.trim() });
  let started,
    elapsed = {};
  function lock(value) {
    $('rerankNow').disabled = value;
    $('export').disabled = value;
    busy = value;
    field.readOnly = value;
    sample.disabled = value;
    $('example').disabled = value;
    $('go').textContent = value ? pick('Stop', '중지') : pick('Compare ↵', '비교 ↵');
    $('search').noValidate = value;
    if (!value) $('bar').hidden = true;
  }
  function fail(message) {
    $('rerankNow').hidden = true;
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
        pick(
          'Could not complete all stages. Check the connection and retry in a browser with WebAssembly.',
          '검색을 완료하지 못했습니다. 네트워크를 확인하고 WebAssembly 지원 브라우저에서 다시 시도하세요.',
        ),
      );
      return;
    }
    if (d.type === 'status') {
      $('progress').textContent = tr(d.text);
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
      const done = !!lists.rerank;
      $('rerankNow').hidden = done;
      elapsed[done ? 'rerank' : 'search'] = Math.round(performance.now() - started);
      $('progress').textContent =
        (done
          ? pick('Four rankings ready.', '네 가지 검색 결과를 비교할 수 있습니다.')
          : pick(
              'Three rankings ready. Rerank the top 30 when you need them.',
              '세 가지 검색 결과가 나왔습니다. 필요하면 상위 30개를 rerank해 보세요.',
            )) +
        pick(
          ' Including setup and downloads, search took ',
          ' 파일을 불러온 시간을 포함해 검색에 ',
        ) +
        elapsed.search +
        ' ms' +
        (done ? pick(' and reranking took ', ', reranking에 ') + elapsed.rerank + ' ms' : '') +
        pick('.', '가 걸렸습니다.');
    }
    render();
  }
  function start(rescore = false) {
    if (busy) {
      fail(pick('Search stopped.', '검색을 중지했습니다.'));
      return;
    }
    const s = rescore ? phrase : field.value.trim();
    if (!/[\p{L}\p{N}]/u.test(s)) {
      $('progress').textContent = pick(
        'Enter a question with words or numbers.',
        '단어나 숫자가 들어간 검색어를 입력하세요.',
      );
      return;
    }
    started = performance.now();
    lock(true);
    if (rescore) {
      $('progress').textContent = pick(
        'Reranking the last search…',
        '방금 검색한 결과를 rerank합니다.',
      );
      worker.postMessage({ query: phrase, gold: id ? topics[id].relevant : [], rerank: true });
      return;
    }
    elapsed = {};
    $('rerankNow').hidden = true;
    phrase = s;
    source = null;
    lists = {};
    docs = {};
    more = false;
    id = Object.keys(topics).find((q) => title(q) === s) || null;
    history.replaceState(null, '', localized('?mode=live'));
    $('steps').hidden = true;
    $('explorer').hidden = true;
    $('export').hidden = true;
    $('progress').textContent = pick('Starting local retrieval…', '브라우저 검색을 시작하는 중…');
    try {
      if (!worker) {
        worker = new Worker(new URL('./worker.mjs', import.meta.url), {
          type: 'module',
        });
        worker.onmessage = receive;
        worker.onerror = () =>
          fail(
            pick(
              'Worker unavailable. Reload this page in a modern browser.',
              '검색을 시작할 수 없습니다. 최신 브라우저에서 다시 열어 주세요.',
            ),
          );
      }
      worker.postMessage({
        query: phrase,
        gold: id ? topics[id].relevant : [],
      });
    } catch {
      fail(
        pick(
          'Could not initialize the search. Check your connection and retry.',
          '연결을 확인하고 다시 검색해 주세요.',
        ),
      );
    }
  }
  $('go').disabled = field.disabled = false;
  lock(false);
  $('rerankNow').onclick = () => start(true);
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
      elapsedMs: elapsed,
      rankings: source,
      reranked: !!lists.rerank,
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
  $('limitations').innerHTML = ko
    ? '브라우저용 BM25와 양자화 모델의 결과는 Elasticsearch 측정 결과와 다를 수 있습니다. 평가용 쿼리와 똑같이 입력해야 정답 표시가 나옵니다. Reranking은 선택 사항이며 하이브리드 결과 50개 중 상위 30개에만 적용됩니다. <a href="?lang=ko">벤치마크 보기 ↗</a>'
    : 'Browser BM25 and quantized MiniLM can differ from Elasticsearch. Only exact test texts have labels. The optional cross-encoder reorders the first 30 of 50 fused results. <a href="?lang=en">See benchmark ↗</a>';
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
        return [q, Object.fromEntries(methods.map((m, i) => [m, Number(cells[i]) || null]))];
      }),
  );
  misses = Object.keys(recorded);
  if (misses.length !== 36) throw Error('Expected 36 original misses');
  [topics, metrics] = await Promise.all([read('../scifact/topics.json'), read('metrics.json')]);
  if (live) playground();
  else await benchmark();
  $('loading').hidden = true;
}
main().catch((error) => {
  console.error(error);
  $('loading').textContent = pick(
    'Could not load the experiment. Please reload.',
    '실험을 불러올 수 없습니다. 페이지를 새로고침해 주세요.',
  );
});
