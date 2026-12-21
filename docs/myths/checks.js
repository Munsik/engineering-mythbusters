// "Check on my cluster": for each claim, the requests to run on your own cluster and a box to paste
// what came back. Everything is computed in the browser; nothing pasted here is sent anywhere.
// Results are compared with the published runs only as a side-by-side, never scaled or extrapolated.
window.mythChecks = (t) => {
  const ko = t('en', 'ko') === 'ko';
  const fmt = (x, d = 0) =>
    Number(x).toLocaleString(ko ? 'ko-KR' : 'en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 1) => fmt(x * 100, d) + '%';
  const SMALL = 50;

  // ---------- parsing helpers ----------
  const json = (s) => {
    if (!s || !s.trim()) return null;
    try {
      return JSON.parse(s);
    } catch {
      throw new Error(t('That does not look like JSON. Paste the whole response.', 'JSON 형식이 아닙니다. 응답 전체를 붙여 넣어 주세요.'));
    }
  };
  const num = (s, label) => {
    const v = Number(String(s ?? '').replace(/[,\s_]/g, ''));
    if (s == null || String(s).trim() === '' || !Number.isFinite(v))
      throw new Error(t(`Enter a number for “${label}”.`, `“${label}”에 숫자를 넣어 주세요.`));
    return v;
  };
  // "q1: a, b, c" per line. Blank lines and lines starting with # are skipped.
  const lists = (s, label) => {
    const out = new Map();
    for (const raw of String(s || '').split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const at = line.indexOf(':');
      if (at < 1) throw new Error(t(`Each line in “${label}” needs “query: id1, id2”.`, `“${label}”의 각 줄은 “질문: id1, id2” 형식이어야 합니다.`));
      const ids = line
        .slice(at + 1)
        .split(/[,\s]+/)
        .map((x) => x.trim())
        .filter(Boolean);
      out.set(line.slice(0, at).trim(), ids);
    }
    if (!out.size) throw new Error(t(`“${label}” is empty.`, `“${label}” 칸이 비어 있습니다.`));
    return out;
  };
  const numbers = (s) =>
    String(s || '')
      .split(/[\s,]+/)
      .map((x) => Number(x))
      .filter((x) => Number.isFinite(x));
  const quantile = (xs, q) => {
    const s = [...xs].sort((a, b) => a - b);
    // Nearest-rank, so the value is one that was actually observed.
    return s[Math.max(0, Math.ceil(q * s.length) - 1)];
  };

  // ---------- ranking metrics (binary relevance) ----------
  const metrics = (order, rel) => {
    const top = order.slice(0, 10);
    const hits = top.map((id) => rel.has(id));
    const first = hits.indexOf(true);
    let dcg = 0,
      idcg = 0;
    hits.forEach((h, i) => (dcg += h ? 1 / Math.log2(i + 2) : 0));
    for (let i = 0; i < Math.min(rel.size, 10); i++) idcg += 1 / Math.log2(i + 2);
    return {
      hit1: hits[0] ? 1 : 0,
      hit3: hits.slice(0, 3).some(Boolean) ? 1 : 0,
      hit10: first >= 0 ? 1 : 0,
      recall10: rel.size ? top.filter((id) => rel.has(id)).length / rel.size : 0,
      mrr10: first >= 0 ? 1 / (first + 1) : 0,
      ndcg10: idcg ? dcg / idcg : 0,
    };
  };
  const names = {
    hit1: 'Hit@1',
    hit3: 'Hit@3',
    hit10: 'Hit@10',
    recall10: 'Recall@10',
    mrr10: 'MRR@10',
    ndcg10: 'nDCG@10',
  };
  const judgeLabel = t('Correct IDs per query', '질문별 정답 ID');

  // A ranking comparison between two or three setups, scored against the reader's own judgments.
  const ranking = ({ configs, judge = judgeLabel, show = ['hit1', 'hit3', 'recall10', 'ndcg10'], hint, ours, steps = [] }) => ({
    kind: 'ranking',
    steps,
    inputs: [
      { id: 'rel', label: judge, rows: 4, placeholder: 'q1: doc-3, doc-17\nq2: doc-8' },
      ...configs.map((c, i) => ({ id: 'c' + i, label: c, rows: 4, placeholder: 'q1: doc-17, doc-4, doc-3\nq2: doc-1, doc-8' })),
    ],
    hint,
    run(v) {
      const rel = lists(v.rel, judge);
      const runs = configs.map((c, i) => lists(v['c' + i], c));
      const qs = [...rel.keys()].filter((q) => runs.every((r) => r.has(q)));
      if (!qs.length) throw new Error(t('No query appears in every box. Use the same query names.', '모든 칸에 함께 있는 질문이 없습니다. 질문 이름을 같게 맞춰 주세요.'));
      const avg = runs.map((r) => {
        const sum = Object.fromEntries(show.map((k) => [k, 0]));
        for (const q of qs) {
          const m = metrics(r.get(q), new Set(rel.get(q)));
          for (const k of show) sum[k] += m[k];
        }
        return Object.fromEntries(show.map((k) => [k, sum[k] / qs.length]));
      });
      const changed = runs.length > 1 ? qs.filter((q) => metrics(runs[0].get(q), new Set(rel.get(q))).ndcg10 !== metrics(runs[1].get(q), new Set(rel.get(q))).ndcg10).length : 0;
      const lines = [
        t(`${qs.length} queries scored in every box.`, `모든 칸에 있는 질문 ${qs.length}개를 채점했습니다.`),
        ...(qs.length < SMALL
          ? [t(`Fewer than ${SMALL} queries: read this as a few cases, not a rule.`, `질문이 ${SMALL}개 미만입니다. 일반 규칙이 아니라 몇 가지 사례로 읽어 주세요.`)]
          : []),
        ...(runs.length > 1 ? [t(`${changed} queries changed nDCG@10 between the first two setups.`, `앞의 두 구성 사이에서 nDCG@10이 달라진 질문은 ${changed}개입니다.`)] : []),
      ];
      return {
        table: {
          head: [t('Setup', '구성'), ...show.map((k) => names[k])],
          rows: configs.map((c, i) => [c, ...show.map((k) => fmt(avg[i][k], 3))]),
        },
        lines,
        ours: ours || null,
      };
    },
  });

  const searchIds = (body) => `GET <index>/_search?filter_path=hits.hits._id\n${body}`;
  const matchBody = `{
  "size": 10,
  "query": { "match": { "<field>": "<query text>" } }
}`;
  const rerankBody = (n) => `{
  "size": 10,
  "retriever": {
    "text_similarity_reranker": {
      "retriever": {
        "standard": { "query": { "match": { "<field>": "<query text>" } } }
      },
      "field": "<field>",
      "inference_id": "<reranker endpoint>",
      "inference_text": "<query text>",
      "rank_window_size": ${n}
    }
  }
}`;
  const rrfBody = `{
  "size": 10,
  "retriever": {
    "rrf": {
      "retrievers": [
        { "standard": { "query": { "match": { "<field>": "<query text>" } } } },
        { "knn": { "field": "<vector field>", "query_vector_builder": { "text_embedding": { "model_id": "<inference id>", "model_text": "<query text>" } }, "k": 50, "num_candidates": 100 } }
      ],
      "rank_window_size": 50
    }
  }
}`;
  const linearBody = rrfBody.replace('"rrf": {', '"linear": {').replace(/"retrievers": \[\n(.*)\n(.*)\n      \]/, (_, a, b) =>
    `"retrievers": [\n        { "retriever": ${a.trim().replace(/,$/, '')}, "weight": 1, "normalizer": "minmax" },\n        { "retriever": ${b.trim()}, "weight": 1, "normalizer": "minmax" }\n      ]`,
  );
  const listHint = t(
    'Run each request once per query and write the returned IDs in order, one line per query.',
    '질문마다 요청을 실행하고 돌아온 ID를 순서대로 한 줄에 적으세요.',
  );

  const checks = {
    'rerank-depth': ranking({
      configs: [t('Reranking the top 30', '상위 30개 reranking'), t('Reranking the top 50', '상위 50개 reranking')],
      hint: listHint,
      steps: [
        [t('Rerank the top 30', '상위 30개 reranking'), searchIds(rerankBody(30))],
        [t('Same, with the top 50', '같은 요청, 상위 50개'), searchIds(rerankBody(50))],
      ],
      ours: t('Published run: going from 30 to 50 candidates lowered nDCG@10 slightly and nearly doubled p95.', '공개 실측: 후보를 30개에서 50개로 늘리자 nDCG@10은 조금 내려가고 p95는 두 배 가까이 늘었습니다.'),
    }),
    'rerank-rescue': {
      kind: 'candidates',
      inputs: [
        { id: 'rel', label: judgeLabel, rows: 4, placeholder: 'q1: doc-3\nq2: doc-8' },
        { id: 'c0', label: t('First-stage candidates the reranker sees', 'reranker가 받는 첫 검색 후보'), rows: 4, placeholder: 'q1: doc-17, doc-4, doc-3\nq2: doc-1, doc-9' },
      ],
      steps: [[t('First stage only, as many results as the rerank window', '첫 검색만, reranking 범위만큼'), searchIds(matchBody.replace('"size": 10', '"size": 30'))]],
      hint: t('Set size to your rank_window_size.', 'size는 사용 중인 rank_window_size와 같게 두세요.'),
      run(v) {
        const rel = lists(v.rel, judgeLabel),
          cand = lists(v.c0, t('candidates', '후보'));
        const qs = [...rel.keys()].filter((q) => cand.has(q));
        if (!qs.length) throw new Error(t('Use the same query names in both boxes.', '두 칸의 질문 이름을 같게 맞춰 주세요.'));
        const lost = qs.filter((q) => !rel.get(q).some((id) => cand.get(q).includes(id)));
        return {
          lines: [
            t(`${lost.length} of ${qs.length} queries have no correct document among the candidates. A reranker only reorders what it receives, so it cannot bring these back.`, `질문 ${qs.length}개 중 ${lost.length}개는 후보 안에 정답이 없습니다. reranker는 받은 후보의 순서만 바꾸므로 이 질문들의 정답은 찾을 수 없습니다.`),
            ...(lost.length ? [t(`Queries to look at: ${lost.slice(0, 8).join(', ')}`, `살펴볼 질문: ${lost.slice(0, 8).join(', ')}`)] : []),
            ...(qs.length < SMALL ? [t('A small set: read it as a few cases.', '표본이 작습니다. 몇 가지 사례로 읽어 주세요.')] : []),
          ],
          tone: lost.length ? 'warn' : 'good',
        };
      },
    },
    'hybrid-best': ranking({
      configs: ['BM25', t('Vector', '벡터'), t('Hybrid (RRF)', '하이브리드 (RRF)')],
      hint: listHint,
      steps: [
        ['BM25', searchIds(matchBody)],
        [t('Hybrid with RRF', 'RRF 하이브리드'), searchIds(rrfBody)],
      ],
      ours: t('Published run: hybrid was ahead on average, but below the better single method on 65 of 300 queries.', '공개 실측: 하이브리드가 평균으로는 앞섰지만 질문 300개 중 65개에서는 둘 중 나은 쪽보다 낮았습니다.'),
    }),
    deadline: {
      kind: 'latency',
      inputs: [
        { id: 'took', label: t('took values in ms, one per search', '검색마다의 took 값(ms)'), rows: 4, placeholder: '12 15 9 48 22 13' },
        { id: 'budget', label: t('Budget in ms', '예산(ms)'), placeholder: '50' },
      ],
      steps: [[t('Read took from each response', '응답마다 took 확인'), `GET <index>/_search?filter_path=took\n${matchBody}`]],
      hint: t('took is the time Elasticsearch spent; your app adds network and its own work on top.', 'took은 Elasticsearch가 쓴 시간입니다. 앱에서는 네트워크와 앱 처리 시간이 더해집니다.'),
      run(v) {
        const xs = numbers(v.took);
        if (xs.length < 2) throw new Error(t('Paste at least two took values.', 'took 값을 두 개 이상 넣어 주세요.'));
        const budget = num(v.budget, t('Budget', '예산'));
        const over = xs.filter((x) => x > budget).length;
        return {
          lines: [
            t(`${xs.length} searches. Median ${fmt(quantile(xs, 0.5))} ms, p95 ${fmt(quantile(xs, 0.95))} ms.`, `검색 ${xs.length}건. 중앙값 ${fmt(quantile(xs, 0.5))} ms, p95 ${fmt(quantile(xs, 0.95))} ms입니다.`),
            t(`${over} of ${xs.length} (${pct(over / xs.length)}) went over ${fmt(budget)} ms.`, `${xs.length}건 중 ${over}건(${pct(over / xs.length)})이 ${fmt(budget)} ms를 넘었습니다.`),
            ...(xs.length < 100 ? [t('Under 100 searches, p95 is close to the slowest few.', '100건 미만에서는 p95가 가장 느린 몇 건에 가깝습니다.')] : []),
          ],
          tone: quantile(xs, 0.95) > budget ? 'warn' : 'good',
        };
      },
    },
    'rerank-all': ranking({
      configs: [t('Rerank every query', '모든 질문 reranking'), t('Rerank only when needed', '필요할 때만 reranking')],
      hint: listHint,
      steps: [[t('Always rerank', '항상 reranking'), searchIds(rerankBody(10))]],
      ours: t('Published replay: reranking every query scored below reranking only when the keyword and vector top results differed.', '공개 재생 결과: 모든 질문을 reranking한 쪽이 키워드와 벡터의 1위가 다를 때만 reranking한 쪽보다 낮았습니다.'),
    }),
    'basic-hybrid': {
      kind: 'license',
      inputs: [{ id: 'lic', label: t('Response of GET _license', 'GET _license 응답'), rows: 5, placeholder: '{ "license": { "type": "basic", ... } }' }],
      steps: [
        [t('Which license is active', '적용된 라이선스 확인'), 'GET _license?filter_path=license.type,license.status'],
        [t('Query and kNN in one request, works on Basic in the published run', '한 요청에 query와 kNN. 공개 실측에서 Basic에서도 동작'), `GET <index>/_search
{
  "size": 10,
  "query": { "match": { "<field>": "<query text>" } },
  "knn": { "field": "<vector field>", "query_vector": [/* … */], "k": 10, "num_candidates": 100 }
}`],
      ],
      run(v) {
        const d = json(v.lic);
        const type = d?.license?.type;
        if (!type) throw new Error(t('No license.type in that response.', '응답에 license.type이 없습니다.'));
        const basic = type === 'basic';
        return {
          lines: basic
            ? [
                t('License: basic. In the published 9.6.0 run, the built-in RRF and Linear retrievers returned 403 on Basic, while query plus knn and _msearch returned 200.', '라이선스: basic. 공개된 9.6.0 실측에서 Basic의 내장 RRF·Linear retriever는 403을, query + knn과 _msearch는 200을 반환했습니다.'),
                t('Fetch both lists and merge them in your application, normalizing scores first.', '두 목록을 받아 점수를 정규화한 뒤 앱에서 합치세요.'),
              ]
            : [
                t(`License: ${type}. The subscription pages list RRF as an Enterprise feature. Run one RRF request to see what your cluster returns.`, `라이선스: ${type}. 구독 안내에는 RRF가 Enterprise 항목으로 나옵니다. RRF 요청을 한 번 실행해 실제 응답을 확인하세요.`),
              ],
          tone: 'info',
        };
      },
    },
    'tie-order': {
      kind: 'order',
      inputs: [
        { id: 'a', label: t('Order from your app', '앱에서 계산한 순서'), rows: 2, placeholder: 'doc-4, doc-9, doc-1' },
        { id: 'b', label: t('Order from Elasticsearch', 'Elasticsearch가 반환한 순서'), rows: 2, placeholder: 'doc-4, doc-1, doc-9' },
      ],
      steps: [[t('Same query, IDs and scores', '같은 질의의 ID와 점수'), `GET <index>/_search?filter_path=hits.hits._id,hits.hits._score\n${rrfBody}`]],
      run(v) {
        const split = (s) => String(s || '').split(/[,\s]+/).filter(Boolean);
        const a = split(v.a),
          b = split(v.b);
        if (!a.length || !b.length) throw new Error(t('Paste both orders.', '두 순서를 모두 넣어 주세요.'));
        const n = Math.min(a.length, b.length);
        const first = a.slice(0, n).findIndex((id, i) => id !== b[i]);
        const same = new Set(a.slice(0, n)).size === new Set(b.slice(0, n)).size && a.slice(0, n).every((id) => b.slice(0, n).includes(id));
        return {
          lines:
            first < 0
              ? [t(`The first ${n} positions are identical.`, `앞의 ${n}개 순서가 같습니다.`)]
              : [
                  t(`The orders first differ at position ${first + 1}.`, `${first + 1}번째부터 순서가 다릅니다.`),
                  same
                    ? t('Both lists hold the same documents. Check the scores at that position: equal scores can be ordered differently without either side being wrong.', '두 목록의 문서는 같습니다. 그 위치의 점수를 확인하세요. 점수가 같다면 어느 쪽이 틀리지 않아도 순서가 달라질 수 있습니다.')
                    : t('The lists hold different documents, so this is not only a tie. Compare the inputs each side used.', '두 목록의 문서가 달라서 점수가 같은 경우만으로는 설명되지 않습니다. 양쪽이 쓴 입력 목록을 비교하세요.'),
                ],
          tone: first < 0 ? 'good' : same ? 'info' : 'warn',
        };
      },
    },
    'linear-vs-rrf': ranking({
      configs: ['RRF', 'Linear'],
      hint: listHint,
      steps: [
        ['RRF', searchIds(rrfBody)],
        ['Linear', searchIds(linearBody)],
      ],
      ours: t('Published run: the 95% confidence interval of the difference crossed zero.', '공개 실측: 두 방식 차이의 95% 신뢰구간이 0을 포함했습니다.'),
    }),
    'int8-quality': ranking({
      judge: t('Exact kNN results (reference)', 'Exact kNN 결과 (기준)'),
      configs: [t('Approximate kNN on the int8 field', 'int8 필드의 근사 kNN')],
      show: ['recall10'],
      hint: t('Use the exact kNN result as the reference list, then score the int8 field against it.', 'Exact kNN 결과를 기준 목록으로 넣고, int8 필드 결과가 얼마나 겹치는지 봅니다.'),
      steps: [
        [t('Exact kNN reference', 'Exact kNN 기준'), `GET <index>/_search?filter_path=hits.hits._id
{
  "size": 10,
  "query": {
    "script_score": {
      "query": { "match_all": {} },
      "script": { "source": "cosineSimilarity(params.v, '<float field>') + 1.0", "params": { "v": [/* … */] } }
    }
  }
}`],
        [t('int8 field', 'int8 필드'), `GET <index>/_search?filter_path=hits.hits._id
{
  "knn": { "field": "<int8 field>", "query_vector": [/* … */], "k": 10, "num_candidates": 100 }
}`],
      ],
      ours: t('Published run: overlap with exact kNN was within one point of the float field.', '공개 실측: Exact kNN과의 겹침이 float 필드와 1%p 이내로 같았습니다.'),
    }),
    'int8-disk': {
      kind: 'disk',
      inputs: [
        { id: 'du', label: t('Response of _disk_usage', '_disk_usage 응답'), rows: 5, placeholder: '{ "my-index": { "fields": { "vec": { "knn_vectors_in_bytes": … } } } }' },
        { id: 'n', label: t('Number of vectors', '벡터 수'), placeholder: '5183' },
        { id: 'd', label: t('Dimensions', '차원'), placeholder: '384' },
      ],
      steps: [[t('Per-field disk usage (resource-heavy, run on one index)', '필드별 디스크 사용량 (부하가 크니 index 하나에만)'), 'POST <index>/_disk_usage?run_expensive_tasks=true']],
      run(v) {
        const d = json(v.du);
        const n = num(v.n, t('Number of vectors', '벡터 수')),
          dim = num(v.d, t('Dimensions', '차원'));
        const rows = [];
        for (const [idx, body] of Object.entries(d || {})) {
          if (idx.startsWith('_') || !body?.fields) continue;
          for (const [f, s] of Object.entries(body.fields)) if (s?.knn_vectors_in_bytes) rows.push([idx + ' · ' + f, s.knn_vectors_in_bytes]);
        }
        if (!rows.length) throw new Error(t('No field with knn_vectors_in_bytes in that response.', '응답에 knn_vectors_in_bytes가 있는 필드가 없습니다.'));
        const f32 = n * dim * 4,
          i8 = n * dim;
        return {
          table: {
            head: [t('Field', '필드'), t('Vector bytes', '벡터 크기'), t('vs float32 only', 'float32만일 때 대비')],
            rows: rows.map(([f, b]) => [f, fmt(b / 1e6, 1) + ' MB', pct(b / f32, 0)]),
          },
          lines: [
            t(`For reference, ${fmt(n)} × ${fmt(dim)} dimensions is ${fmt(f32 / 1e6, 1)} MB as float32 and ${fmt(i8 / 1e6, 1)} MB as one byte per dimension.`, `참고로 ${fmt(n)}개 × ${fmt(dim)}차원은 float32로 ${fmt(f32 / 1e6, 1)} MB, 차원당 1바이트로 ${fmt(i8 / 1e6, 1)} MB입니다.`),
            t('Near or above 100% means the original vectors are still on disk next to the quantized copy, as in the published run.', '100% 근처나 그 이상이면 공개 실측처럼 원본 벡터가 양자화 사본과 함께 디스크에 남아 있는 것입니다.'),
            t('Since 9.4, semantic_text stores float vectors as bfloat16 by default, two bytes per dimension.', '9.4부터 semantic_text는 float 벡터를 기본으로 bfloat16(차원당 2바이트)으로 저장합니다.'),
          ],
          tone: 'info',
        };
      },
    },
    'post-filter': ranking({
      judge: t('Exact top 10 within the filter (reference)', '필터 안의 Exact 상위 10개 (기준)'),
      configs: [t('Filter inside knn', 'knn 안의 filter'), t('post_filter after knn', 'knn 뒤 post_filter')],
      show: ['recall10'],
      hint: listHint,
      steps: [
        [t('Filter inside knn', 'knn 안에서 필터'), `GET <index>/_search?filter_path=hits.hits._id
{
  "knn": { "field": "<vector field>", "query_vector": [/* … */], "k": 10, "num_candidates": 100,
           "filter": { "term": { "<field>": "<value>" } } }
}`],
        [t('Filter after knn', 'knn 뒤에 필터'), `GET <index>/_search?filter_path=hits.hits._id
{
  "knn": { "field": "<vector field>", "query_vector": [/* … */], "k": 10, "num_candidates": 100 },
  "post_filter": { "term": { "<field>": "<value>" } }
}`],
      ],
      ours: t('Published run: the filter inside knn matched all of the filtered exact top 10, post_filter about half.', '공개 실측: knn 안의 필터는 필터를 건 Exact 상위 10개와 모두 일치했고, post_filter는 절반 정도만 일치했습니다.'),
    }),
    'model-swap': {
      kind: 'model',
      inputs: [
        { id: 'map', label: t('Response of GET <index>/_mapping', 'GET <index>/_mapping 응답'), rows: 5 },
        { id: 'inf', label: t('Response of GET _inference', 'GET _inference 응답'), rows: 5 },
      ],
      steps: [
        [t('Which endpoints each semantic_text field uses', 'semantic_text 필드가 쓰는 endpoint'), 'GET <index>/_mapping'],
        [t('Which model each endpoint calls', 'endpoint마다 호출하는 모델'), 'GET _inference'],
      ],
      run(v) {
        const map = json(v.map),
          inf = json(v.inf);
        const fields = [];
        const walk = (props, path) => {
          for (const [k, f] of Object.entries(props || {})) {
            if (f?.type === 'semantic_text') fields.push([path + k, f.inference_id, f.search_inference_id]);
            if (f?.properties) walk(f.properties, path + k + '.');
          }
        };
        for (const body of Object.values(map || {})) walk(body?.mappings?.properties, '');
        if (!fields.length) throw new Error(t('No semantic_text field in that mapping.', '매핑에 semantic_text 필드가 없습니다.'));
        const model = (id) => {
          const e = (inf?.endpoints || []).find((x) => x.inference_id === id);
          return e ? e.service_settings?.model_id || e.service_settings?.model || e.service : null;
        };
        const lines = [];
        let warn = false;
        for (const [f, ix, sx] of fields) {
          const a = ix ? model(ix) : null;
          if (!sx) {
            lines.push(t(`${f}: index and search both use ${ix || 'the default endpoint'}${a ? ` (${a})` : ''}.`, `${f}: 색인과 검색 모두 ${ix || '기본 endpoint'}${a ? `(${a})` : ''}를 씁니다.`));
            continue;
          }
          const b = model(sx);
          if (a && b && a !== b) {
            warn = true;
            lines.push(t(`${f}: documents use ${a}, queries use ${b}. In the published run, mixing models with the same dimensions gave no error and broke the ranking.`, `${f}: 문서는 ${a}, 질의는 ${b}를 씁니다. 공개 실측에서 차원이 같은 다른 모델을 섞자 오류 없이 순위가 무너졌습니다.`));
          } else
            lines.push(t(`${f}: separate search endpoint ${sx}${b ? ` (${b})` : ''}. ${a && b ? 'Same model as indexing.' : 'Check that it calls the same model as indexing.'}`, `${f}: 검색용 endpoint ${sx}${b ? `(${b})` : ''}를 따로 씁니다. ${a && b ? '색인과 같은 모델입니다.' : '색인과 같은 모델인지 확인하세요.'}`));
        }
        return { lines, tone: warn ? 'warn' : 'info' };
      },
    },
    'synonym-live': {
      kind: 'cache',
      inputs: [
        { id: 'a', label: t('Count from your usual request', '평소 요청의 건수'), placeholder: '0' },
        { id: 'b', label: t('Count with request_cache=false', 'request_cache=false 건수'), placeholder: '1' },
      ],
      steps: [
        [t('Your usual size: 0 request', '평소의 size 0 요청'), `GET <index>/_search?filter_path=hits.total
{ "size": 0, "track_total_hits": true, "query": { "match": { "<field>": "<new synonym>" } } }`],
        [t('Same request without the cache', '같은 요청, 캐시 없이'), `GET <index>/_search?request_cache=false&filter_path=hits.total
{ "size": 0, "track_total_hits": true, "query": { "match": { "<field>": "<new synonym>" } } }`],
      ],
      run(v) {
        const a = num(v.a, t('usual count', '평소 건수')),
          b = num(v.b, 'request_cache=false');
        return a === b
          ? { lines: [t('Both counts match. The cache is not holding an older result for this request.', '두 건수가 같습니다. 이 요청에는 캐시에 남은 이전 결과가 없습니다.')], tone: 'good' }
          : {
              lines: [
                t(`The usual request says ${fmt(a)}, the uncached one ${fmt(b)}. The request cache is returning a result from before the synonym change.`, `평소 요청은 ${fmt(a)}건, 캐시를 거치지 않은 요청은 ${fmt(b)}건입니다. request cache가 동의어 변경 전 결과를 돌려주고 있습니다.`),
                t('Clear it for that index: POST <index>/_cache/clear?request=true', '그 index의 캐시를 지우세요: POST <index>/_cache/clear?request=true'),
              ],
              tone: 'warn',
            };
      },
    },
    'synonym-strict': {
      kind: 'settings',
      inputs: [{ id: 's', label: t('Response of GET <index>/_settings', 'GET <index>/_settings 응답'), rows: 5 }],
      steps: [[t('Synonym filters of the index', 'index의 동의어 필터'), 'GET <index>/_settings?filter_path=**.analysis.filter']],
      run(v) {
        const d = json(v.s);
        const found = [];
        for (const [idx, body] of Object.entries(d || {})) {
          const filters = body?.settings?.index?.analysis?.filter || {};
          for (const [name, f] of Object.entries(filters))
            if (/synonym/.test(f?.type || '')) found.push([idx, name, f]);
        }
        if (!found.length) throw new Error(t('No synonym filter in those settings.', '설정에 동의어 필터가 없습니다.'));
        const lines = found.map(([idx, name, f]) => {
          const updateable = String(f.updateable) === 'true';
          const lenient = f.lenient == null ? updateable : String(f.lenient) === 'true';
          const src = f.synonyms_set ? `synonyms_set ${f.synonyms_set}` : t('inline or file rules', 'inline 또는 파일 rule');
          return lenient
            ? t(`${idx} · ${name} (${src}): lenient is effectively true. A rule the analyzer cannot handle is skipped without an error, so test the must-match queries after each reload.`, `${idx} · ${name}(${src}): lenient가 사실상 true입니다. 처리할 수 없는 rule은 오류 없이 빠지므로 reload 뒤 꼭 찾아야 하는 검색어를 확인하세요.`)
            : t(`${idx} · ${name} (${src}): lenient is false. In the published 9.5.7 run, a bad rule was still stored and the index could not reopen until it was removed.`, `${idx} · ${name}(${src}): lenient가 false입니다. 공개된 9.5.7 실측에서는 잘못된 rule도 저장됐고, 그 rule을 지울 때까지 index를 다시 열 수 없었습니다.`);
        });
        lines.push(t('If lenient is not set, it follows updateable.', 'lenient를 따로 정하지 않으면 updateable 값을 따릅니다.'));
        return { lines, tone: 'info' };
      },
    },
    'nori-modes': {
      kind: 'analyze',
      inputs: [
        { id: 'discard', label: t('Response for discard', 'discard 응답'), rows: 3 },
        { id: 'mixed', label: t('Response for mixed', 'mixed 응답'), rows: 3 },
        { id: 'none', label: t('Response for none', 'none 응답'), rows: 3 },
      ],
      word: true,
      steps: ['discard', 'mixed', 'none'].map((mode) => [
        mode,
        `GET _analyze?filter_path=tokens.token,tokens.position
{
  "tokenizer": { "type": "nori_tokenizer", "decompound_mode": "${mode}" },
  "text": "<word>"
}`,
      ]),
      run(v) {
        const modes = ['discard', 'mixed', 'none'];
        const toks = {};
        for (const m of modes) {
          const d = json(v[m]);
          if (!d?.tokens) throw new Error(t(`No tokens in the ${m} response.`, `${m} 응답에 tokens가 없습니다.`));
          toks[m] = d.tokens.map((x) => x.token);
        }
        const same = modes.every((m) => toks[m].join('|') === toks.discard.join('|'));
        return {
          table: { head: ['decompound_mode', t('Tokens', '토큰')], rows: modes.map((m) => [m, toks[m].join(' · ')]) },
          lines: same
            ? [t('All three modes give the same tokens for this word.', '세 모드가 이 단어에 같은 토큰을 냅니다.')]
            : [
                t('The modes split this word differently. Search on the parts and phrase search can return different counts, as in the published run.', '모드마다 이 단어를 다르게 나눕니다. 공개 실측처럼 부분어 검색과 구문 검색의 건수가 달라질 수 있습니다.'),
                t('This is the tokenizer alone; your analyzer may add part-of-speech filters.', '이 결과는 tokenizer만의 결과입니다. 실제 analyzer에는 품사 필터가 더해질 수 있습니다.'),
              ],
          tone: same ? 'good' : 'info',
        };
      },
    },
    'nori-enough': ranking({
      configs: [t('Nori keyword search', 'Nori 키워드 검색'), t('Hybrid search', '하이브리드 검색')],
      hint: listHint,
      steps: [
        ['Nori', searchIds(matchBody)],
        [t('Hybrid', '하이브리드'), searchIds(rrfBody)],
      ],
      ours: t('Published run: Nori alone put the right article in the top 5 for fewer tickets than vector or hybrid search.', '공개 실측: Nori만 쓴 검색은 벡터나 하이브리드보다 상위 5개 안에 맞는 안내문을 넣은 문의가 적었습니다.'),
    }),
    'no-space': ranking({
      configs: [t('Questions as written', '원래 질문'), t('Same questions without spaces', '공백을 뺀 질문')],
      hint: t('Run the same search twice per question, once as typed and once with the spaces removed.', '질문마다 원래 문장과 공백을 뺀 문장으로 두 번 검색하세요.'),
      steps: [[t('Search', '검색'), searchIds(matchBody)]],
      ours: t('Published run: removing spaces did not collapse Nori results.', '공개 실측: 공백을 빼도 Nori 결과가 무너지지 않았습니다.'),
    }),
    'bigger-model': ranking({
      configs: [t('Smaller embedding model', '작은 임베딩 모델'), t('Larger embedding model', '큰 임베딩 모델')],
      hint: listHint,
      steps: [[t('Vector search on each model’s index', '모델별 index에서 벡터 검색'), searchIds(`{
  "knn": { "field": "<vector field>", "query_vector_builder": { "text_embedding": { "model_id": "<inference id>", "model_text": "<query text>" } }, "k": 10, "num_candidates": 100 }
}`)]],
      ours: t('Published run: which model led depended on how many results you read.', '공개 실측: 몇 개를 읽느냐에 따라 앞서는 모델이 달랐습니다.'),
    }),
    retry: {
      kind: 'counts',
      inputs: [
        { id: 'n', label: t('Questions', '질문 수'), placeholder: '30' },
        { id: 'a', label: t('Correct without retry', '재검색 없이 맞힌 수'), placeholder: '18' },
        { id: 'b', label: t('Correct with retry', '재검색으로 맞힌 수'), placeholder: '26' },
        { id: 'c', label: t('Extra model calls from retry', '재검색으로 늘어난 모델 호출'), placeholder: '14' },
      ],
      steps: [],
      hint: t('Use the same questions and the same grading for both runs.', '두 실행에 같은 질문과 같은 채점 기준을 쓰세요.'),
      run(v) {
        const n = num(v.n, t('Questions', '질문 수')),
          a = num(v.a, t('without retry', '재검색 없이')),
          b = num(v.b, t('with retry', '재검색으로')),
          c = v.c ? num(v.c, t('extra calls', '늘어난 호출')) : null;
        return {
          lines: [
            t(`${fmt(a)} → ${fmt(b)} of ${fmt(n)} correct (${b - a >= 0 ? '+' : ''}${fmt(b - a)}).`, `${fmt(n)}개 중 ${fmt(a)}개 → ${fmt(b)}개 (${b - a >= 0 ? '+' : ''}${fmt(b - a)}).`),
            ...(c != null && b > a ? [t(`${fmt(c / (b - a), 1)} extra model calls per question gained.`, `더 맞힌 질문 하나당 모델 호출 ${fmt(c / (b - a), 1)}번이 늘었습니다.`)] : []),
            ...(n < SMALL ? [t('A small set: one or two questions move the result.', '표본이 작아 질문 한두 개로도 결과가 바뀝니다.')] : []),
            t('Before keeping the retry, try a better first search (for example hybrid) on the same questions.', '재검색을 두기 전에 같은 질문으로 첫 검색을 하이브리드로 바꿨을 때와 비교하세요.'),
          ],
          tone: 'info',
        };
      },
    },
    'more-context': {
      kind: 'counts',
      inputs: [
        { id: 'n', label: t('Questions', '질문 수'), placeholder: '8' },
        { id: 'a', label: t('Correct with fewer passages', '근거를 적게 넘겼을 때 맞힌 수'), placeholder: '6' },
        { id: 'b', label: t('Correct with more passages', '근거를 많이 넘겼을 때 맞힌 수'), placeholder: '6' },
      ],
      steps: [],
      hint: t('Keep the model, prompt and questions the same and change only how many passages you pass.', '모델, 프롬프트, 질문은 그대로 두고 넘기는 근거 수만 바꾸세요.'),
      run(v) {
        const n = num(v.n, t('Questions', '질문 수')),
          a = num(v.a, t('fewer', '적게')),
          b = num(v.b, t('more', '많이'));
        return {
          lines: [
            t(`${fmt(a)} → ${fmt(b)} of ${fmt(n)} correct.`, `${fmt(n)}개 중 ${fmt(a)}개 → ${fmt(b)}개.`),
            b <= a
              ? t('More passages did not add correct answers here.', '여기서는 근거를 늘려도 맞힌 답이 늘지 않았습니다.')
              : t('More passages helped here. Check the token cost before keeping it.', '여기서는 근거를 늘리자 나아졌습니다. 늘어난 토큰 비용도 함께 보세요.'),
            ...(n < SMALL ? [t('A small set: repeat with more questions before deciding.', '표본이 작습니다. 질문을 늘려 다시 확인한 뒤 정하세요.')] : []),
          ],
          tone: 'info',
        };
      },
    },
    'ack-complete': {
      kind: 'counts',
      inputs: [
        { id: 'sent', label: t('Sent by the source', '송신 측 건수'), placeholder: '64000' },
        { id: 'acked', label: t('Acknowledged by the output (Filebeat acked)', '출력에서 확인 응답한 건수 (Filebeat acked)'), placeholder: '38520' },
        { id: 'stored', label: t('Stored in Elasticsearch', 'Elasticsearch 저장 건수'), placeholder: '38520' },
      ],
      steps: [[t('Stored documents in the same time range', '같은 시간 구간의 저장 건수'), `GET <index>/_count
{ "query": { "range": { "@timestamp": { "gte": "<start>", "lt": "<end>" } } } }`]],
      hint: t('Take the sent count from the sender (device counters or sequence numbers) for the same window.', '송신 건수는 같은 구간의 장비 카운터나 순번에서 가져오세요.'),
      run(v) {
        const sent = num(v.sent, t('sent', '송신')),
          acked = num(v.acked, 'acked'),
          stored = num(v.stored, t('stored', '저장'));
        return {
          lines: [
            t(`Output ACK covers ${pct(acked / Math.max(stored, 1))} of what was stored, but only ${pct(stored / sent)} of what was sent.`, `출력 ACK는 저장 건수 대비 ${pct(acked / Math.max(stored, 1))}이지만, 송신 대비 저장은 ${pct(stored / sent)}입니다.`),
            sent > stored
              ? t(`${fmt(sent - stored)} events never reached storage. ACK only counts what the shipper received, so look before the shipper.`, `${fmt(sent - stored)}건이 저장되지 않았습니다. ACK는 수집기가 받은 것만 세므로 수집기 앞 구간을 확인하세요.`)
              : t('Sent and stored match for this window.', '이 구간에서는 송신과 저장 건수가 같습니다.'),
          ],
          tone: sent > stored ? 'warn' : 'good',
        };
      },
    },
    'udp-buffer': {
      kind: 'counts',
      inputs: [
        { id: 'sent', label: t('Sent', '송신 건수'), placeholder: '64000' },
        { id: 'stored', label: t('Stored', '저장 건수'), placeholder: '51706' },
        { id: 'before', label: t('UdpRcvbufErrors before', '시작 전 UdpRcvbufErrors'), placeholder: '0' },
        { id: 'after', label: t('UdpRcvbufErrors after', '끝난 뒤 UdpRcvbufErrors'), placeholder: '12294' },
      ],
      steps: [[t('Kernel receive-buffer errors, before and after the test', '시험 전후 커널 수신 버퍼 오류'), 'nstat -az UdpRcvbufErrors']],
      hint: t('This counter covers every UDP socket in the network namespace.', '이 카운터는 같은 네트워크 namespace의 모든 UDP 소켓을 합산합니다.'),
      run(v) {
        const sent = num(v.sent, t('sent', '송신')),
          stored = num(v.stored, t('stored', '저장')),
          drops = num(v.after, 'after') - num(v.before, 'before');
        const missing = sent - stored;
        const close = missing > 0 && Math.abs(drops - missing) <= Math.max(1, missing * 0.02);
        return {
          lines: [
            t(`${fmt(missing)} missing, ${fmt(drops)} kernel receive-buffer errors.`, `누락 ${fmt(missing)}건, 커널 수신 버퍼 오류 ${fmt(drops)}건입니다.`),
            close
              ? t('They match: the socket dropped them. A larger buffer may help, but in the published runs the same buffer lost different amounts between runs, so compare with the processing queue too.', '두 값이 일치합니다. 소켓에서 버려진 것입니다. 버퍼를 키우면 줄 수 있지만, 공개 실측에서는 같은 버퍼로도 회차마다 누락이 달랐으니 처리 대기열도 함께 보세요.')
              : t('They do not match, so not all losses happened at the socket. Hold the buffer change and check the other hops first.', '두 값이 다르므로 누락이 모두 소켓에서 생긴 것은 아닙니다. 버퍼 조정은 미루고 다른 구간부터 확인하세요.'),
          ],
          tone: close ? 'info' : 'warn',
        };
      },
    },
    'failure-store': {
      kind: 'counts',
      inputs: [
        { id: 'old', label: t('Failures before the fix', '수정 전 실패 문서 수'), placeholder: '60' },
        { id: 'new', label: t('Failures after the fix', '수정 뒤 새 실패 문서 수'), placeholder: '0' },
        { id: 'created', label: t('Reindex created', '재처리 created'), placeholder: '60' },
        { id: 'total', label: t('Reindex total', '재처리 total'), placeholder: '60' },
      ],
      steps: [
        [t('Failures before the fix', '수정 전 실패'), `GET <data stream>::failures/_count
{ "query": { "range": { "@timestamp": { "lt": "<fix time>" } } } }`],
        [t('New failures after the fix', '수정 뒤 새 실패'), `GET <data stream>::failures/_count
{ "query": { "range": { "@timestamp": { "gte": "<fix time>" } } } }`],
      ],
      hint: t('Reading the failure store needs the read_failure_store privilege.', '실패 문서를 읽으려면 read_failure_store 권한이 필요합니다.'),
      run(v) {
        const old = num(v.old, t('before', '수정 전')),
          neu = num(v.new, t('after', '수정 뒤')),
          created = num(v.created, 'created'),
          total = num(v.total, 'total');
        const done = total > 0 && created === total;
        return {
          lines: [
            t(`Reprocessing created ${fmt(created)} of ${fmt(total)}. ${fmt(neu)} new failures since the fix.`, `재처리 ${fmt(total)}건 중 ${fmt(created)}건이 생성됐고, 수정 뒤 새 실패는 ${fmt(neu)}건입니다.`),
            t(`The ${fmt(old)} older failure documents stay until retention removes them; they do not mean recovery is unfinished.`, `수정 전 실패 문서 ${fmt(old)}건은 보존 기간이 끝날 때까지 남습니다. 남아 있다고 복구가 안 된 것은 아닙니다.`),
            done && neu === 0
              ? t('By reprocessing result and new failures, this looks recovered.', '재처리 결과와 새 실패 기준으로는 복구된 상태입니다.')
              : t('Recovery is not confirmed yet: check the reprocessing errors or the new failures.', '아직 복구를 확인할 수 없습니다. 재처리 오류나 새 실패를 확인하세요.'),
          ],
          tone: done && neu === 0 ? 'good' : 'warn',
        };
      },
    },
    'mw-scope': {
      kind: 'window',
      inputs: [{ id: 'mw', label: t('Response of the maintenance window API', 'maintenance window API 응답'), rows: 5 }],
      steps: [[t('One maintenance window, in Kibana Dev Tools', 'maintenance window 하나 조회 (Kibana Dev Tools)'), 'GET kbn:/api/maintenance_window/<id>']],
      run(v) {
        const d = json(v.mw);
        if (!d || typeof d !== 'object' || !('title' in d || 'schedule' in d || 'scope' in d))
          throw new Error(t('That does not look like a maintenance window response.', 'maintenance window 응답이 아닌 것 같습니다.'));
        const s = d.scope;
        const v1 = s?.alerting ? s.alerting.enabled !== false : true;
        const v2 = s?.alerting_v2 ? s.alerting_v2.enabled !== false : false;
        const lines = [
          d.enabled === false ? t('This window is disabled, so it suppresses nothing.', '이 window는 꺼져 있어 아무 알림도 억제하지 않습니다.') : null,
          v2
            ? t(`Universal Alerting (alerting_v2) is in scope${s.alerting_v2.query?.kql ? `, filtered by: ${s.alerting_v2.query.kql}` : ''}. In the published run this suppressed alerts inside the window, but an evaluation that started just before the window still sent.`, `Universal Alerting(alerting_v2)이 scope에 들어 있습니다${s.alerting_v2.query?.kql ? `(필터: ${s.alerting_v2.query.kql})` : ''}. 공개 실측에서는 구간 안의 알림이 억제됐지만, 시작 직전에 시작한 평가는 그대로 발송됐습니다.`)
            : t('alerting_v2 is not in scope. Universal Alerting notifications are not suppressed by this window; in the published run all of them went out.', 'scope에 alerting_v2가 없습니다. 이 window는 Universal Alerting 알림을 억제하지 않습니다. 공개 실측에서는 모두 발송됐습니다.'),
          v1
            ? t(`Classic alerting rules are in scope${s?.alerting?.query?.kql ? `, filtered by: ${s.alerting.query.kql}` : ''}.`, `Classic 알림 규칙은 scope에 들어 있습니다${s?.alerting?.query?.kql ? `(필터: ${s.alerting.query.kql})` : ''}.`)
            : t('Classic alerting rules are not in scope.', 'Classic 알림 규칙은 scope에 없습니다.'),
        ].filter(Boolean);
        return { lines, tone: v2 ? 'info' : 'warn' };
      },
    },
  };
  return checks;
};
