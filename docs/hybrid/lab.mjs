const { pick: t, ko, lang, init } = window.labLocale;
init();
const $ = (id) => document.getElementById(id);
const say = (id, en, kr) => ($(id).textContent = t(en, kr));
const esc = (s) =>
  String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const fixed = (n, k = 4) => n.toFixed(k);
const title = {
  bm25: 'BM25',
  knn: 'HNSW',
  sum: 'query + knn (1 ∶ 1)',
  weighted: 'query + knn (0.3 ∶ 0.7)',
  client_rrf: t('Client RRF', '앱 RRF'),
  client_linear: t('Client Linear', '앱 Linear'),
  rrf: t('Native RRF', '내장 RRF'),
  linear: t('Native Linear', '내장 Linear'),
  rerank: 'RRF + MiniLM',
};
const table = (heads, rows) =>
  `<table><thead><tr>${heads.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const load = async (file) => {
  const r = await fetch(file);
  if (!r.ok) throw Error(file);
  return r.json();
};
const params = new URLSearchParams(location.search);
const pick = (key, choices) => (choices.includes(params.get(key)) ? params.get(key) : choices[0]);
const state = {
  method: pick('method', ['rrf', 'linear']),
  workers: pick('workers', ['1', '4']),
  repeat: pick('repeat', ['1', '2']),
  scope: pick('scope', ['both', 'basic', 'trial']),
  filter: pick('filter', ['all', 'changed', 'sets']),
  tie: pick('tie', ['observed', 'id']),
  q: params.get('q') || '507',
};
const bytes = (r) => r.request_B + r.response_B;
const tierLabel = { basic: 'Basic', trial: 'Trial' };
const asCI = (d) => `[${d.ci.map((x) => fixed(x)).join(', ')}]`;
say(
  'title',
  'Can you run hybrid search on Basic?',
  'Basic에서도 하이브리드 검색을 쓸 수 있을까요?',
);
document.title = $('title').textContent + ' | Engineering Mythbusters';
say('lead', 'Loading recorded searches…', '실측 결과를 불러오고 있습니다.');
say('share', 'Share', '공유');
$('share').onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    say('share', 'Copied', '복사 완료');
    setTimeout(() => say('share', 'Share', '공유'), 1600);
  } catch {
    window.prompt(t('Copy link', '링크 복사'), location.href);
  }
};
$('notes').innerHTML =
  `<a download href="metrics.csv">${t('Measurements', '측정 결과')} · CSV</a><a download href="trace.json">${t('Raw data', '원본 기록')} · JSON</a><a href="https://github.com/Munsik/engineering-mythbusters/tree/main/experiments/011-hybrid">${t('Reproduce this run', '실험 재현 방법')}</a><a href="https://www.elastic.co/subscriptions">${t('Elastic subscriptions', 'Elastic 구독 등급')}</a><a href="https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/rrf-retriever">RRF</a><a href="https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/linear-retriever">Linear</a>`;

function start([s, trace, topics]) {
  $('lead').textContent = window.labLessons(t)['011'].intro;
  const checks = [
    ['sum', 'query + knn'],
    ['client_rrf', t('RRF in Python', 'Python에서 RRF 계산')],
    ['rrf', t('Built-in RRF', 'Elasticsearch 내장 RRF')],
    ['linear', t('Built-in Linear', 'Elasticsearch 내장 Linear')],
  ];
  const status = (tier, key) => {
    const code = trace.probes[tier][key][0];
    return `<span class="probe ${code === 200 ? 'ok' : 'blocked'}">${code === 200 ? t('Ran', '실행됨') : t('Rejected', '거부됨')} <small>${code}</small></span>`;
  };
  const licenses = document.createElement('section');
  licenses.className = 'panel';
  licenses.id = 'licenses';
  licenses.innerHTML = `<h2>${t('Which requests ran on each license?', '각 라이선스에서 어떤 요청이 실행됐나요?')}</h2>
    ${table(
      [t('Search method', '검색 방식'), 'Basic', 'Trial'],
      checks.map(([key, name]) => [name, status('basic', key), status('trial', key)]),
    )}
    <p>${t('HTTP responses from our Elasticsearch ', 'Elasticsearch ')}${esc(trace.es)}${t(' test. Both 403 responses reported a license restriction. On Basic we used _msearch to fetch two lists and combined them in Python.', ' 실험에서 받은 HTTP 응답입니다. 403은 두 요청 모두 라이선스 때문에 거부됐다는 뜻입니다. Basic에서는 _msearch로 두 목록을 받아 Python에서 합쳤습니다.')}</p>`;
  $('compare').before(licenses);
  const reading = document.createElement('p');
  reading.className = 'reading';
  $('finding').after(reading);
  say(
    'compareTitle',
    'Trial only · App vs. Elasticsearch',
    'Trial에서만 비교한 결과 · 앱과 Elasticsearch',
  );
  say('bench', 'Compare all nine strategies and both runs', '검색 방식 9가지와 회차별 측정값 보기');
  if (
    ['scope', 'repeat', 'workers'].some(
      (key) =>
        params.has(key) && params.get(key) !== { scope: 'both', repeat: '1', workers: '1' }[key],
    )
  )
    $('allMethods').open = true;
  say(
    'statsTitle',
    'Which differences in nDCG@10 are clear?',
    'nDCG@10 차이가 뚜렷한 조합은 무엇일까요?',
  );
  say(
    'statsNote',
    'Each comparison uses the same 300 queries. We resampled paired differences 10,000 times. An interval crossing zero leaves the direction uncertain. These exploratory intervals have no multiple-testing correction.',
    '같은 질문의 점수 차이를 구한 뒤 질문 300개를 복원 추출하는 과정을 1만 번 반복했습니다. 구간에 0이 걸치면 어느 쪽이 더 좋은지 단정하기 어렵습니다. 여러 조합을 비교한 데 따른 통계 보정은 하지 않았습니다.',
  );
  say('explore', 'Where did the rankings change?', '어떤 논문의 순위가 달라졌을까요?');
  $('query').setAttribute('aria-label', t('SciFact query', 'SciFact 질문 선택'));
  $('stats').innerHTML = table(
    [
      t('A minus B', 'A에서 B를 뺀 값'),
      'Δ nDCG@10',
      t('95% interval', '95% 신뢰구간'),
      t('A wins', 'A 우세'),
      t('B wins', 'B 우세'),
      t('Ties', '동일'),
    ],
    Object.entries(s.comparisons).map(([key, v]) => {
      const [tier, pair] = key.split('/'),
        [a, b] = pair.split(' ');
      return [
        tierLabel[tier] + ' · ' + title[a] + ' − ' + title[b],
        fixed(v.delta),
        asCI(v),
        v.wins,
        v.losses,
        300 - v.wins - v.losses,
      ];
    }),
  );
  const buttons = (id, key, choices) => {
    $(id).replaceChildren();
    for (const [value, label] of choices) {
      const b = document.createElement('button');
      b.textContent = label;
      b.dataset.value = value;
      b.onclick = () => {
        state[key] = value;
        if (key === 'method' && !s.audit[value][state.filter]?.length) state.filter = 'all';
        render();
      };
      $(id).append(b);
    }
  };
  const methods = [
    ['rrf', 'RRF'],
    ['linear', 'Linear'],
  ];
  buttons('method', 'method', methods);
  buttons('inspect', 'method', methods);
  buttons('scope', 'scope', [
    ['both', t('Both nodes', '두 노드')],
    ['basic', 'Basic'],
    ['trial', 'Trial'],
  ]);
  buttons('workers', 'workers', [
    ['1', t('1 worker', '동시 요청 1개')],
    ['4', t('4 workers', '동시 요청 4개')],
  ]);
  buttons('repeat', 'repeat', [
    ['1', t('Run 1', '1회차')],
    ['2', t('Run 2', '2회차')],
  ]);
  buttons('tie', 'tie', [
    ['observed', t('Recorded ranks', '실측 순위')],
    ['id', t('Simulate ties by paper ID', '동점이면 논문 번호순으로 보기')],
  ]);
  buttons('filter', 'filter', [
    ['all', t('All 300', '전체 300개')],
    ['changed', t('Order changed', '순위 변경')],
    ['sets', t('Different papers', '논문 구성 변경')],
  ]);
  $('query').onchange = () => {
    state.q = $('query').value;
    render();
  };
  const original = Object.fromEntries(
    trace.runs
      .filter((r) => r.tier === 'trial' && r.workers === 1 && r.repeat === 1)
      .map((r) => [r.method, r.rows]),
  );
  function render() {
    const { method: m, workers: w, repeat: r, scope } = state;
    const audit = s.audit[m];
    if (!audit[state.filter]?.length) state.filter = 'all';
    for (const id of ['scope', 'method', 'workers', 'repeat', 'inspect', 'filter', 'tie']) {
      for (const b of $(id).children) {
        const v = b.dataset.value;
        b.setAttribute('aria-pressed', String(state[id === 'inspect' ? 'method' : id] === v));
        b.disabled = id === 'filter' && v !== 'all' && !audit[v].length;
      }
    }
    const blocks = s.blocks.filter((b) => b.workers === +w && b.repeat === +r);
    const [app, es] = ['client_' + m, m].map((key) =>
      blocks.find((x) => x.tier === 'trial' && x.method === key),
    );
    const diff = s.comparisons['trial/' + m + ' client_' + m];
    const pct = fixed(100 * (1 - bytes(es) / bytes(app)), 1);
    const card = (label, a, b, unit = '') =>
      `<div><span>${label}</span><b>${a} <i>→</i> ${b}${unit}</b><small>${t('App → Elasticsearch', '앱 → Elasticsearch')}</small></div>`;
    $('cards').innerHTML =
      card('nDCG@10', fixed(app.ndcg), fixed(es.ndcg)) +
      card(
        t('Request + response', '요청과 응답 본문 합계'),
        fixed(bytes(app) / 1000, 2),
        fixed(bytes(es) / 1000, 2),
        ' kB',
      ) +
      card('p95', fixed(app.p95_ms, 2), fixed(es.p95_ms, 2), ' ms');
    say(
      'finding',
      `Client → Elasticsearch · ${w} worker${w === '1' ? '' : 's'}, run ${r}. Native fusion transferred ${pct}% fewer bytes. The change in nDCG@10 was ${fixed(diff.delta)} with a 95% confidence interval of ${asCI(diff)}. ${audit.changed.length} queries changed order in the top ten.`,
      `앱 → Elasticsearch 순으로 표시했습니다. 동시 요청 ${w}개, ${r}회차에서 내장 기능을 쓰면 전송량이 ${pct}% 줄었습니다. nDCG@10 차이는 ${fixed(diff.delta)}이고 95% 신뢰구간은 ${asCI(diff)}입니다. 질문 ${audit.changed.length}개에서 상위 10개의 순위가 달랐습니다.`,
    );
    const faster = es.p95_ms < app.p95_ms;
    reading.textContent = t(
      `On the same Trial index, combining results in Elasticsearch cut traffic by ${pct}%. The time to finish 95% of requests ${faster ? 'fell' : 'rose'} from ${fixed(app.p95_ms, 2)} to ${fixed(es.p95_ms, 2)} ms.`,
      `같은 Trial 색인에서 Elasticsearch가 두 목록을 합치면 전송량이 ${pct}% 줄었습니다. 요청의 95%를 처리하는 데 걸린 시간은 ${fixed(app.p95_ms, 2)}ms에서 ${fixed(es.p95_ms, 2)}ms로 ${faster ? '줄었습니다' : '늘었습니다'}.`,
    );
    const shown = blocks.filter((b) =>
      scope === 'both'
        ? b.tier === 'basic' || ['rrf', 'linear', 'rerank'].includes(b.method)
        : b.tier === scope,
    );
    const n = shown[0].n;
    say(
      'legend',
      `Quality uses all 300 queries. nDCG rewards relevant papers near the top. Hits@5 counts queries with a labeled paper in the first five. Timing and resource measurements use ${n} queries per row. Select Trial for all nine on one node.`,
      `품질은 질문 300개로 평가했습니다. nDCG는 관련 논문이 앞에 나올수록 높고, 적중 수는 상위 5개 안에 관련 논문이 나온 질문 수입니다. 응답시간과 자원 사용량은 방식마다 질문 ${n}개로 측정했습니다. Trial을 선택하면 같은 노드에서 9가지를 비교할 수 있습니다.`,
    );
    const h = [
      t('Strategy', '검색 방식'),
      'nDCG@10',
      t('Hits@5', '적중 수@5'),
      'p50',
      'p95',
      'p99',
      'QPS',
      t('App CPU', '앱 CPU'),
      t('Sent (B)', '송신 (B)'),
      t('Received (B)', '수신 (B)'),
    ];
    $('results').innerHTML = table(
      h,
      shown.map((b) => [
        `<span class="tier ${b.tier}">${tierLabel[b.tier]}</span> ${title[b.method]}`,
        `<span class="scorebar" style="--pct:${100 * b.ndcg}%">${fixed(b.ndcg)}</span>`,
        b.hits,
        ...[b.p50_ms, b.p95_ms, b.p99_ms, b.qps, b.cpu_ms].map((x, i) =>
          fixed(x, i === 3 ? 1 : i === 4 ? 3 : 2),
        ),
        Math.round(b.request_B),
        Math.round(b.response_B),
      ]),
    );
    say(
      'caveat',
      `All times in ms. QPS is completed searches per second. CPU and uncompressed HTTP body sizes are means per search. Timings include local reranking where used. Query embedding, document fetch and server CPU are excluded. ${n === 60 ? 'With just 60 samples, p99 is the maximum.' : ''}`,
      `시간 단위는 ms입니다. QPS는 초당 처리한 검색 수입니다. 앱 CPU 시간과 압축 전 HTTP 본문 크기는 검색당 평균입니다. Reranking 시간은 응답시간에 포함했습니다. 질문 벡터 생성과 원문 조회는 제외했고 서버 CPU는 측정하지 않았습니다. ${n === 60 ? '표본이 60개라 p99는 최댓값입니다.' : ''}`,
    );
    say(
      'audit',
      `On Trial, ${audit.changed.length} of 300 queries had a different top ten in order and ${audit.sets.length} had a different set of papers. Of ${audit.positions} changed positions, ${audit.ties} had equal scores when recalculated from the two lists. A check mark identifies a SciFact label.`,
      `Trial에서 상위 10개의 순서가 달라진 질문은 300개 중 ${audit.changed.length}개입니다. 이 중 ${audit.sets.length}개는 논문 구성도 달라졌습니다. 두 목록으로 점수를 다시 계산하니 순위가 바뀐 ${audit.positions}자리 중 ${audit.ties}자리가 동점이었습니다. ✓는 SciFact가 관련 있다고 표시한 논문입니다.`,
    );
    const ids = state.filter === 'all' ? Object.keys(topics) : audit[state.filter];
    if (!ids.includes(state.q)) state.q = ids[0];
    const q = state.q;
    $('query').replaceChildren(
      ...ids.map(
        (id) => new Option('#' + id + ' · ' + (ko ? window.claimsKo[id] : topics[id].text), id),
      ),
    );
    $('query').value = q;
    $('claim').innerHTML = ko
      ? esc(window.claimsKo[q]) + `<small lang="en">${esc(topics[q].text)}</small>`
      : esc(topics[q].text);
    const branches = trace.branches.trial[q];
    const [observed, b] = ['client_' + m, m].map((k) => original[k][q][4]);
    const score = (d) =>
      branches.reduce((sum, hits) => {
        const pos = hits.findIndex(([id]) => id === d);
        if (pos === -1) return sum;
        const lo = hits.at(-1)[1],
          hi = hits[0][1];
        return (
          sum +
          (m === 'rrf' ? 1 / (61 + pos) : 0.5 * (hi === lo ? 1 : (hits[pos][1] - lo) / (hi - lo)))
        );
      }, 0);
    const simulated = state.tie === 'id';
    const a = simulated
      ? [...new Set(branches.flat().map(([d]) => d))]
          .sort((x, y) => score(y) - score(x) || Number(x) - Number(y))
          .slice(0, 10)
      : observed;
    $('replay').hidden = !simulated;
    say(
      'replay',
      `Simulation only. Sorting tied papers by numeric ID reproduced the native top ten on ${audit.numericSecondaryMatches} of 300 queries. This ordering may change with a different index. The benchmark above always uses recorded ranks.`,
      `동점인 논문을 번호가 작은 순으로 정렬하니 질문 300개 중 ${audit.numericSecondaryMatches}개에서 내장 기능과 상위 10개 순서가 일치했습니다. 다른 색인에서도 같은 순서가 보장되지는 않습니다. 위 측정표는 실측 순위를 유지합니다.`,
    );
    const rank = (arr, d) => arr.indexOf(d) + 1 || '–';
    $('order').innerHTML = table(
      [
        t('Paper', '논문'),
        'BM25',
        'HNSW',
        m === 'rrf' ? 'RRF' : 'Linear',
        simulated ? t('Simulated', '모의 순위') : t('Client', '앱 순위'),
        t('Native', '내장 순위'),
      ],
      [...new Set([...a, ...b])].map((d) => {
        const hit = topics[q].relevant.includes(d);
        const name = `<div class="paper" lang="en">${hit ? '<em>✓ ' : ''}${esc(s.titles[d])}${hit ? '</em>' : ''} <small>#${d}</small></div>`;
        const result = (list) =>
          `<span class="${a.indexOf(d) !== b.indexOf(d) ? 'moved' : ''}">${rank(list, d)}</span>`;
        return [
          name,
          ...branches.map((h) =>
            rank(
              h.map(([id]) => id),
              d,
            ),
          ),
          fixed(score(d), 7),
          result(a),
          result(b),
        ];
      }),
    );
    const formula =
      m === 'rrf'
        ? t(
            'RRF adds 1 / (60 + rank) for each list where the paper appears.',
            'RRF는 논문이 나온 목록마다 1 / (60 + 순위)를 계산해 더합니다.',
          )
        : t(
            'Linear rescales each list from 0 to 1, then averages the two scores. A missing paper scores zero.',
            'Linear는 각 목록의 점수를 0부터 1 사이로 바꾼 뒤 평균을 냅니다. 목록에 없는 논문의 점수는 0입니다.',
          );
    $('formula').textContent =
      formula +
      ' ' +
      t(
        'In the recorded run the app kept the first paper it encounters on a tie, starting with BM25. Scores are recalculated from the recorded lists. A dash means outside the recorded list.',
        '실측 당시 앱은 동점이면 BM25 목록부터 읽어 먼저 나온 논문을 앞에 뒀습니다. 표의 점수는 기록한 순위와 원점수로 다시 계산했습니다. 대시는 기록한 범위 밖이라는 뜻입니다.',
      );
    history.replaceState(
      null,
      '',
      '?' + window.labLocale.params(new URLSearchParams({ ...state })) + location.hash,
    );
  }
  $('ops').innerHTML = `<h2>${t('What would you deploy?', '운영 환경에서는 어떻게 고를까요?')}</h2>
<p>${t('Start with query + knn on Basic to keep score combination in one request. The boosts multiply raw scores. A 0.7 boost does not guarantee a 70% contribution. Tune on held-out queries.', 'Basic에서 간단히 시작하려면 query + knn으로 한 요청 안에서 점수를 합쳐 보세요. 가중치는 원점수에 곱합니다. 벡터 가중치가 0.7이어도 최종 점수에서 차지하는 비중은 70%와 다를 수 있습니다. 별도 검증용 질문으로 조정하세요.')}</p>
<p>${t('If the two scoring scales drift, compare client RRF and Linear. One _msearch returns two lists of 50. The app must handle partial failures, ties and pagination. Native retrievers return ten hits and centralize the rules. Check your subscription and test across shards with realistic filters and network latency.', '두 점수의 범위가 자주 달라지면 앱에서 RRF와 Linear를 비교해 보세요. _msearch 한 번에 50개씩 두 목록을 받습니다. 일부 검색이 실패할 때의 처리, 동점 기준, 페이지 나누기는 앱에서 관리해야 합니다. 내장 기능은 결합 규칙을 서버에서 관리하고 상위 10개만 반환합니다. 구독 조건을 확인하고 실제 필터와 네트워크 지연을 반영해 여러 샤드에서 검증하세요.')}</p>
<p>${t('Trial let us test the built-in retrievers. We did not test a paid deployment. MiniLM scored the top 30 RRF results on a separate local service that processed one request at a time. These numbers describe this machine only.', '내장 기능은 Trial 노드에서 검증했습니다. 유료 운영 환경은 측정하지 않았습니다. MiniLM은 별도 로컬 서비스에서 RRF 상위 30개를 rerank했고 한 번에 한 요청씩 처리했습니다. 이 수치는 해당 장비에서 나온 결과입니다.')}</p>`;
  render();
  $('lab').hidden = false;
}
Promise.all(['summary.json', 'trace.json', '../scifact/topics.json'].map(load))
  .then(start)
  .catch((e) => {
    console.error(e);
    say(
      'lead',
      'Unable to load the run. Reload or download the CSV below.',
      '기록을 불러오지 못했습니다. 새로고침하거나 아래 CSV 파일을 내려받으세요.',
    );
  });
