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
      throw new Error(t(`Enter a number for “${label}”.`, `“${label}”에 숫자를 입력해 주세요.`));
    return v;
  };
  // "q1: a, b, c" per line. Blank lines and lines starting with # are skipped.
  const lists = (s, label) => {
    const out = new Map();
    for (const raw of String(s || '').split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const at = line.indexOf(':');
      if (at < 1) throw new Error(t(`Each line in “${label}” needs “query: id1, id2”.`, `“${label}”의 각 줄은 “쿼리: id1, id2” 형식이어야 합니다.`));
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
  const judgeLabel = t('Correct IDs per query', '쿼리별 정답 ID');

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
      if (!qs.length) throw new Error(t('No query appears in every box. Use the same query names.', '모든 칸에 공통으로 있는 쿼리가 없습니다. 쿼리 이름을 똑같이 맞춰 주세요.'));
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
        t(`${qs.length} queries scored in every box.`, `모든 칸에 있는 쿼리 ${qs.length}개를 평가했습니다.`),
        ...(qs.length < SMALL
          ? [t(`Fewer than ${SMALL} queries: read this as a few cases, not a rule.`, `쿼리가 ${SMALL}개 미만입니다. 일반적인 결론이 아니라 몇 가지 사례로 봐 주세요.`)]
          : []),
        ...(runs.length > 1 ? [t(`${changed} queries changed nDCG@10 between the first two setups.`, `첫 두 구성 사이에서 nDCG@10이 달라진 쿼리는 ${changed}개입니다.`)] : []),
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
    '쿼리마다 요청을 실행하고, 반환된 ID를 순서대로 쿼리당 한 줄씩 적으세요.',
  );

  const checks = {
    'rerank-depth': ranking({
      configs: [t('Reranking the top 30', '상위 30개 rerank'), t('Reranking the top 50', '상위 50개 rerank')],
      hint: listHint,
      steps: [
        [t('Rerank the top 30', '상위 30개 rerank'), searchIds(rerankBody(30))],
        [t('Same, with the top 50', '같은 요청, 상위 50개'), searchIds(rerankBody(50))],
      ],
      ours: t('Published run: going from 30 to 50 candidates lowered nDCG@10 slightly and nearly doubled p95.', '공개된 측정 결과: 후보를 30개에서 50개로 늘리자 nDCG@10은 조금 떨어지고 p95는 두 배 가까이 늘었습니다.'),
    }),
    'rerank-rescue': {
      kind: 'candidates',
      inputs: [
        { id: 'rel', label: judgeLabel, rows: 4, placeholder: 'q1: doc-3\nq2: doc-8' },
        { id: 'c0', label: t('First-stage candidates the reranker sees', 'reranker가 받는 1차 검색 후보'), rows: 4, placeholder: 'q1: doc-17, doc-4, doc-3\nq2: doc-1, doc-9' },
      ],
      steps: [[t('First stage only, as many results as the rerank window', '1차 검색만, rank_window_size만큼'), searchIds(matchBody.replace('"size": 10', '"size": 30'))]],
      hint: t('Set size to your rank_window_size.', 'size는 사용 중인 rank_window_size와 같은 값으로 두세요.'),
      run(v) {
        const rel = lists(v.rel, judgeLabel),
          cand = lists(v.c0, t('candidates', '후보'));
        const qs = [...rel.keys()].filter((q) => cand.has(q));
        if (!qs.length) throw new Error(t('Use the same query names in both boxes.', '두 칸의 쿼리 이름을 똑같이 맞춰 주세요.'));
        const lost = qs.filter((q) => !rel.get(q).some((id) => cand.get(q).includes(id)));
        return {
          lines: [
            t(`${lost.length} of ${qs.length} queries have no correct document among the candidates. A reranker only reorders what it receives, so it cannot bring these back.`, `쿼리 ${qs.length}개 중 ${lost.length}개는 후보 안에 정답 문서가 없습니다. reranker는 받은 후보의 순서만 바꾸므로 이 쿼리들의 정답은 찾을 수 없습니다.`),
            ...(lost.length ? [t(`Queries to look at: ${lost.slice(0, 8).join(', ')}`, `확인할 쿼리: ${lost.slice(0, 8).join(', ')}`)] : []),
            ...(qs.length < SMALL ? [t('A small set: read it as a few cases.', '표본이 작습니다. 몇 가지 사례로 봐 주세요.')] : []),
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
      ours: t('Published run: hybrid was ahead on average, but below the better single method on 65 of 300 queries.', '공개된 측정 결과: 하이브리드가 평균으로는 앞섰지만, 쿼리 300개 중 65개에서는 둘 중 나은 쪽보다 낮았습니다.'),
    }),
    deadline: {
      kind: 'latency',
      inputs: [
        { id: 'took', label: t('took values in ms, one per search', '검색별 took 값(ms)'), rows: 4, placeholder: '12 15 9 48 22 13' },
        { id: 'budget', label: t('Budget in ms', '목표 응답 시간(ms)'), placeholder: '50' },
      ],
      steps: [[t('Read took from each response', '응답별 took 확인'), `GET <index>/_search?filter_path=took\n${matchBody}`]],
      hint: t('took is the time Elasticsearch spent; your app adds network and its own work on top.', 'took은 Elasticsearch 내부 처리 시간입니다. 애플리케이션에서 보는 응답 시간에는 네트워크와 애플리케이션 처리 시간이 더해집니다.'),
      run(v) {
        const xs = numbers(v.took);
        if (xs.length < 2) throw new Error(t('Paste at least two took values.', 'took 값을 두 개 이상 입력해 주세요.'));
        const budget = num(v.budget, t('Budget', '목표 응답 시간'));
        const over = xs.filter((x) => x > budget).length;
        return {
          lines: [
            t(`${xs.length} searches. Median ${fmt(quantile(xs, 0.5))} ms, p95 ${fmt(quantile(xs, 0.95))} ms.`, `검색 ${xs.length}건의 중앙값은 ${fmt(quantile(xs, 0.5))} ms, p95는 ${fmt(quantile(xs, 0.95))} ms입니다.`),
            t(`${over} of ${xs.length} (${pct(over / xs.length)}) went over ${fmt(budget)} ms.`, `${xs.length}건 중 ${over}건(${pct(over / xs.length)})이 ${fmt(budget)} ms를 넘었습니다.`),
            ...(xs.length < 100 ? [t('Under 100 searches, p95 is close to the slowest few.', '100건 미만이면 p95는 사실상 가장 느린 몇 건의 값입니다.')] : []),
          ],
          tone: quantile(xs, 0.95) > budget ? 'warn' : 'good',
        };
      },
    },
    'rerank-all': ranking({
      configs: [t('Rerank every query', '모든 쿼리 rerank'), t('Rerank only when needed', '필요할 때만 rerank')],
      hint: listHint,
      steps: [[t('Always rerank', '항상 rerank'), searchIds(rerankBody(10))]],
      ours: t('Published replay: reranking every query scored below reranking only when the keyword and vector top results differed.', '공개된 재계산 결과: 모든 쿼리를 rerank한 경우가 키워드와 벡터 검색의 1위가 다를 때만 rerank한 경우보다 낮았습니다.'),
    }),
    'basic-hybrid': {
      kind: 'license',
      inputs: [{ id: 'lic', label: t('Response of GET _license', 'GET _license 응답'), rows: 5, placeholder: '{ "license": { "type": "basic", ... } }' }],
      steps: [
        [t('Which license is active', '적용된 라이선스 확인'), 'GET _license?filter_path=license.type,license.status'],
        [t('Query and kNN in one request, works on Basic in the published run', '한 요청에 query와 kNN 함께 사용 (공개된 측정 결과에서 Basic에서도 동작)'), `GET <index>/_search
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
                t('License: basic. In the published 9.6.0 run, the built-in RRF and Linear retrievers returned 403 on Basic, while query plus knn and _msearch returned 200.', '라이선스: basic. 공개된 9.6.0 측정 결과에서 Basic의 내장 RRF·Linear retriever는 403을, query + knn과 _msearch는 200을 반환했습니다.'),
                t('Fetch both lists and merge them in your application, normalizing scores first.', '두 결과를 받아 점수를 정규화한 뒤 애플리케이션에서 합치세요.'),
              ]
            : [
                t(`License: ${type}. The subscription pages list RRF as an Enterprise feature. Run one RRF request to see what your cluster returns.`, `라이선스: ${type}. 구독 안내 페이지에는 RRF가 Enterprise 기능으로 나와 있습니다. RRF 요청을 한 번 실행해 실제 응답을 확인하세요.`),
              ],
          tone: 'info',
        };
      },
    },
    'tie-order': {
      kind: 'order',
      inputs: [
        { id: 'a', label: t('Order from your app', '애플리케이션에서 계산한 순서'), rows: 2, placeholder: 'doc-4, doc-9, doc-1' },
        { id: 'b', label: t('Order from Elasticsearch', 'Elasticsearch가 반환한 순서'), rows: 2, placeholder: 'doc-4, doc-1, doc-9' },
      ],
      steps: [[t('Same query, IDs and scores', '같은 쿼리의 ID와 점수'), `GET <index>/_search?filter_path=hits.hits._id,hits.hits._score\n${rrfBody}`]],
      run(v) {
        const split = (s) => String(s || '').split(/[,\s]+/).filter(Boolean);
        const a = split(v.a),
          b = split(v.b);
        if (!a.length || !b.length) throw new Error(t('Paste both orders.', '두 순서를 모두 입력해 주세요.'));
        const n = Math.min(a.length, b.length);
        const first = a.slice(0, n).findIndex((id, i) => id !== b[i]);
        const same = new Set(a.slice(0, n)).size === new Set(b.slice(0, n)).size && a.slice(0, n).every((id) => b.slice(0, n).includes(id));
        return {
          lines:
            first < 0
              ? [t(`The first ${n} positions are identical.`, `상위 ${n}개의 순서가 같습니다.`)]
              : [
                  t(`The orders first differ at position ${first + 1}.`, `${first + 1}번째부터 순서가 다릅니다.`),
                  same
                    ? t('Both lists hold the same documents. Check the scores at that position: equal scores can be ordered differently without either side being wrong.', '두 결과에 들어 있는 문서는 같습니다. 해당 위치의 점수를 확인하세요. 점수가 같다면 어느 쪽도 잘못되지 않았어도 순서가 다를 수 있습니다.')
                    : t('The lists hold different documents, so this is not only a tie. Compare the inputs each side used.', '두 결과에 들어 있는 문서가 달라서 동점만으로는 설명되지 않습니다. 양쪽이 입력으로 쓴 검색 결과를 비교하세요.'),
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
      ours: t('Published run: the 95% confidence interval of the difference crossed zero.', '공개된 측정 결과: 두 방식 차이의 95% 신뢰구간이 0을 포함했습니다.'),
    }),
    'int8-quality': ranking({
      judge: t('Exact kNN results (reference)', 'Exact kNN 결과 (기준)'),
      configs: [t('Approximate kNN on the int8 field', 'int8 필드의 근사 kNN')],
      show: ['recall10'],
      hint: t('Use the exact kNN result as the reference list, then score the int8 field against it.', 'Exact kNN 결과를 기준으로 넣고, int8 필드의 결과가 얼마나 겹치는지 확인합니다.'),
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
      ours: t('Published run: overlap with exact kNN was within one point of the float field.', '공개된 측정 결과: Exact kNN과의 겹침률이 float 필드와 1%p 이내로 비슷했습니다.'),
    }),
    'int8-disk': {
      kind: 'disk',
      inputs: [
        { id: 'du', label: t('Response of _disk_usage', '_disk_usage 응답'), rows: 5, placeholder: '{ "my-index": { "fields": { "vec": { "knn_vectors_in_bytes": … } } } }' },
        { id: 'n', label: t('Number of vectors', '벡터 수'), placeholder: '5183' },
        { id: 'd', label: t('Dimensions', '차원'), placeholder: '384' },
      ],
      steps: [[t('Per-field disk usage (resource-heavy, run on one index)', '필드별 디스크 사용량 (부하가 크므로 인덱스 하나에만 실행)'), 'POST <index>/_disk_usage?run_expensive_tasks=true']],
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
            head: [t('Field', '필드'), t('Vector bytes', '벡터 크기'), t('vs float32 only', 'float32만 저장할 때 대비')],
            rows: rows.map(([f, b]) => [f, fmt(b / 1e6, 1) + ' MB', pct(b / f32, 0)]),
          },
          lines: [
            t(`For reference, ${fmt(n)} × ${fmt(dim)} dimensions is ${fmt(f32 / 1e6, 1)} MB as float32 and ${fmt(i8 / 1e6, 1)} MB as one byte per dimension.`, `참고로 ${fmt(n)}개 × ${fmt(dim)}차원은 float32로 ${fmt(f32 / 1e6, 1)} MB, 차원당 1바이트로 ${fmt(i8 / 1e6, 1)} MB입니다.`),
            t('Near or above 100% means the original vectors are still on disk next to the quantized copy, as in the published run.', '100% 안팎이거나 그 이상이면, 공개된 측정 결과처럼 원본 벡터가 양자화 벡터와 함께 디스크에 저장돼 있다는 뜻입니다.'),
            t('Since 9.4, semantic_text stores float vectors as bfloat16 by default, two bytes per dimension.', '9.4부터 semantic_text는 float 벡터를 기본적으로 bfloat16(차원당 2바이트)으로 저장합니다.'),
          ],
          tone: 'info',
        };
      },
    },
    'post-filter': ranking({
      judge: t('Exact top 10 within the filter (reference)', '필터를 건 Exact kNN 상위 10개 (기준)'),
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
      ours: t('Published run: the filter inside knn matched all of the filtered exact top 10, post_filter about half.', '공개된 측정 결과: knn 안의 필터는 필터를 건 Exact kNN 상위 10개와 모두 일치했고, post_filter는 절반 정도만 일치했습니다.'),
    }),
    'model-swap': {
      kind: 'model',
      inputs: [
        { id: 'map', label: t('Response of GET <index>/_mapping', 'GET <index>/_mapping 응답'), rows: 5 },
        { id: 'inf', label: t('Response of GET _inference', 'GET _inference 응답'), rows: 5 },
      ],
      steps: [
        [t('Which endpoints each semantic_text field uses', 'semantic_text 필드별 inference endpoint'), 'GET <index>/_mapping'],
        [t('Which model each endpoint calls', 'endpoint별 호출 모델'), 'GET _inference'],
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
        if (!fields.length) throw new Error(t('No semantic_text field in that mapping.', 'mapping에 semantic_text 필드가 없습니다.'));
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
            lines.push(t(`${f}: documents use ${a}, queries use ${b}. In the published run, mixing models with the same dimensions gave no error and broke the ranking.`, `${f}: 문서 색인에는 ${a}, 검색에는 ${b}를 씁니다. 공개된 측정 결과에서는 차원이 같은 다른 모델을 섞어 쓰자 오류 없이 검색 순위가 크게 나빠졌습니다.`));
          } else
            lines.push(t(`${f}: separate search endpoint ${sx}${b ? ` (${b})` : ''}. ${a && b ? 'Same model as indexing.' : 'Check that it calls the same model as indexing.'}`, `${f}: 검색용 endpoint ${sx}${b ? `(${b})` : ''}를 따로 씁니다. ${a && b ? '색인과 같은 모델입니다.' : '색인과 같은 모델인지 확인하세요.'}`));
        }
        return { lines, tone: warn ? 'warn' : 'info' };
      },
    },
    'synonym-live': {
      kind: 'cache',
      inputs: [
        { id: 'a', label: t('Count from your usual request', '평소 요청의 결과 건수'), placeholder: '0' },
        { id: 'b', label: t('Count with request_cache=false', 'request_cache=false 결과 건수'), placeholder: '1' },
      ],
      steps: [
        [t('Your usual size: 0 request', '평소의 size 0 요청'), `GET <index>/_search?filter_path=hits.total
{ "size": 0, "track_total_hits": true, "query": { "match": { "<field>": "<new synonym>" } } }`],
        [t('Same request without the cache', '같은 요청, 캐시 미사용'), `GET <index>/_search?request_cache=false&filter_path=hits.total
{ "size": 0, "track_total_hits": true, "query": { "match": { "<field>": "<new synonym>" } } }`],
      ],
      run(v) {
        const a = num(v.a, t('usual count', '평소 건수')),
          b = num(v.b, 'request_cache=false');
        return a === b
          ? { lines: [t('Both counts match. Compare document IDs too. Equal totals can hide different matches.', '건수가 같아도 검색된 문서는 다를 수 있습니다. 문서 ID도 비교하세요.')], tone: 'good' }
          : {
              lines: [
                t(`The usual request says ${fmt(a)}, the uncached one ${fmt(b)}. Repeat on unchanged data with an identical request body to check for a stale response.`, `평소 요청은 ${fmt(a)}건, 캐시를 거치지 않은 요청은 ${fmt(b)}건입니다. 데이터를 그대로 두고 같은 요청 본문으로 다시 비교해 이전 응답이 캐시에 남아 있는지 확인하세요.`),
                t('After analyzer reload, clear the request cache with POST <index>/_cache/clear?request=true', '분석기를 다시 로드한 뒤 POST <index>/_cache/clear?request=true로 요청 캐시를 비우세요.'),
              ],
              tone: 'warn',
            };
      },
    },
    'synonym-strict': {
      kind: 'settings',
      inputs: [{ id: 's', label: t('Response of GET <index>/_settings', 'GET <index>/_settings 응답'), rows: 5 }],
      steps: [[t('Synonym filters of the index', '인덱스의 동의어 필터'), 'GET <index>/_settings?filter_path=**.analysis.filter']],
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
          const src = f.synonyms_set ? `synonyms_set ${f.synonyms_set}` : t('inline or file rules', 'inline 또는 파일 규칙');
          return lenient
            ? t(`${idx} · ${name} (${src}): lenient is effectively true. A rule the analyzer cannot handle is skipped without an error, so test the must-match queries after each reload.`, `${idx} · ${name}(${src}): lenient가 사실상 true입니다. 처리할 수 없는 규칙은 오류 없이 빠지므로, reload 뒤에 반드시 검색돼야 하는 검색어를 확인하세요.`)
            : t(`${idx} · ${name} (${src}): lenient is false. In the published 9.5.7 run, a bad rule was still stored and the index could not reopen until it was removed.`, `${idx} · ${name}(${src}): lenient가 false입니다. 공개된 9.5.7 측정 결과에서는 잘못된 규칙도 저장됐고, 그 규칙을 지울 때까지 인덱스를 다시 열 수 없었습니다.`);
        });
        lines.push(t('If lenient is not set, it follows updateable.', 'lenient를 따로 설정하지 않으면 updateable 값을 따릅니다.'));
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
            ? [t('All three modes give the same tokens for this word.', '세 모드 모두 이 단어를 같은 토큰으로 나눕니다.')]
            : [
                t('The modes split this word differently. Search on the parts and phrase search can return different counts, as in the published run.', '모드마다 이 단어를 다르게 나눕니다. 공개된 측정 결과처럼 match 검색과 match_phrase 검색의 결과 건수가 달라질 수 있습니다.'),
                t('This is the tokenizer alone; your analyzer may add part-of-speech filters.', 'tokenizer만 적용한 결과입니다. 실제 analyzer에는 품사 필터 등이 추가될 수 있습니다.'),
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
      ours: t('Published run: Nori alone put the right article in the top 5 for fewer tickets than vector or hybrid search.', '공개된 측정 결과: 상위 5개 안에 정답 도움말 문서가 들어온 문의는 Nori만 쓴 검색이 벡터나 하이브리드 검색보다 적었습니다.'),
    }),
    'no-space': ranking({
      configs: [t('Questions as written', '원래 문의'), t('Same questions without spaces', '공백을 뺀 문의')],
      hint: t('Run the same search twice per question, once as typed and once with the spaces removed.', '문의마다 원래 문장과 공백을 뺀 문장으로 두 번 검색하세요.'),
      steps: [[t('Search', '검색'), searchIds(matchBody)]],
      ours: t('Published run: removing spaces did not collapse Nori results.', '공개된 측정 결과: 공백을 빼도 Nori 검색 결과가 크게 나빠지지 않았습니다.'),
    }),
    'bigger-model': ranking({
      configs: [t('Smaller embedding model', '작은 임베딩 모델'), t('Larger embedding model', '큰 임베딩 모델')],
      hint: listHint,
      steps: [[t('Vector search on each model’s index', '모델별 인덱스에서 벡터 검색'), searchIds(`{
  "knn": { "field": "<vector field>", "query_vector_builder": { "text_embedding": { "model_id": "<inference id>", "model_text": "<query text>" } }, "k": 10, "num_candidates": 100 }
}`)]],
      ours: t('Published run: which model led depended on how many results you read.', '공개된 측정 결과: 몇 개까지 보느냐에 따라 앞서는 모델이 달랐습니다.'),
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
            ...(c != null && b > a ? [t(`${fmt(c / (b - a), 1)} extra model calls per question gained.`, `더 맞힌 질문 하나당 모델 호출이 ${fmt(c / (b - a), 1)}번 늘었습니다.`)] : []),
            ...(n < SMALL ? [t('A small set: one or two questions move the result.', '표본이 작아서 질문 한두 개로도 결과가 바뀝니다.')] : []),
            t('Before keeping the retry, try a better first search (for example hybrid) on the same questions.', '재검색 단계를 넣기 전에, 같은 질문으로 1차 검색을 하이브리드로 바꾼 경우와 비교하세요.'),
          ],
          tone: 'info',
        };
      },
    },
    'more-context': {
      kind: 'counts',
      inputs: [
        { id: 'n', label: t('Questions', '질문 수'), placeholder: '8' },
        { id: 'a', label: t('Correct with fewer passages', '문서를 적게 넘겼을 때 맞힌 수'), placeholder: '6' },
        { id: 'b', label: t('Correct with more passages', '문서를 많이 넘겼을 때 맞힌 수'), placeholder: '6' },
      ],
      steps: [],
      hint: t('Keep the model, prompt and questions the same and change only how many passages you pass.', '모델, 프롬프트, 질문은 그대로 두고 넘기는 문서 수만 바꾸세요.'),
      run(v) {
        const n = num(v.n, t('Questions', '질문 수')),
          a = num(v.a, t('fewer', '적게')),
          b = num(v.b, t('more', '많이'));
        return {
          lines: [
            t(`${fmt(a)} → ${fmt(b)} of ${fmt(n)} correct.`, `${fmt(n)}개 중 ${fmt(a)}개 → ${fmt(b)}개.`),
            b <= a
              ? t('More passages did not add correct answers here.', '이 결과에서는 문서를 늘려도 맞힌 답이 늘지 않았습니다.')
              : t('More passages helped here. Check the token cost before keeping it.', '이 결과에서는 문서를 늘리자 나아졌습니다. 늘어난 토큰 비용도 함께 확인하세요.'),
            ...(n < SMALL ? [t('A small set: repeat with more questions before deciding.', '표본이 작습니다. 질문을 늘려 다시 확인한 뒤 정하세요.')] : []),
          ],
          tone: 'info',
        };
      },
    },
    'ack-complete': {
      kind: 'counts',
      inputs: [
        { id: 'sent', label: t('Sent by the source', '보낸 쪽 건수'), placeholder: '64000' },
        { id: 'acked', label: t('Acknowledged by the output (Filebeat acked)', 'output ACK 건수 (Filebeat acked)'), placeholder: '38520' },
        { id: 'stored', label: t('Stored in Elasticsearch', 'Elasticsearch 저장 건수'), placeholder: '38520' },
      ],
      steps: [[t('Stored documents in the same time range', '같은 시간 범위의 저장 건수'), `GET <index>/_count
{ "query": { "range": { "@timestamp": { "gte": "<start>", "lt": "<end>" } } } }`]],
      hint: t('Take the sent count from the sender (device counters or sequence numbers) for the same window.', '보낸 쪽 건수는 같은 시간 범위의 장비 카운터나 sequence 번호에서 가져오세요.'),
      run(v) {
        const sent = num(v.sent, t('sent', '보낸 쪽 건수')),
          acked = num(v.acked, 'acked'),
          stored = num(v.stored, t('stored', '저장 건수'));
        return {
          lines: [
            t(`Output ACK covers ${pct(acked / Math.max(stored, 1))} of what was stored, but only ${pct(stored / sent)} of what was sent.`, `output ACK는 저장 건수 대비 ${pct(acked / Math.max(stored, 1))}이지만, 보낸 건수 대비 저장 건수는 ${pct(stored / sent)}입니다.`),
            sent > stored
              ? t(`${fmt(sent - stored)} events never reached storage. ACK only counts what the shipper received, so look before the shipper.`, `${fmt(sent - stored)}건이 저장되지 않았습니다. ACK는 수집기가 받은 이벤트만 세므로, 수집기 앞단 구간을 확인하세요.`)
              : t('Sent and stored match for this window.', '이 시간 범위에서는 보낸 건수와 저장 건수가 같습니다.'),
          ],
          tone: sent > stored ? 'warn' : 'good',
        };
      },
    },
    'udp-buffer': {
      kind: 'counts',
      inputs: [
        { id: 'sent', label: t('Distinct IDs sent successfully', '송신에 성공한 고유 ID 수'), placeholder: '64000' },
        { id: 'stored', label: t('Distinct sent IDs found in storage', '송신 ID 중 저장된 고유 ID 수'), placeholder: '51706' },
        { id: 'before', label: t('UdpRcvbufErrors before', '시작 전 UdpRcvbufErrors'), placeholder: '0' },
        { id: 'after', label: t('UdpRcvbufErrors after', '끝난 뒤 UdpRcvbufErrors'), placeholder: '12294' },
      ],
      steps: [[t('Kernel receive-buffer errors, before and after the test', '테스트 전후 커널 수신 버퍼 오류'), 'nstat -az UdpRcvbufErrors']],
      hint: t('Use one time window and deduplicate by ID. This IPv4 counter covers all UDP sockets in the network namespace. For IPv6 check Udp6RcvbufErrors.', '같은 구간에서 ID의 중복을 제거하세요. 이 카운터는 같은 네트워크 네임스페이스의 IPv4 UDP 소켓 전체를 집계합니다. IPv6는 Udp6RcvbufErrors를 확인하세요.'),
      run(v) {
        const sent = num(v.sent, t('sent', '보낸 쪽 건수')),
          stored = num(v.stored, t('stored', '저장 건수')),
          before = num(v.before, 'before'),
          after = num(v.after, 'after');
        if (![sent, stored, before, after].every(Number.isSafeInteger) || sent <= 0 || stored < 0 || stored > sent || before < 0 || after < before)
          throw new Error(t('Check the ID totals and counter interval. Use a nonempty send log and counters without a reset.', '송신 기록과 집계 구간을 확인하세요. 송신 ID가 있어야 하며 측정 중에 카운터가 초기화되면 다시 측정해야 합니다.'));
        const missing = sent - stored;
        const drops = after - before;
        const matched = missing > 0 && drops === missing;
        return {
          lines: [
            t(`${fmt(missing)} IDs missing, ${fmt(drops)} kernel receive-buffer errors.`, `누락된 ID는 ${fmt(missing)}개이고 커널 수신 버퍼 오류는 ${fmt(drops)}건입니다.`),
            missing === 0
              ? t('All sent IDs were found by the cutoff. Check for duplicate copies separately.', '집계 시점까지 송신 ID가 모두 저장됐습니다. 중복은 별도로 확인하세요.')
              : matched
                ? t('The counts agree. Check drops on this socket and repeat at the same load before changing its buffer.', '두 수가 같습니다. 대상 소켓의 누락 수도 대조하고 같은 부하에서 반복 측정한 뒤 버퍼 변경을 결정하세요.')
                : t('The counts differ. Check the address family, other UDP traffic and downstream queues.', '두 수가 다릅니다. IP 버전과 다른 UDP 트래픽, 후단 대기열을 확인하세요.'),
          ],
          tone: matched ? 'info' : missing || drops ? 'warn' : 'good',
        };
      },
    },
    'failure-store': {
      kind: 'counts',
      inputs: [
        { id: 'old', label: t('Failures before the fix', '수정 전 실패 문서 수'), placeholder: '60' },
        { id: 'new', label: t('Failures after the fix', '수정 후 새 실패 문서 수'), placeholder: '0' },
        { id: 'created', label: t('Reindex created', '재처리 created'), placeholder: '60' },
        { id: 'total', label: t('Reindex total', '재처리 total'), placeholder: '60' },
      ],
      steps: [
        [t('Failures before the fix', '수정 전 실패'), `GET <data stream>::failures/_count
{ "query": { "range": { "@timestamp": { "lt": "<fix time>" } } } }`],
        [t('New failures after the fix', '수정 후 새 실패'), `GET <data stream>::failures/_count
{ "query": { "range": { "@timestamp": { "gte": "<fix time>" } } } }`],
      ],
      hint: t('Reading the failure store needs the read_failure_store privilege.', 'failure store를 조회하려면 read_failure_store 권한이 필요합니다.'),
      run(v) {
        const old = num(v.old, t('before', '수정 전')),
          neu = num(v.new, t('after', '수정 후')),
          created = num(v.created, 'created'),
          total = num(v.total, 'total');
        const done = total > 0 && created === total;
        return {
          lines: [
            t(`Reprocessing created ${fmt(created)} of ${fmt(total)}. ${fmt(neu)} new failures since the fix.`, `재처리 ${fmt(total)}건 중 ${fmt(created)}건이 생성됐고, 수정 후 새로 생긴 실패는 ${fmt(neu)}건입니다.`),
            t(`The ${fmt(old)} older failure documents stay until retention removes them; they do not mean recovery is unfinished.`, `수정 전 실패 문서 ${fmt(old)}건은 retention 기간이 끝날 때까지 남습니다. 남아 있다고 해서 복구가 안 된 것은 아닙니다.`),
            done && neu === 0
              ? t('By reprocessing result and new failures, this looks recovered.', '재처리 결과와 새 실패 기준으로 보면 복구된 상태입니다.')
              : t('Recovery is not confirmed yet: check the reprocessing errors or the new failures.', '아직 복구됐다고 볼 수 없습니다. 재처리 오류나 새 실패를 확인하세요.'),
          ],
          tone: done && neu === 0 ? 'good' : 'warn',
        };
      },
    },
    'mw-scope': {
      kind: 'window',
      inputs: [{ id: 'mw', label: t('Response of the maintenance window API', 'maintenance window API 응답'), rows: 5 }],
      steps: [[t('One maintenance window, in Kibana Dev Tools', 'maintenance window 조회 (Kibana Dev Tools)'), 'GET kbn:/api/maintenance_window/<id>']],
      run(v) {
        const d = json(v.mw);
        if (!d || typeof d !== 'object' || !('title' in d || 'schedule' in d || 'scope' in d))
          throw new Error(t('That does not look like a maintenance window response.', 'maintenance window API 응답 형식이 아닙니다.'));
        const s = d.scope;
        const v1 = s?.alerting ? s.alerting.enabled !== false : true;
        const v2 = s?.alerting_v2 ? s.alerting_v2.enabled !== false : false;
        const lines = [
          d.enabled === false ? t('This window is disabled, so it suppresses nothing.', '이 window는 비활성 상태라서 어떤 알림도 억제하지 않습니다.') : null,
          v2
            ? t(`Universal Alerting (alerting_v2) is in scope${s.alerting_v2.query?.kql ? `, filtered by: ${s.alerting_v2.query.kql}` : ''}. In the published run this suppressed alerts inside the window, but an evaluation that started just before the window still sent.`, `Universal Alerting(alerting_v2)이 scope에 들어 있습니다${s.alerting_v2.query?.kql ? `(필터: ${s.alerting_v2.query.kql})` : ''}. 공개된 측정 결과에서는 window 동안의 알림이 억제됐지만, window 시작 직전에 실행된 rule의 알림은 그대로 발송됐습니다.`)
            : t('alerting_v2 is not in scope. The API reference says such a window does not affect Alerting V2 alerts, and in the published run every Universal Alerting notification went out. The general maintenance windows page describes a window as covering all rules by default, so confirm with a test event.', 'scope에 alerting_v2가 없습니다. API 문서는 이런 window가 Alerting V2 alert에 적용되지 않는다고 설명하고, 공개된 측정 결과에서도 Universal Alerting 알림이 모두 발송됐습니다. maintenance window 안내 문서는 기본적으로 모든 rule에 적용된다고 설명하므로 테스트 이벤트로 확인하세요.'),
          v1
            ? t(`Classic alerting rules are in scope${s?.alerting?.query?.kql ? `, filtered by: ${s.alerting.query.kql}` : ''}.`, `Classic alerting rule은 scope에 들어 있습니다${s?.alerting?.query?.kql ? `(필터: ${s.alerting.query.kql})` : ''}.`)
            : t('Classic alerting rules are not in scope.', 'Classic alerting rule은 scope에 없습니다.'),
        ].filter(Boolean);
        return { lines, tone: v2 ? 'info' : 'warn' };
      },
    },
    'logsdb-savings': {
      kind: 'counts',
      inputs: [
        { id: 'curBytes', label: t('Current index: primary store bytes', '현재 index: primary 저장 바이트'), placeholder: '64029970' },
        { id: 'curDocs', label: t('Current index: documents', '현재 index: 문서 수'), placeholder: '300000' },
        { id: 'newBytes', label: t('LogsDB test index: primary store bytes', 'LogsDB 시험 index: primary 저장 바이트'), placeholder: '35369642' },
        { id: 'newDocs', label: t('LogsDB test index: documents', 'LogsDB 시험 index: 문서 수'), placeholder: '300000' },
      ],
      steps: [
        [t('Which codec and source mode the current index uses', '현재 index의 codec과 source 모드'), 'GET <index>/_settings?include_defaults=true&filter_path=**.codec,**.mode,**.source'],
        [t('Size and document count after force merge, for both indices', '두 index를 force merge한 뒤 크기와 문서 수'), 'GET _cat/indices/<index>,<logsdb test index>?h=index,docs.count,pri.store.size&bytes=b&v'],
      ],
      hint: t('Load the same input into both indices and stop writing before the force merge.', '두 index에 같은 입력을 넣고, force merge 전에 쓰기를 멈추세요.'),
      run(v) {
        const cur = num(v.curBytes, t('current bytes', '현재 바이트')) / num(v.curDocs, t('current documents', '현재 문서 수'));
        const neu = num(v.newBytes, t('LogsDB bytes', 'LogsDB 바이트')) / num(v.newDocs, t('LogsDB documents', 'LogsDB 문서 수'));
        if (!(cur > 0 && neu > 0)) throw new Error(t('Sizes and document counts must be above zero.', '크기와 문서 수는 0보다 커야 합니다.'));
        const cut = 1 - neu / cur;
        return {
          lines: [
            t(`Current index ${fmt(cur, 1)} B per document, LogsDB ${fmt(neu, 1)} B: ${cut >= 0 ? pct(cut) + ' smaller' : pct(-cut) + ' larger'}.`, `현재 index는 문서당 ${fmt(cur, 1)}바이트, LogsDB는 ${fmt(neu, 1)}바이트로 ${cut >= 0 ? pct(cut) + ' 작습니다' : pct(-cut) + ' 큽니다'}.`),
            t('In the published run on 9.6.0, LogsDB was 34.2% to 52.4% smaller than standard + best_compression and 59.1% to 72.7% smaller than standard with the default codec. Compare against the row that matches your current codec.', '공개된 측정 결과(9.6.0)에서 LogsDB는 standard + best_compression보다 34.2~52.4%, 기본 codec의 standard보다 59.1~72.7% 작았습니다. 지금 쓰는 codec과 같은 기준의 값과 비교하세요.'),
          ],
          tone: cut > 0 ? 'info' : 'warn',
        };
      },
    },
    'field-limit': {
      kind: 'indexResponse',
      inputs: [{ id: 'res', label: t('Response of the index request (or one bulk item)', 'index 요청 응답 (또는 bulk 항목 하나)'), rows: 5 }],
      steps: [
        [t('Field limit and what happens beyond it', '필드 한도와 한도를 넘었을 때의 처리'), 'GET <index>/_settings?include_defaults=true&filter_path=**.total_fields'],
        [t('Documents whose fields were dropped from the mapping', '매핑에서 빠진 필드가 있는 문서 수'), `GET <index>/_count
{ "query": { "exists": { "field": "_ignored" } } }`],
      ],
      hint: t('_ignored also counts values dropped by ignore_above or ignore_malformed.', '_ignored에는 ignore_above나 ignore_malformed로 빠진 값도 들어갑니다.'),
      run(v) {
        let d = json(v.res);
        if (d && Array.isArray(d.items)) d = d.items[0];
        if (d && typeof d === 'object' && !('result' in d || 'error' in d || 'failure_store' in d)) d = Object.values(d)[0];
        if (!d || typeof d !== 'object' || !('result' in d || 'error' in d || 'failure_store' in d))
          throw new Error(t('That does not look like an index or bulk response.', 'index 요청이나 bulk 응답 형식이 아닙니다.'));
        const reason = typeof d.error === 'object' ? d.error.reason || d.error.type : d.error;
        if (reason)
          return {
            lines: [
              t(`Rejected: ${reason}`, `거부됨: ${reason}`),
              /total fields/.test(String(reason))
                ? t('The field limit rejected it, as on the standard index in the published run.', '공개된 측정 결과의 standard index처럼 필드 한도 때문에 거부됐습니다.')
                : t('This is not the field limit. Check the reason above.', '필드 한도가 원인이 아닙니다. 위 사유를 확인하세요.'),
            ],
            tone: 'warn',
          };
        if (d.failure_store === 'used')
          return {
            lines: [t('Accepted with failure_store: used. The document is in the failure store, not in the data stream.', 'failure_store: used로 받아들였습니다. 문서는 data stream이 아니라 failure store에 있습니다.'), t('Read the reason in <data stream>::failures, fix it, then reprocess.', '<data stream>::failures에서 원인을 확인하고 고친 뒤 재처리하세요.')],
            tone: 'warn',
          };
        return {
          lines: [
            t(`Stored (${d.result}). If the index skips fields beyond the limit, some of them may not be searchable.`, `저장됐습니다(${d.result}). 한도를 넘는 필드를 건너뛰는 index라면 일부 필드는 검색되지 않을 수 있습니다.`),
            t('Run the _ignored count above. In the published LogsDB run, 702 of 1,200 keys were left out of the mapping.', '위의 _ignored 건수를 확인하세요. 공개된 측정 결과의 LogsDB에서는 키 1,200개 중 702개가 매핑에서 빠졌습니다.'),
          ],
          tone: 'info',
        };
      },
    },
    'upgrade-deprecations': {
      kind: 'upgrade',
      inputs: [
        { id: 'dep', label: t('Response of _migration/deprecations', '_migration/deprecations 응답'), rows: 4 },
        { id: 'idx', label: t('Index mode and lifecycle settings', 'index mode와 lifecycle 설정 응답'), rows: 4 },
        { id: 'pipe', label: t('Ingest pipelines (optional)', 'ingest pipeline 목록 (선택)'), rows: 3 },
      ],
      steps: [
        [t('Deprecation warnings', 'deprecation 경고'), 'GET _migration/deprecations'],
        [t('Lookup indices with a lifecycle policy', 'lifecycle policy가 붙은 lookup index'), 'GET _all/_settings/index.mode,index.lifecycle.name?filter_path=*.settings'],
        [t('Pipeline definitions, to check their size', 'pipeline 정의 (크기 확인용)'), 'GET _ingest/pipeline'],
      ],
      hint: t('These requests only read. The pipeline size here is the length of the JSON you paste, which is close to but not the same as what Elasticsearch checks.', '모두 읽기 요청입니다. pipeline 크기는 붙여 넣은 JSON 길이로 재므로 Elasticsearch가 검사하는 크기와 조금 다를 수 있습니다.'),
      run(v) {
        // UTF-8 byte length without TextEncoder, so the same code runs in the test sandbox.
        const utf8Length = (str) => [...str].reduce((n, ch) => n + (ch.codePointAt(0) < 0x80 ? 1 : ch.codePointAt(0) < 0x800 ? 2 : ch.codePointAt(0) < 0x10000 ? 3 : 4), 0);
        const dep = json(v.dep);
        const idx = json(v.idx);
        if (!dep || typeof dep !== 'object') throw new Error(t('Paste the _migration/deprecations response.', '_migration/deprecations 응답을 붙여 넣어 주세요.'));
        if (!idx || typeof idx !== 'object') throw new Error(t('Paste the index settings response.', 'index 설정 응답을 붙여 넣어 주세요.'));
        const count = (x) => (Array.isArray(x) ? x.length : x && typeof x === 'object' ? Object.values(x).reduce((s, y) => s + count(y), 0) : 0);
        const warnings = count(dep);
        const lookups = Object.entries(idx)
          .filter(([, s]) => (s?.settings?.index?.mode ?? s?.settings?.['index.mode']) === 'lookup' && (s?.settings?.index?.lifecycle?.name ?? s?.settings?.['index.lifecycle.name']))
          .map(([name]) => name);
        const lines = [
          t(`Deprecation warnings: ${fmt(warnings)}. In the published run there were none, and four 9.6.0 changes still showed up.`, `deprecation 경고는 ${fmt(warnings)}건입니다. 공개된 측정 결과에서도 경고는 없었지만 9.6.0 변경 네 가지가 나타났습니다.`),
          lookups.length
            ? t(`Lookup indices with an ILM policy: ${lookups.join(', ')}. On 9.6.0 ILM skips them, so anything the policy deletes stays.`, `ILM policy가 붙은 lookup index: ${lookups.join(', ')}. 9.6.0부터 ILM이 건너뛰므로 policy로 지우던 데이터가 남습니다.`)
            : t('No lookup index has a lifecycle policy.', 'lifecycle policy가 붙은 lookup index는 없습니다.'),
        ];
        let big = [];
        if (v.pipe && v.pipe.trim()) {
          const p = json(v.pipe);
          big = Object.entries(p || {})
            .map(([name, body]) => [name, utf8Length(JSON.stringify(body))])
            .filter(([, n]) => n > 0.9 * 1024 * 1024);
          lines.push(
            big.length
              ? t(`Pipelines near or over 1 MB: ${big.map(([nm, n]) => `${nm} (${fmt(n / 1024)} KB)`).join(', ')}. On 9.6.0, sending the same definition again failed with 400 in the published run.`, `1MB에 가깝거나 넘는 pipeline: ${big.map(([nm, n]) => `${nm} (${fmt(n / 1024)}KB)`).join(', ')}. 공개된 측정 결과의 9.6.0에서는 같은 정의를 다시 PUT하면 400이었습니다.`)
              : t('No pipeline is near 1 MB.', '1MB에 가까운 pipeline은 없습니다.'),
          );
        }
        lines.push(t('Also check TSDS templates for prefer_ilm and lifecycle, and code that reads dense_vector through the fields API.', 'TSDS template의 prefer_ilm과 lifecycle 설정, fields API로 dense_vector를 읽는 코드도 함께 확인하세요.'));
        return { lines, tone: lookups.length || big.length ? 'warn' : 'info' };
      },
    },
    'esql-like': {
      kind: 'counts',
      inputs: [
        { id: 'likeMs', label: t('LIKE: took (ms)', 'LIKE: took (ms)'), placeholder: '6323' },
        { id: 'likeRows', label: t('LIKE: rows', 'LIKE: 건수'), placeholder: '100110' },
        { id: 'matchMs', label: t('MATCH: took (ms)', 'MATCH: took (ms)'), placeholder: '23' },
        { id: 'matchRows', label: t('MATCH: rows', 'MATCH: 건수'), placeholder: '100110' },
      ],
      steps: [
        [t('LIKE', 'LIKE'), `POST _query
{ "query": "FROM <index> | WHERE message LIKE \\"*pool exhausted*\\" | STATS c = COUNT(*)" }`],
        [t('MATCH with AND', 'AND로 쓴 MATCH'), `POST _query
{ "query": "FROM <index> | WHERE MATCH(message, \\"pool exhausted\\", {\\"operator\\": \\"AND\\"}) | STATS c = COUNT(*)" }`],
      ],
      hint: t('Run each a few times and use a typical value. Add "profile": true to see which operators handle the condition.', '여러 번 실행해 대표값을 쓰세요. "profile": true를 붙이면 조건을 처리한 operator를 볼 수 있습니다.'),
      run(v) {
        const lm = num(v.likeMs, 'LIKE took'),
          mm = num(v.matchMs, 'MATCH took'),
          lr = num(v.likeRows, t('LIKE rows', 'LIKE 건수')),
          mr = num(v.matchRows, t('MATCH rows', 'MATCH 건수'));
        return {
          lines: [
            t(`LIKE ${fmt(lm)} ms, MATCH ${fmt(mm)} ms${mm > 0 ? `: LIKE took ${fmt(lm / mm, 1)}×` : ''}.`, `LIKE ${fmt(lm)}ms, MATCH ${fmt(mm)}ms${mm > 0 ? `로 LIKE가 ${fmt(lm / mm, 1)}배 걸렸습니다` : ''}.`),
            lr === mr
              ? t('Same row count here, but the two conditions do not mean the same thing: check that MATCH finds what you need.', '건수는 같지만 두 조건의 뜻은 다릅니다. MATCH가 원하는 결과를 찾는지 확인하세요.')
              : t(`Row counts differ (${fmt(lr)} vs ${fmt(mr)}): LIKE matches a character pattern, MATCH matches analyzed words.`, `건수가 다릅니다(${fmt(lr)} 대 ${fmt(mr)}). LIKE는 문자열 패턴, MATCH는 분석한 단어를 찾습니다.`),
          ],
          tone: lm > mm * 2 ? 'warn' : 'info',
        };
      },
    },
    'ad-alert-delay': {
      kind: 'adRule',
      inputs: [
        { id: 'rule', label: t('Response of the rule API', 'rule API 응답'), rows: 5 },
        { id: 'job', label: t('Response of the job API', 'job API 응답'), rows: 4 },
      ],
      steps: [
        [t('The anomaly detection rule, in Kibana Dev Tools', '이상 탐지 rule 조회 (Kibana Dev Tools)'), 'GET kbn:/api/alerting/rule/<rule id>'],
        [t('The job it watches', 'rule이 보는 job'), 'GET _ml/anomaly_detectors/<job id>?filter_path=jobs.job_id,jobs.analysis_config.bucket_span'],
      ],
      run(v) {
        const r = json(v.rule);
        const j = json(v.job);
        if (!r || typeof r !== 'object' || !r.schedule) throw new Error(t('That does not look like a rule response.', 'rule API 응답 형식이 아닙니다.'));
        const span = j?.jobs?.[0]?.analysis_config?.bucket_span;
        if (!span) throw new Error(t('The job response needs analysis_config.bucket_span.', 'job 응답에 analysis_config.bucket_span이 있어야 합니다.'));
        const secs = (s) => {
          const m = /^(\d+)(ms|s|m|h|d)$/.exec(String(s).trim());
          if (!m) throw new Error(t(`Cannot read the interval “${s}”.`, `“${s}” 주기를 읽을 수 없습니다.`));
          return Number(m[1]) * { ms: 0.001, s: 1, m: 60, h: 3600, d: 86400 }[m[2]];
        };
        const every = secs(r.schedule.interval),
          bucket = secs(span),
          delay = r.alert_delay?.active ?? 1;
        const short = every < bucket;
        return {
          lines: [
            t(`Check interval ${r.schedule.interval}, bucket span ${span}, Alert delay ${delay}.`, `check interval ${r.schedule.interval}, bucket span ${span}, Alert delay ${delay}입니다.`),
            delay > 1 && short
              ? t('The rule checks more often than buckets are written. In the published 9.6.0 run, a rule like this opened no alert for two anomalous buckets in a row. Set the check interval to the bucket span.', 'bucket이 기록되는 주기보다 rule이 자주 실행됩니다. 공개된 측정 결과(9.6.0)에서 이런 rule은 이상 bucket이 두 번 이어져도 alert를 열지 않았습니다. check interval을 bucket span과 같게 두세요.')
              : delay > 1
                ? t('The check interval is not shorter than the bucket span, which is the setting that opened the alert in the published run.', 'check interval이 bucket span보다 짧지 않습니다. 공개된 측정 결과에서 alert가 열린 설정과 같은 조건입니다.')
                : t('Alert delay is not set, so one anomalous result is enough to open an alert.', 'Alert delay가 없어 이상 결과 한 번으로 alert가 열립니다.'),
          ],
          tone: delay > 1 && short ? 'warn' : 'info',
        };
      },
    },
  };
  return checks;
};
