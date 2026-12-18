const { pick: t, ko, lang, init } = window.labLocale;
init();
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const experiments = {
  es: [
    'Elasticsearch',
    t('Which search puts the right paper first?', '어떤 검색이 관련 논문을 더 앞에 보여줄까요?'),
    t(
      'Compare the same 300 SciFact queries on Elasticsearch 9.6.0. The cluster ran retrieval and fusion. A local MiniLM endpoint handled reranking.',
      'Elasticsearch 9.6.0에서 SciFact 질문 300개를 검색했습니다. 검색과 순위 결합은 클러스터가, 재정렬 점수 계산은 로컬 MiniLM 모델이 맡았습니다.',
    ),
  ],
  '003': [
    t('Korean search', '한국어 검색'),
    t('Does hybrid search help in Korean?', '한국어 검색에서도 하이브리드가 유리할까요?'),
    t(
      'Thirty Korean support requests each have one matching article. Change the cutoff to see which method surfaces it. English translations are for reading only.',
      '한국어 고객 문의 30개마다 맞는 안내문을 하나씩 지정했습니다. 몇 개까지 읽느냐에 따라 각 검색 방식이 안내문을 얼마나 자주 찾는지 확인해 보세요.',
    ),
  ],
  '004': [t('RRF settings', '순위 상수')],
  '005': [
    t('Quantization', '벡터 양자화'),
    t('What changes when vectors use eight bits?', '벡터를 8비트로 압축하면 무엇이 달라질까요?'),
    t(
      'Compare the first ten neighbors against exact cosine search. Neighbor overlap and relevance answer different questions.',
      '코사인 유사도로 모든 문서를 비교해 찾은 상위 10개와 대조합니다. 같은 문서를 찾는 것과 관련 논문을 찾는 것은 별개의 기준입니다.',
    ),
  ],
  '006': [
    t('Filters', '필터'),
    t('When should the filter run?', '필터는 언제 적용해야 할까요?'),
    t(
      'Keep papers whose numeric ID is divisible by ten. Compare filtering during kNN with filtering the unfiltered top 50 afterward.',
      '논문 번호가 10의 배수인 경우만 남깁니다. kNN 검색 중에 거르는 방식과 검색이 끝난 뒤 상위 50개에서 거르는 방식을 비교합니다.',
    ),
  ],
  '007': [
    t('Embedding models', '임베딩 모델'),
    t('Does the larger model always win?', '큰 모델이 항상 원하는 안내문을 먼저 찾을까요?'),
    t(
      'Both models searched all 30 Korean articles by exact cosine similarity. Model family, dimensions and precision also differ.',
      '두 모델 모두 한국어 안내문 30개 전체에서 코사인 유사도를 계산했습니다. 모델의 크기 외에도 구조, 차원, 정밀도가 다릅니다.',
    ),
  ],
  '008': [
    t('Grounded answers', '근거와 답변'),
    t(
      'Does better retrieval lead to better routing?',
      '문서를 잘 찾으면 문의도 제대로 분류할까요?',
    ),
    t(
      'Gemma 4 received up to three retrieved articles and returned a routing code or NONE. Inspect what the model actually saw.',
      'Gemma 4에 검색 결과를 최대 3개까지 보여주고 접수 코드 또는 NONE을 답하도록 했습니다. 어떤 안내문을 보고 답했는지 살펴보세요.',
    ),
  ],
  '009': [
    t('Second search', '추가 검색'),
    t('When is a second search worth it?', '한 번 더 검색하면 몇 건을 더 해결할까요?'),
    t(
      'Start with Nori BM25. If the model returns NONE, search once more with BGE-M3 and ask again. Compare with a single hybrid request.',
      'Nori BM25로 먼저 검색합니다. 모델이 NONE이라고 답한 경우에만 BGE-M3로 한 번 더 검색하고 다시 묻습니다. 처음부터 하이브리드 검색을 사용한 경우와 비교해 보세요.',
    ),
  ],
  '010': [
    t('Routing', '조건부 재정렬'),
    t('Which queries need reranking?', '어떤 질문만 재정렬할까요?'),
    t(
      'If BM25 and dense search share no document in the top N, use the recorded reranking. Otherwise keep Hybrid. Try a different N.',
      'BM25와 벡터 검색의 상위 N개에 공통 문서가 없을 때만 재정렬 결과를 사용합니다. 그 외에는 하이브리드 순위를 유지합니다. N을 바꿔 보세요.',
    ),
  ],
};
const lab = Object.hasOwn(experiments, params.get('lab')) ? params.get('lab') : 'es';
const tickets = ['003', '007', '008', '009'].includes(lab),
  policy = lab === '010',
  filter = lab === '006';
