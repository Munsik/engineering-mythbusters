const { pick: t, ko, lang, init } = window.labLocale;
init();
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const experiments = {
  es: t('Which search puts the right paper first?', '어떤 검색 방식이 관련 논문을 더 위에 보여 줄까요?'),
  '003': t('Does hybrid search help in Korean?', '한국어 검색에서도 하이브리드가 유리할까요?'),
  '004': t('RRF settings', 'RRF 설정'),
  '005': t(
    'What changes when vectors use eight bits?',
    '벡터를 int8로 양자화하면 무엇이 달라질까요?',
  ),
  '006': t('When should the filter run?', '필터는 언제 적용해야 할까요?'),
  '007': t('Does the larger model always win?', '큰 모델이 항상 정답 문서를 더 위에 올릴까요?'),
  '008': t(
    'Does better retrieval lead to better routing?',
    '문서를 잘 찾으면 문의 유형도 제대로 분류할까요?',
  ),
  '009': t('When is a second search worth it?', '한 번 더 검색하면 몇 건을 더 해결할 수 있을까요?'),
  '010': t('Which queries need reranking?', '어떤 쿼리만 rerank하면 될까요?'),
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
  joined: t('Nori, no spaces', 'Nori, 공백 제거'),
  small: 'EmbeddingGemma 2',
  large: 'BGE-M3',
  rrf: 'RRF',
  linear: 'Linear',
  bm25: 'BM25',
  exact: t('Exact cosine', 'Exact kNN'),
  float: 'HNSW float',
  int8: 'HNSW int8',
  rerank: 'RRF + MiniLM',
  filtered: t('Filtered exact', '필터 + exact kNN'),
  pre: t('kNN filter', 'kNN 내부 필터'),
  post: t('Post-filter', '검색 후 필터'),
  retry: t('Retry on NONE', 'NONE일 때 재검색'),
};
$('title').textContent = experiments[lab];
document.title = $('title').textContent + ' | Engineering Mythbusters';
const reading = (text) => `<p class="reading">${esc(text)}</p>`;
$('share').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $('share').textContent = t('Copied', '복사했습니다');
    setTimeout(() => ($('share').textContent = t('Share', '공유')), 1800);
  } catch {
    window.prompt(t('Copy link', '링크 복사'), location.href);
  }
};
let key;
function updateURL() {
  const url = new URL(location.href);
  url.search = window.labLocale.params(new URLSearchParams({ lab, id: key, k }));
  history.replaceState(null, '', url);
  window.linkRankingExample?.(key);
}
const options = policy ? [1, 3, 5, 10] : [1, 3, 5];
let k = options.includes(+params.get('k')) ? +params.get('k') : 3;
function mount(choices, render, describe, controls = false) {
  const example = tickets ? '4' : { es: '1191', '005': '198', '006': '1', '010': '800' }[lab];
  const chosen = [params.get('id'), example].find((q) => choices.some(([id]) => id === q));
  key = chosen || choices[0][0];
  $('chart').innerHTML =
    `<div class="options" ${controls ? '' : 'hidden'}><label>${policy ? t('Check overlap in', '겹침을 확인할 범위') : t('Results to inspect', '확인할 문서 수')}</label>${options.map((n) => `<button data-n="${n}">Top ${n}</button>`).join('')}</div><div id="stats"></div>`;
  $('detail').innerHTML =
    `<h2><label for="case">${tickets ? t('Choose a ticket', '문의 선택') : t('Choose a query', '쿼리 선택')}</label></h2><select id="case"></select><div id="trace" aria-live="polite"></div>`;
  $('case').replaceChildren(...choices.map(([id, q]) => new Option('#' + id + '  ' + q, id)));
  $('case').value = key;
  $('chart').before($('detail'));
  if (controls) $('case').after($('chart').querySelector('.options'));
  const short = document.createElement('div');
  short.className = 'examplePicks';
  $('case').before(short);
  for (const id of gen ? ['4', '16', '31'] : []) {
    if (!choices.some(([v]) => id === v)) continue;
    const b = document.createElement('button');
    b.textContent = {
      4: t('4 · Quantity', '4번 · 주문 수량'),
      16: t('16 · Wrong code', '16번 · 잘못된 코드'),
      31: t('31 · No article', '31번 · 해당 문서 없음'),
    }[id];
    b.dataset.example = id;
    b.onclick = () => {
      $('case').value = id;
      $('case').onchange();
    };
    short.append(b);
  }
  window.foldStudy(
    '#chart',
    tickets
      ? t(
          gen ? 'Results for all 36 tickets' : 'Results for all 30 tickets',
          gen ? '문의 36건 전체 결과' : '문의 30건 전체 결과',
        )
      : t('Results for all 300 queries', '쿼리 300개 전체 결과'),
  );
  const draw = () => {
    $('trace').innerHTML = describe(key);
    for (const b of short.children)
      b.setAttribute('aria-pressed', String(key === b.dataset.example));
    short.hidden = !gen;
    window.describeExample?.(key, (id) => {
      $('case').value = id;
      $('case').onchange();
    });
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
      ? t(
          'Tickets routed correctly using the retrieved articles',
          '검색한 도움말 문서로 올바르게 분류한 문의',
        )
      : t('Requests with the correct article', '정답 도움말 문서를 찾은 문의 수');
    const detail = gen
      ? table(
          [
            t('Policy', '방식'),
            t('Correctly left unanswered', '올바르게 보류한 문의'),
            t('Codes missing from the articles', '받은 문서에 없는 코드'),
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
      (lab === '009'
        ? reading(
            t(
              `Retrying added ${rows.filter((r) => r.retry).length} calls. Correct codes rose from ${counts[0]} to ${counts[1]}. A single hybrid search per ticket produced ${counts[2]} correct codes.`,
              `재검색으로 모델을 ${rows.filter((r) => r.retry).length}번 더 호출하자 올바르게 분류한 문의가 ${counts[0]}건에서 ${counts[1]}건으로 늘었습니다. 처음부터 하이브리드로 한 번만 검색했을 때는 ${counts[2]}건을 맞혔습니다.`,
            ),
          )
        : '') +
      note(
        gen
          ? t(
              'We counted a ticket as correct only if the model chose the right code from the articles it received. Six tickets had no matching article. We scored those separately. Each prompt ran once.',
              '모델이 받은 도움말 문서에서 문의에 맞는 코드를 골랐을 때만 정답으로 셌습니다. 해당하는 문서가 없는 문의 6건은 따로 집계했습니다. 각 조합은 한 번씩 실행했습니다.',
            )
          : lab === '007'
            ? t(
                'Both models use exact cosine search. They differ in architecture, vector dimensions and precision.',
                '두 모델 모두 전체 문서와 cosine similarity를 계산하는 exact 검색을 썼습니다. 모델 구조, 벡터 차원, 정밀도는 서로 다릅니다.',
              )
            : t(
                'One labeled article per query. The no-spaces condition removes all spaces from the query only. The corpus stays unchanged.',
                '문의마다 정답 도움말 문서는 한 개입니다. 띄어쓰기 실험에서는 문의에서만 공백을 모두 없애고, 도움말 문서는 그대로 썼습니다.',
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
    const verdict = (d) => {
      if (d.answer === 'NONE')
        return row.id === '-'
          ? t('Correctly declined', '올바르게 보류')
          : d.context.includes(row.id)
            ? t('Declined despite having the right article', '정답 문서를 받았지만 보류')
            : t('Declined with no matching article', '정답 문서가 없어 보류');
      if (!d.supported)
        return t('Code missing from the supplied articles', '받은 문서에 없는 코드');
      if (row.id === '-') return t('Should have declined', 'NONE으로 답했어야 할 문의');
      return d.answer === row.id
        ? t('Correct code and evidence', '문의에 맞는 코드와 근거 문서')
        : t(
            'In the supplied articles, but wrong for this ticket',
            '받은 문서에는 있지만 문의와 맞지 않는 코드',
          );
    };
    const rank = (m) => {
      const n = row.lists[m].indexOf(row.id) + 1;
      return label(m) + ' ' + (n ? t('#' + n, n + '위') : t('absent', '목록에 없음'));
    };
    const summary = gen
      ? row.id === '-'
        ? t(
            'No article covers this request. NONE is the correct response.',
            '해당하는 도움말 문서가 없어 NONE으로 답해야 하는 문의입니다.',
          )
        : lab === '009'
          ? row.retry
            ? t(
                'The first answer was NONE. Compare the new evidence and the second answer below.',
                '첫 응답이 NONE이어서 다시 검색했습니다. 새로 받은 문서와 두 번째 응답을 대조해 보세요.',
              )
            : t(
                `The first answer was ${row.nori.answer}. The rule accepts it without checking whether it matches ${row.id}.`,
                `첫 응답이 ${row.nori.answer} 코드여서 재검색하지 않았습니다. 이 규칙은 그 코드가 정답인 ${row.id}와 같은지 확인하지 않습니다.`,
              )
          : t(
              'Open the article the model chose. Does it address this ticket?',
              '아래에서 코드를 눌러 도움말 문서를 읽어 보세요. 이 문의에 맞는 내용인가요?',
            )
      : (lab === '007' ? ['small', 'large'] : ['nori', 'large', 'rrf']).map(rank).join(' · ') +
        '. ' +
        t(`Only the first ${k} results are shown below.`, `아래에는 상위 ${k}개만 표시합니다.`);
    const detail = methods
      .map((m) => {
        const d = gen ? decision(row, m) : null;
        const ids = d ? d.context : row.lists[m].slice(0, k);
        return `<div class="ranking"><b>${label(m)}</b><div>${d ? `<strong>${t('Output', '모델 응답')} ${esc(d.answer)}</strong> ${m === 'retry' && !row.retry ? t('(no retry)', '(재검색 안 함)') : ''}<br>${verdict(d)}<br>` : ''}${ids.map((doc) => `<details><summary>${doc === row.id ? '<em>' + doc + ' ✓</em>' : doc}</summary>${article(doc)}</details>`).join('') || t('No documents', '검색 결과 없음')}</div></div>`;
      })
      .join('');
    return (
      `<p class="sample">${esc(title(i))}${ko ? '' : '<small lang="ko">' + esc(row.query) + '</small>'}</p><p>${row.id === '-' ? t('Expected answer: NONE', '기대 응답: NONE') : `<em>${row.id}</em> ${article(row.id)}`}</p>` +
      reading(summary) +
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
        t('Never', '안 함'),
        t('No overlap', '겹침 없음'),
        t('Always', '항상'),
      ];
      return (
        `<h2>${t('Queries sent to the reranker', 'Reranker로 보낸 쿼리 수')}</h2>` +
        bars(
          methods.map((m, i) => [names[i], summary.calls[m], summary.calls[m] + ' / 300']),
          300,
        ) +
        table(
          [
            t('Rule', '조건'),
            'nDCG@10',
            'Hits@5',
            t('95% interval vs. never', 'rerank 안 함 대비 차이의 95% 신뢰구간'),
          ],
          methods.map((m, i) => [
            names[i],
            fmt(summary.policy[m].ndcg),
            summary.policy[m].hits5,
            ci(summary.policy[m]),
          ]),
        ) +
        reading(
          t(
            `With the top ${k} rule, ${summary.calls[k]} queries trigger reranking. ${summary.policy[k].hits5} queries have evidence in the final top five, compared with ${summary.policy.hybrid.hits5} without reranking. The score difference is too uncertain to call this a clear improvement.`,
            `상위 ${k}개 기준으로 비교하면 쿼리 ${summary.calls[k]}개를 rerank합니다. 최종 상위 5개 안에 관련 논문이 있는 쿼리는 ${summary.policy[k].hits5}개이고, rerank하지 않으면 ${summary.policy.hybrid.hits5}개입니다. 순위 점수가 확실히 좋아졌다고 보기는 어렵습니다.`,
          ),
        ) +
        note(
          t(
            'This reuses the original Experiment 002 rankings. All four exploratory intervals include zero. The call counts are simulated. No latency or cost savings were measured.',
            '실험 002의 기존 순위로 계산했습니다. 네 가지 조건 모두 점수 차이의 신뢰구간에 0이 포함됩니다. 호출 수는 시뮬레이션 값이며, 응답 시간이나 비용 절감액은 측정하지 않았습니다.',
          ),
        )
      );
    }
    const metrics = raw.metrics,
      vector = filter || lab === '005';
    const title = vector
      ? t('Mean overlap with the exact top ten', 'Exact kNN 상위 10개와 평균 겹침률')
      : t('Ranking quality across 300 queries (nDCG@10)', '쿼리 300개의 평균 순위 품질 (nDCG@10)');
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
          : ['Hits@5', 'nDCG@10', t('95% interval vs. BM25', 'BM25 대비 차이의 95% 신뢰구간')]),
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
          '필터 조건에 맞는 문서 중 가장 가까운 10개가 기준입니다. 결과가 10개보다 적으면 일치율도 낮아집니다. 가상의 필터로 검색 동작만 측정했고, 접근 권한 제어를 검증하지는 않았습니다.',
        )
      : lab === '005'
        ? t('Estimated vector bytes on disk', '디스크의 벡터 데이터 추정 크기') +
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
            'Linear는 각 점수를 min–max 정규화한 뒤 같은 가중치로 합칩니다. RRF는 rank_constant 60을 씁니다. 두 방식 모두 검색 결과마다 50개를 씁니다. _rank_eval로 교차 확인한 BM25 점수',
          ) +
          ' ' +
          fmt(raw.rankEval);
    return (
      `<h2>${title}</h2>` +
      graph +
      `<details class="breakdown"><summary>${t('Timing and detailed metrics', '응답 시간과 상세 지표 보기')}</summary>${tab}</details>` +
      note(explanation)
    );
  };
  const describe = (id) => {
    const q = topics[id],
      row = raw.results[id];
    let order,
      context = '';
    if (policy) {
      const overlap = row.bm25.slice(0, k).filter((d) => row.dense.slice(0, k).includes(d));
      context = `<p>${t('Shared documents', '공통 문서')} ${overlap.length} / ${overlap.length ? t('Keep Hybrid', '하이브리드 순위 유지') : t('Rerank', 'Rerank 실행')}</p>`;
      order = {
        BM25: row.bm25,
        Dense: row.dense,
        Hybrid: row.hybrid,
        [t('Selected', '최종 선택')]: overlap.length ? row.hybrid : row.rerank,
      };
    } else order = Object.fromEntries(methods.map((m) => [label(m), row.lists[m]]));
    const gold = filter
      ? row.lists.filtered.slice(0, 10)
      : lab === '005'
        ? row.lists.exact.slice(0, 10)
        : q.relevant;
    const first = (list) => {
      const n = list.findIndex((id) => gold.includes(id)) + 1;
      return n ? t('#' + n, n + '위') : t('outside the recorded list', '기록된 목록 밖');
    };
    if (policy) {
      const selected = order[t('Selected', '최종 선택')];
      context += reading(
        t(
          `First relevant paper · Hybrid ${first(row.hybrid)} · Reranked ${first(row.rerank)} · Selected ${first(selected)}. The rule checks for shared IDs, so an unrelated paper can prevent reranking.`,
          `첫 관련 논문 순위 · 하이브리드 ${first(row.hybrid)} · reranking ${first(row.rerank)} · 최종 선택 ${first(selected)}. 두 검색 결과에 같은 논문이 하나라도 있으면, 그 논문이 쿼리와 관련 있는지 확인하지 않고 rerank를 건너뜁니다.`,
        ),
      );
    } else if (filter) {
      const { pre, post } = row.lists;
      context += reading(
        t(
          `Filtering during search returned ${pre.length} papers. Filtering the top 50 afterward returned ${post.length}. A later filter cannot fill empty slots from beyond rank 50.`,
          `검색 중에 필터를 적용하면 ${pre.length}개, 상위 50개를 찾은 뒤 거르면 ${post.length}개가 남습니다. 검색 후 필터로는 51위 아래 문서를 가져와 빈자리를 채울 수 없습니다.`,
        ),
      );
    } else if (lab === '005') {
      const matches = row.lists.int8.slice(0, 10).filter((id) => gold.includes(id)).length;
      context += reading(
        t(
          `The int8 and exact lists share ${matches} of their top 10 papers. Relevance is scored separately.`,
          `int8 상위 10개 중 ${matches}개가 exact kNN 결과와 겹칩니다. 쿼리와 관련 있는지는 따로 평가합니다.`,
        ),
      );
    } else {
      const { rrf, linear } = row.lists;
      context += reading(
        t(
          `First relevant paper for this question, RRF ${first(rrf)}, Linear ${first(linear)}. Hits@5 counts any hit in the first five once. nDCG@10 gives more credit to higher ranks.`,
          `이 쿼리의 첫 관련 논문은 RRF에서 ${first(rrf)}, Linear에서 ${first(linear)}입니다. Hits@5는 5위 안에 들면 한 건으로 세고, nDCG@10은 상위 10개 안에서 위에 나올수록 높은 점수를 줍니다.`,
        ),
      );
    }
    const shortResult = (list) => {
      const ten = list.slice(0, 10);
      if (filter) return t(list.length + ' papers returned', '검색 결과 ' + list.length + '개');
      if (lab === '005') {
        const overlap = ten.filter((d) => gold.includes(d)).length;
        return t(overlap + ' of 10 match exact search', 'Exact kNN과 ' + overlap + '개 일치');
      }
      const n = ten.findIndex((d) => gold.includes(d)) + 1;
      return n
        ? t('First relevant paper at #' + n, '첫 관련 논문 ' + n + '위')
        : t('No relevant paper in the top 10', '상위 10개 안에 관련 논문 없음');
    };
    return (
      `<p class="sample">${esc(window.claimTitle(id, q.text))}${ko ? '<small lang="en">' + esc(q.text) + '</small>' : ''}</p>${context}${`<p class="rawList">${lab === '005' ? t('Green checks mark papers in the exact top ten.', '초록색 체크는 exact kNN 상위 10개에 든 논문입니다.') : filter ? t('Green marks documents in the filtered exact top ten.', '초록색은 필터를 적용한 exact kNN 상위 10개에 포함된 문서입니다.') : t('Green marks papers labeled relevant. The benchmark includes claims that may be false.', '초록색은 정답으로 표시된 관련 논문입니다. 평가용 쿼리(주장)에는 사실이 아닌 내용도 있습니다.')}</p>`}` +
      Object.entries(order)
        .map(
          ([m, list]) =>
            `<div class="ranking"><b>${m}</b><div class="rankShort">${shortResult(list)}</div><span class="rawList">${
              list
                .slice(0, 10)
                .map((d) => (gold.includes(d) ? '<em>✓ ' + esc(d) + '</em>' : esc(d)))
                .join(' / ') || '–'
            }</span></div>`,
        )
        .join('') +
      link(
        '../retrieval/?lang=' + lang + '&id=' + id + '#explorer',
        t('Open the original comparison', '기존 실험에서 이 쿼리 보기'),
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
  `<p>${tickets ? t('Synthetic examples, not customer data. Nori BM25, BGE-M3 and EmbeddingGemma 2 ran locally. These results cannot establish performance across Korean domains.', '실제 고객 데이터가 아닌 가상의 문의로 만든 작은 실험입니다. Nori BM25, BGE-M3, EmbeddingGemma 2를 로컬에서 실행했습니다. 한국어 검색 전반으로 일반화할 수는 없습니다.') : policy ? t('Paired bootstrap with 10,000 samples. Replay uses exact dense search and Python RRF from Experiment 002.', '실험 002의 exact kNN과 Python RRF 기록을 사용했습니다. 쿼리별 차이로 paired bootstrap을 1만 번 수행했습니다.') : t('Sequential local HTTP timings on an Apple M4 Pro, one observation per query and method after warm-up. Query encoding and generation are excluded. Intervals resample paired queries 10,000 times and are exploratory.', 'Apple M4 Pro에서 warm-up 후 방식별로 쿼리마다 한 번씩 순차 측정했습니다. 로컬 HTTP 요청 시간이며, 쿼리 임베딩과 답변 생성 시간은 뺐습니다. 신뢰구간은 쿼리별 차이로 paired bootstrap을 1만 번 수행한 탐색적 결과입니다.')}</p><div class="resources">${link(src, t('Run locally', '로컬 실행 방법'))} ${link(tickets ? 'service.json' : policy ? '../retrieval/run.json' : 'scifact.json', t('Raw results', '원본 결과'))} ${tickets ? '' : link('analysis.json', t('Paired statistics', 'Paired 통계'))}</div>`;
if (!tickets && !policy) {
  const docs = 'https://www.elastic.co/docs/reference/';
  const [path, title] = filter
    ? ['query-languages/query-dsl/query-dsl-knn-query', 'kNN']
    : lab === '005'
      ? ['elasticsearch/mapping-reference/dense-vector', 'dense_vector']
      : ['elasticsearch/rest-apis/search-rank-eval', '_rank_eval'];
  $('notes')
    .querySelector('.resources')
    .insertAdjacentHTML('beforeend', link(docs + path, 'Elastic Docs · ' + title));
}
(tickets ? korean() : science()).catch((e) => {
  console.error(e);
  $('lead').textContent = t(
    'Could not load the recorded run. Reload this page.',
    '측정 결과를 불러오지 못했습니다. 페이지를 새로고침해 주세요.',
  );
});