const gen = ['008', '009'].includes(lab);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const load = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw Error(url);
  return r.json();
};
const table = (heads, lines) =>
  `<div class="scroll"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${lines.map((row) => `<tr>${row.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const bars = (items, scale) =>
  items
    .map(
      ([name, n, label]) =>
        `<div class="metric"><b>${name}</b><span class="track"><i style="width:${(n / scale) * 100}%"></i></span><strong>${label}</strong></div>`,
    )
    .join('');
const note = (msg) => `<div class="footnote">${msg}</div>`;
const fmt = (v) => v.toFixed(4);
const pct = (v) => (v * 100).toFixed(1) + '%';
const ci = (s) => `[${s.ci.map(fmt).join(', ')}]`;
const link = (path, title) => `<a href="${path}">${title}</a>`;
const name = {
  nori: 'Nori BM25',
  joined: t('Nori, no spaces', 'Nori 띄어쓰기 제거'),
  small: 'EmbeddingGemma 2',
  large: 'BGE-M3',
  rrf: 'RRF',
  linear: 'Linear',
  bm25: 'BM25',
  exact: t('Exact cosine', '정확 검색'),
  float: 'HNSW float',
  int8: 'HNSW int8',
  rerank: 'RRF + MiniLM',
  filtered: t('Filtered exact', '필터 + 정확 검색'),
  pre: t('kNN filter', 'kNN 내부 필터'),
  post: t('Post-filter', '검색 후 필터'),
  retry: t('Retry on NONE', 'NONE일 때 재검색'),
};
$('switcher').innerHTML = Object.entries(experiments)
  .map(
    ([id, [title]]) =>
      `<a ${id === lab ? 'aria-current="page"' : ''} href="${id === '004' ? '../retrieval/?lang=' + lang + '#fusion' : '?lang=' + lang + '&lab=' + id}">${id === 'es' ? '' : id + ' '}${title}</a>`,
  )
  .join('');
$('switcher').insertAdjacentHTML(
  'beforeend',
  `<a href="../hybrid/?lang=${lang}">011 · ${t('Basic vs Trial', 'Basic과 Trial 비교')}</a>`,
);
$('title').textContent = experiments[lab][1];
document.title = $('title').textContent + ' | Engineering Mythbusters';
$('lead').textContent = experiments[lab][2];
$('source').textContent =
  t('RECORDED RUN / ', '실측 기록 / ') +
  (tickets
    ? t('SYNTHETIC KOREAN SUPPORT PILOT', '가상 고객 문의로 진행한 한국어 예비 실험')
    : policy
      ? t(
          'SCIFACT 002 / PYTHON RRF / POLICY REPLAY',
          'SCIFACT 002 / Python 순위 결합 / 기록으로 조건 변경',
        )
      : t('SCIFACT / ELASTICSEARCH 9.6.0 TRIAL', 'SCIFACT / ELASTICSEARCH 9.6.0 TRIAL'));
$('share').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $('share').textContent = t('Copied', '복사 완료');
    setTimeout(() => ($('share').textContent = t('Share', '공유')), 1800);
  } catch {
    window.prompt(t('Copy link', '링크 복사'), location.href);
  }
};
let key;
function updateURL() {
  const url = new URL(location.href);
  url.search = new URLSearchParams({ lang, lab, id: key, k });
  history.replaceState(null, '', url);
}
const options = policy ? [1, 3, 5, 10] : [1, 3, 5];
let k = options.includes(+params.get('k')) ? +params.get('k') : policy ? 5 : 3;
function mount(choices, render, describe, controls = false) {
  key = choices.some(([id]) => id === params.get('id')) ? params.get('id') : choices[0][0];
  $('chart').innerHTML =
    `<div class="options" ${controls ? '' : 'hidden'}><label>${policy ? t('Check overlap in', '공통 문서를 찾을 범위') : t('Results to inspect', '확인할 문서 수')}</label>${options.map((n) => `<button data-n="${n}">Top ${n}</button>`).join('')}</div><div id="stats"></div>`;
  $('detail').innerHTML =
    `<h2><label for="case">${t('Inspect one query', '질문별 결과')}</label></h2><select id="case"></select><div id="trace" aria-live="polite"></div>`;
  $('case').replaceChildren(...choices.map(([id, q]) => new Option('#' + id + '  ' + q, id)));
  $('case').value = key;
  const draw = () => {
    $('trace').innerHTML = describe(key);
    updateURL();
  };
  function refresh() {
    for (const b of document.querySelectorAll('[data-n]'))
      b.setAttribute('aria-pressed', String(+b.dataset.n === k));
    $('stats').innerHTML = render();
    draw();
  }
  for (const b of document.querySelectorAll('[data-n]'))
    b.onclick = () => {
      k = +b.dataset.n;
      refresh();
    };
  $('case').onchange = () => {
    key = $('case').value;
    draw();
  };
  refresh();
}
async function korean() {
  const [{ rows }, english] = await Promise.all([load('service.json'), load('service-en.json')]);
  const positive = rows.filter((row) => row.id !== '-'),
    negative = rows.filter((row) => row.id === '-');
  const methods = gen
    ? lab === '009'
      ? ['nori', 'retry', 'rrf']
      : ['nori', 'rrf']
    : lab === '007'
      ? ['small', 'large']
      : ['nori', 'joined', 'large', 'rrf', 'linear'];
  const label = (m) => (m === 'rrf' ? 'Nori + BGE / RRF' : name[m]);
  const decision = (row, m) => row[m] || row.nori;
  const success = (row, m) =>
    gen
      ? decision(row, m).answer === row.id && decision(row, m).supported
      : row.lists[m].slice(0, k).includes(row.id);
  const title = (i) => (ko ? rows[i].query : english[i][0]);
  const render = () => {
    const counts = methods.map((m) => positive.filter((r) => success(r, m)).length);
    const heading = gen
      ? t('Correct codes backed by a retrieved article', '검색한 안내문을 근거로 맞힌 접수 코드')
      : t('Requests with the correct article', '맞는 안내문을 찾은 문의 수');
    const detail = gen
      ? table(
          [
            t('Policy', '방식'),
            t('Correct abstentions', '정확히 보류'),
            t('Codes outside context', '근거에 없는 코드'),
            t('Model calls', '모델 호출'),
          ],
          methods.map((m) => [
            label(m),
            negative.filter((r) => decision(r, m).answer === 'NONE').length +
              ' / ' +
              negative.length,
            rows.filter((r) => decision(r, m).answer !== 'NONE' && !decision(r, m).supported)
              .length,
            rows.length + (m === 'retry' ? rows.filter((r) => r.retry).length : 0),
          ]),
        )
      : '';
    return (
      `<h2>${heading}</h2>` +
      bars(
        methods.map((m, i) => [label(m), counts[i], counts[i] + ' / ' + positive.length]),
        positive.length,
      ) +
      detail +
      note(
        gen
          ? t(
              'Six additional questions have no matching article. A correct code must also appear in the retrieved context. Each prompt was run once. This tests code selection, not general answer quality.',
              '답이 없는 문의 6개는 따로 집계합니다. 정답 코드가 검색한 문서에도 있어야 맞힌 것으로 봅니다. 한 번씩 실행한 코드 선택 과제이므로 자유 서술형 답변의 품질까지 판단할 수는 없습니다.',
            )
          : t(
              'One labeled article per query. The no-spaces condition removes all spaces from the query only. The corpus stays unchanged.',
              '문의마다 정답 안내문은 한 개입니다. 띄어쓰기 실험은 질문에서만 공백을 모두 없앴습니다. 안내문은 그대로 사용합니다.',
            ),
      )
    );
  };
  const describe = (id) => {
    const i = +id - 1,
      row = rows[i];
    const article = (d) => {
      const j = positive.findIndex((r) => r.id === d);
      return esc(ko ? positive[j].article : english[j][1]);
    };
    const detail = methods
      .map((m) => {
        const d = gen ? decision(row, m) : null;
        const ids = d ? d.context : row.lists[m].slice(0, k);
        return `<div class="ranking"><b>${label(m)}</b><div>${d ? `<strong>${t('Output', '모델 응답')} ${esc(d.answer)}</strong> ${m === 'retry' && !row.retry ? t('(no retry)', '(재검색 생략)') : ''}<br>` : ''}${ids.map((doc) => `<details><summary>${doc === row.id ? '<em>' + doc + ' ✓</em>' : doc}</summary>${article(doc)}</details>`).join('') || t('No documents', '검색 결과 없음')}</div></div>`;
      })
      .join('');
    return (
      `<p class="sample">${esc(title(i))}${ko ? '' : '<small lang="ko">' + esc(row.query) + '</small>'}</p><p>${row.id === '-' ? t('Expected answer: NONE', '기대 응답은 NONE입니다.') : `<em>${row.id}</em> ${article(row.id)}`}</p>` +
      detail
    );
  };
  mount(
    (gen ? rows : positive).map((r, i) => [String(i + 1), title(i)]),
    render,
    describe,
    !gen,
  );
}
async function science() {
  const [raw, topics, summary] = await Promise.all([
    load(policy ? '../retrieval/run.json' : 'scifact.json'),
    load('../scifact/topics.json'),
    load('analysis.json'),
  ]);
  const methods = filter
    ? ['filtered', 'pre', 'post']
    : lab === '005'
      ? ['exact', 'float', 'int8']
      : ['bm25', 'exact', 'float', 'int8', 'rrf', 'linear', ...(raw.endpoint ? ['rerank'] : [])];
  const label = (m) => name[m] || m;
  const render = () => {
    if (policy) {
      const methods = ['hybrid', String(k), 'rerank'];
      const names = [
        t('Never', '항상 생략'),
        t('No overlap', '공통 문서 없음'),
        t('Always', '항상 실행'),
      ];
      return (
        `<h2>${t('Queries sent to the reranker', '재정렬을 실행할 질문 수')}</h2>` +
        bars(
          methods.map((m, i) => [names[i], summary.calls[m], summary.calls[m] + ' / 300']),
          300,
        ) +
        table(
          [
            t('Rule', '규칙'),
            'nDCG@10',
            'Hits@5',
            t('95% interval vs. never', '생략 대비 차이의 95% 구간'),
          ],
          methods.map((m, i) => [
            names[i],
            fmt(summary.policy[m].ndcg),
            summary.policy[m].hits5,
            ci(summary.policy[m]),
          ]),
        ) +
        note(
          t(
            'This reuses the original Experiment 002 rankings. All four exploratory intervals include zero. The call counts are simulated. No latency or cost savings were measured.',
            '실험 002의 기존 순위로 계산했습니다. 네 가지 조건 모두 점수 차이의 구간에 0이 포함됩니다. 호출 수는 모의 계산이며 응답시간이나 비용 절감액은 측정하지 않았습니다.',
          ),
        )
      );
    }
    const metrics = raw.metrics,
      vector = filter || lab === '005';
    const title = vector
      ? t('Mean overlap with the exact top ten', '정확 검색 상위 10개와 겹치는 비율')
      : t('Ranking quality across 300 queries (nDCG@10)', '질문 300개의 평균 순위 점수 (nDCG@10)');
    const graph = bars(
      methods.map((m) => {
        const v = metrics[m];
        return [label(m), vector ? v.overlap10 : v.ndcg, vector ? pct(v.overlap10) : fmt(v.ndcg)];
      }),
      1,
    );
    const tab = table(
      [
        t('Method', '검색 방식'),
        ...(filter
          ? []
          : ['Hits@5', 'nDCG@10', t('95% interval vs. BM25', 'BM25 대비 차이의 95% 구간')]),
        'p50 (ms)',
        'p95 (ms)',
      ],
      methods.map((m) => [
        label(m),
        ...(filter ? [] : [metrics[m].hits5, fmt(metrics[m].ndcg), ci(summary.native[m])]),
        metrics[m].p50.toFixed(2),
        metrics[m].p95.toFixed(2),
      ]),
    );
    const explanation = filter
      ? t(
          'We compare against the ten closest eligible documents. Fewer than ten results count against overlap. This synthetic filter tests retrieval, not authorization.',
          '조건을 충족하는 문서 중 가장 가까운 열 개가 기준입니다. 결과가 열 개에 못 미치면 일치율도 낮아집니다. 가상의 필터로 검색 동작만 측정했으며 접근 권한을 검증하지는 않았습니다.',
        )
      : lab === '005'
        ? t('Estimated vector bytes on disk', '디스크의 벡터 영역 추정 크기') +
          ' / float ' +
          (raw.vectorBytes.fp / 1e6).toFixed(2) +
          ' MB, int8 ' +
          (raw.vectorBytes.i8 / 1e6).toFixed(2) +
          ' MB. ' +
          t(
            'This includes stored vectors. We did not measure resident memory.',
            '저장된 원본 벡터도 포함합니다. 메모리 사용량은 측정하지 않았습니다.',
          )
        : t(
            'Linear gives equal weight to min–max normalized scores. RRF uses ranks with a constant of 60. Both use 50 candidates per branch. BM25 cross-check via _rank_eval',
            'Linear는 각 점수를 최솟값과 최댓값으로 정규화한 뒤 같은 비중으로 합칩니다. RRF는 상수 60을 적용합니다. 두 방식 모두 각 목록에서 50개를 사용합니다. _rank_eval로 확인한 BM25 점수',
          ) +
          ' ' +
          fmt(raw.rankEval);
    return `<h2>${title}</h2>` + graph + tab + note(explanation);
  };
  const describe = (id) => {
    const q = topics[id],
      row = raw.results[id];
    let order,
      context = '';
    if (policy) {
      const overlap = row.bm25.slice(0, k).filter((d) => row.dense.slice(0, k).includes(d));
      context = `<p>${t('Shared documents', '공통 문서')} ${overlap.length} / ${overlap.length ? t('Keep Hybrid', '기존 순위 유지') : t('Rerank', '재정렬 실행')}</p>`;
      order = {
        BM25: row.bm25,
        Dense: row.dense,
        Hybrid: row.hybrid,
        [t('Selected', '최종 선택')]: overlap.length ? row.hybrid : row.rerank,
      };
    } else order = Object.fromEntries(methods.map((m) => [label(m), row.lists[m]]));
    const gold = filter ? row.lists.filtered : q.relevant;
    return (
      `<p class="sample">${esc(window.claimTitle(id, q.text))}${ko ? '<small lang="en">' + esc(q.text) + '</small>' : ''}</p>${context}<p>${filter ? t('Green marks documents in the filtered exact top ten.', '초록색은 필터를 적용한 정확 검색 상위 10개에 포함된 문서입니다.') : t('Green marks papers labeled relevant. The benchmark includes claims that may be false.', '초록색은 관련 논문입니다. 평가용 주장에는 사실과 다른 내용도 포함됩니다.')}</p>` +
      Object.entries(order)
        .map(
          ([m, list]) =>
            `<div class="ranking"><b>${m}</b><span>${
              list
                .slice(0, 10)
                .map((d) => (gold.includes(d) ? '<em>✓ ' + esc(d) + '</em>' : esc(d)))
                .join(' / ') || '–'
            }</span></div>`,
        )
        .join('') +
      link(
        '../retrieval/?lang=' + lang + '&id=' + id + '#explorer',
        t('Open the original comparison', '기존 실험에서 이 질문 보기'),
      )
    );
  };
  mount(
    Object.entries(topics).map(([id, q]) => [id, window.claimTitle(id, q.text)]),
    render,
    describe,
    policy,
  );
}
const src = 'https://github.com/Munsik/engineering-mythbusters/tree/main/experiments/native';
$('notes').innerHTML =
  `<p>${tickets ? t('Synthetic examples, not customer data. Nori BM25, BGE-M3 and EmbeddingGemma 2 ran locally. These results cannot establish performance across Korean domains.', '가상의 상담 사례로 만든 작은 실험입니다. Nori BM25, BGE-M3, EmbeddingGemma 2를 로컬에서 실행했습니다. 한국어 검색 전반으로 일반화할 수 없습니다.') : policy ? t('Paired bootstrap with 10,000 samples. Replay uses exact dense search and Python RRF from Experiment 002.', '실험 002의 정확 벡터 검색과 Python RRF 기록을 사용했습니다. 질문별 차이를 1만 번 복원 추출했습니다.') : t('Sequential local HTTP timings on an Apple M4 Pro, one observation per query and method after warm-up. Query encoding and generation are excluded. Intervals resample paired queries 10,000 times and are exploratory.', 'Apple M4 Pro에서 준비 실행 후 방식별로 각 질문을 한 번씩 순차 측정했습니다. 로컬 HTTP 요청 시간이며 질문 임베딩과 답변 생성은 제외했습니다. 신뢰구간은 질문별 차이를 1만 번 복원 추출한 탐색적 결과입니다.')}</p><div class="resources">${link(src, t('Run locally', '로컬 실행 방법'))} ${link(tickets ? 'service.json' : policy ? '../retrieval/run.json' : 'scifact.json', t('Raw results', '원본 결과'))} ${tickets ? '' : link('analysis.json', t('Paired statistics', '통계 결과'))}</div>`;
(tickets ? korean() : science()).catch((e) => {
  console.error(e);
  $('lead').textContent = t(
    'Could not load the recorded run. Reload this page.',
    '실측 결과를 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.',
  );
});
