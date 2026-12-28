// Claims people repeat about search, each paired with a recorded experiment.
// Every number comes from facts.json, which scripts/myth_facts.py builds from the
// published runs. Text tags: measured = recorded here, docs = Elastic documentation,
// estimate = calculated from a documented formula, note = interpretation.
window.mythBoard = (t) => {
  const ko = t('en', 'ko') === 'ko';
  const fmt = (x, d = 0) =>
    Number(x).toLocaleString(ko ? 'ko-KR' : 'en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    });
  const n4 = (x) => fmt(x, 4);
  const pct = (x, d = 1) => fmt(x * 100, d) + '%';
  const mb = (bytes) => fmt(bytes / 1e6, 1) + ' MB';
  const signed = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x), 4);
  const range = (ci) => signed(ci[0]) + ' ~ ' + signed(ci[1]);
  // Korean particles follow how the last digit is read: 0, 1, 3, 6, 7 and 8 end in a consonant.
  const ro = (s) => s + (/[036]$/.test(s) ? '으로' : '로');
  const was = (s) => s + (/[013678]$/.test(s) ? '이었습니다' : '였습니다');
  const depthOptions = [
    ['1', t('Top 1', '상위 1개')],
    ['3', t('Top 3', '상위 3개')],
    ['5', t('Top 5', '상위 5개')],
  ];
  const method = {
    bm25: 'BM25',
    dense: t('Vector', '벡터'),
    hybrid: t('Hybrid (RRF)', '하이브리드 (RRF)'),
    rerank: t('Hybrid + reranker', '하이브리드 + reranker'),
  };

  const short = {
    bm25: 'BM25',
    dense: t('vector search', '벡터 검색'),
    hybrid: t('hybrid', '하이브리드'),
    rerank: t('hybrid plus reranker', '하이브리드 + reranker'),
  };

  // Experiments recorded in Engineering Notes, pinned to the commit notes-facts.json was built from.
  const notesLab = (path) => 'https://github.com/Munsik/engineering-notes/tree/fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc/' + path;

  const topics = [
    ['quality', t('Search quality', '검색 품질')],
    ['es', t('Elasticsearch setup', 'Elasticsearch 구성')],
    ['analysis', t('Nori & synonyms', 'Nori와 동의어')],
    ['rag', t('Korean support & RAG', '한국어 고객 문의와 RAG')],
    ['ops', t('Ingest & alerting', '데이터 수집과 알림')],
    ['data', t('Storage & upgrades', '저장과 업그레이드')],
  ];

  const myths = [
    {
      id: 'rerank-depth',
      topic: 'quality',
      lab: '001',
      route: 'reranking.html?base=30&window=50',
      notes: 'search/12-context-metrics',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Before raising the candidate count, check which queries improve, which get worse, and what it does to p95.",
        "후보 수를 늘리기 전에 결과가 좋아진 쿼리와 나빠진 쿼리, p95 응답 시간을 함께 확인하세요.",
      ),
      claim: t(
        'Reranking more candidates always gives better results',
        'Reranker에 넘기는 후보는 많을수록 결과가 좋아진다',
      ),
      context: t(
        "Adding a reranker means choosing how many candidates to pass it. Passing a generous 50 is a common suggestion.",
        "Reranker를 붙이면 후보 문서를 몇 개 넘길지 정해야 합니다. 50개 정도로 넉넉하게 잡자는 의견이 많습니다.",
      ),
      takeaway: (f) => {
        const d = f.rerankDepth;
        return t(
          `Across 300 SciFact queries, going from 30 to 50 candidates lowered nDCG@10 from ${n4(d.ndcg[2])} to ${n4(d.ndcg[3])} and raised p95 from ${fmt(d.p95[2], 1)} ms to ${fmt(d.p95[3], 1)} ms.`,
          `SciFact 쿼리 300개에서 후보를 30개에서 50개로 늘렸더니 nDCG@10은 ${n4(d.ndcg[2])}에서 ${ro(n4(d.ndcg[3]))} 떨어지고 p95는 ${fmt(d.p95[2], 1)}ms에서 ${fmt(d.p95[3], 1)}ms로 늘었습니다.`,
        );
      },
      controls: [
        {
          key: 'metric',
          label: t('Show', '보기'),
          options: [
            ['ndcg', 'nDCG@10'],
            ['p95', t('p95 latency', 'p95 응답 시간')],
          ],
        },
      ],
      chart: (f, s) => {
        const d = f.rerankDepth;
        const label = (w) => (w ? t('Rerank top ' + w, '상위 ' + w + '개 reranking') : t('BM25 only', 'BM25만'));
        if (s.metric === 'p95')
          return [
            {
              type: 'bars',
              title: t('Client-side p95 per query', '쿼리당 클라이언트 측 p95'),
              max: 1500,
              rows: d.windows.map((w, i) => ({
                label: label(w),
                value: d.p95[i],
                text: fmt(d.p95[i], 1) + ' ms',
                tone: w === 50 ? 'warn' : w === 30 ? 'hl' : '',
              })),
            },
          ];
        return [
          {
            type: 'dots',
            title: t('Mean nDCG@10 (higher is better)', '평균 nDCG@10 (높을수록 좋음)'),
            domain: [0.655, 0.68],
            rows: d.windows.map((w, i) => ({
              label: label(w),
              value: d.ndcg[i],
              text: n4(d.ndcg[i]),
              tone: w === 30 ? 'hl' : w === 50 ? 'warn' : '',
            })),
          },
        ];
      },
      why: (f) => {
        const c = f.rerankDepth.from30to50;
        return [
          [
            'measured',
            t(
              `From 30 to 50 candidates, ${c.better} queries improved, ${c.same} stayed the same and ${c.worse} got worse.`,
              `30개에서 50개로 늘렸을 때 쿼리 ${c.better}개는 좋아지고, ${c.same}개는 그대로였고, ${c.worse}개는 나빠졌습니다.`,
            ),
          ],
          [
            'measured',
            t(
              `The mean change was ${signed(c.mean)}. Its 95% interval, ${range(c.ci)}, includes zero, so there is no evidence that 50 beats 30.`,
              `평균 변화는 ${signed(c.mean)}이고 95% 신뢰구간(${range(c.ci)})이 0을 포함합니다. 50개가 30개보다 낫다고 볼 근거가 없습니다.`,
            ),
          ],
          [
            'note',
            t(
              'More candidates also give the reranker more chances to promote an irrelevant document, and the model runs once per candidate.',
              '후보가 늘면 reranker가 관련 없는 문서를 위로 올릴 가능성도 커집니다. 모델은 후보 문서마다 한 번씩 실행됩니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Elasticsearch 9.6.0 BM25 candidates, a local FP32 MiniLM L6 cross-encoder and one Apple M4 Pro. The best depth can differ for other data and models.',
        'Elasticsearch 9.6.0 BM25로 후보를 뽑고, 로컬 FP32 MiniLM L6 cross-encoder로 Apple M4 Pro 한 대에서 측정했습니다. 데이터와 모델이 바뀌면 적절한 후보 수도 달라집니다.',
      ),
    },
    {
      id: 'rerank-rescue',
      topic: 'quality',
      lab: '002',
      route: 'retrieval/?id=800',
      notes: 'search/06-retrieval-layer',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Before adding a reranker, check whether the right documents are in the first-stage candidates at all. If not, change the first-stage search.",
        "Reranker를 붙이기 전에 정답 문서가 1차 검색 후보 안에 있는지부터 확인하세요. 없다면 1차 검색 방식을 바꿔야 합니다.",
      ),
      claim: t(
        'A reranker can find documents that keyword search missed',
        'Reranker를 붙이면 키워드 검색이 놓친 문서도 찾을 수 있다',
      ),
      context: t(
        "When keyword results disappoint, adding a reranker is often the first fix proposed.",
        "키워드 검색 품질이 아쉬울 때 가장 먼저 검토하는 방법이 reranker입니다.",
      ),
      takeaway: (f) =>
        t(
          `For the ${f.rerankDepth.misses} queries with no relevant document in the BM25 top 50, reranking recovered none, whatever the depth. Vector search brought a relevant document into the top 50 for ${f.recovery.rescued50.dense} of them.`,
          `BM25 상위 50개에 관련 문서가 없던 쿼리 ${f.rerankDepth.misses}개는 후보를 몇 개까지 rerank해도 한 건도 찾지 못했습니다. 같은 쿼리 중 ${f.recovery.rescued50.dense}개는 벡터 검색이 관련 문서를 50위 안에 올렸습니다.`,
        ),
      controls: [
        {
          key: 'cut',
          label: t('Count as found within', '찾은 것으로 볼 순위'),
          options: [
            ['50', t('Top 50', '상위 50개')],
            ['10', t('Top 10', '상위 10개')],
          ],
        },
      ],
      chart: (f, s) => {
        const r = s.cut === '10' ? f.recovery.rescued10 : f.recovery.rescued50;
        const total = f.rerankDepth.misses;
        const rows = [
          {
            label: t('BM25 + reranker', 'BM25 + reranking'),
            value: f.rerankDepth.missesScoredAfterRerank['50'],
            note: t('The relevant document was never a candidate', '관련 문서가 후보에 없어 순서만 바뀜'),
            tone: 'warn',
          },
          { label: method.dense, value: r.dense, tone: 'hl' },
          { label: method.hybrid, value: r.hybrid },
          { label: method.rerank, value: r.rerank },
        ];
        return [
          {
            type: 'bars',
            title: t(
              `Queries recovered, out of ${total} BM25 misses`,
              `BM25가 놓친 쿼리 ${total}개 중 관련 문서를 찾은 쿼리`,
            ),
            max: total,
            rows: rows.map((x) => ({ ...x, text: x.value + ' / ' + total })),
          },
        ];
      },
      why: (f) => {
        const q = f.recovery.q800;
        return [
          [
            'measured',
            t(
              `Query 800: BM25 had no relevant document in its top 50. Vector search ranked one second, hybrid ${q.hybrid}th and hybrid plus reranker first.`,
              `800번 쿼리는 BM25 상위 50개에 관련 문서가 없었습니다. 같은 문서가 벡터 검색에서는 ${q.dense}위, 하이브리드에서는 ${q.hybrid}위, 하이브리드 + reranker에서는 ${q.rerank}위였습니다.`,
            ),
          ],
          [
            'measured',
            t(
              `Vector search has its own blind spots: it lost ${f.recovery.lost50.dense} queries that BM25 found in the top 50. Hybrid lost ${f.recovery.lost50.hybrid}.`,
              `벡터 검색도 놓치는 쿼리가 있습니다. BM25가 50위 안에 찾은 쿼리 중 ${f.recovery.lost50.dense}개를 벡터 검색이 놓쳤고, 하이브리드는 ${f.recovery.lost50.hybrid}개를 놓쳤습니다.`,
            ),
          ],
          [
            'note',
            t(
              'A reranker only reorders the list it receives.',
              'Reranker는 넘겨받은 후보 안에서 순서만 바꿉니다.',
            ),
          ],
        ];
      },
      scope: t(
        'SciFact, 300 queries. all-MiniLM-L6-v2 vectors with exact kNN, rank_constant 60, top 30 reranked.',
        'SciFact 쿼리 300개, all-MiniLM-L6-v2 벡터 exact kNN, rank_constant 60, 상위 30개 reranking 조건입니다.',
      ),
    },
    {
      id: 'hybrid-best',
      topic: 'quality',
      lab: '002',
      route: 'retrieval/?id=834#explorer',
      notes: 'search/06-retrieval-layer',
      verdict: 'partly',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Compare hybrid per query, not only on average, and look for documents that rank high in one list and sink after the merge.",
        "평균만 보지 말고 쿼리별로 비교하세요. 한쪽 결과에서만 상위였던 문서가 합친 뒤 밀려나는지 확인해야 합니다.",
      ),
      claim: t(
        'Hybrid search is at least as good as the better of keyword and vector search',
        '하이브리드 검색은 최소한 키워드와 벡터 검색 중 나은 쪽만큼은 나온다',
      ),
      context: t(
        "When keyword and vector search are combined, can the merged result ever do worse than the better of the two?",
        "키워드 검색과 벡터 검색을 합치면 둘 중 나은 쪽보다 결과가 나빠지는 경우도 생길까요?",
      ),
      takeaway: (f) => {
        const r = f.recovery;
        return t(
          `On average, yes: hybrid nDCG@10 was ${n4(r.ndcg.hybrid)}, above BM25 ${n4(r.ndcg.bm25)} and vector ${n4(r.ndcg.dense)}. Per query, no: on ${r.hybridBelowBest} of ${r.queries} queries hybrid scored below the better of the two.`,
          `평균으로 보면 맞습니다. 하이브리드 nDCG@10은 ${ro(n4(r.ndcg.hybrid))} BM25 ${n4(r.ndcg.bm25)}, 벡터 ${n4(r.ndcg.dense)}보다 높았습니다. 쿼리별로 보면 다릅니다. ${r.queries}개 중 ${r.hybridBelowBest}개에서 둘 중 나은 쪽보다 낮았습니다.`,
        );
      },
      controls: [
        {
          key: 'vs',
          label: t('Compare hybrid with', '비교 대상'),
          options: [
            ['best', t('The better of the two', '둘 중 나은 쪽')],
            ['bm25', 'BM25'],
            ['dense', t('Vector', '벡터')],
          ],
        },
      ],
      chart: (f, s) => {
        const r = f.recovery;
        const c = s.vs === 'bm25' ? r.bm25ToHybrid : s.vs === 'dense' ? r.denseToHybrid : null;
        const parts = c
          ? [c.better, c.same, c.worse]
          : [r.hybridAboveBoth, r.queries - r.hybridAboveBoth - r.hybridBelowBest, r.hybridBelowBest];
        return [
          {
            type: 'split',
            title: t('Hybrid nDCG@10 per query, 300 queries', '쿼리 300개의 쿼리별 하이브리드 nDCG@10'),
            total: r.queries,
            parts: [
              { label: t('Higher', '더 높음'), value: parts[0], tone: 'good' },
              { label: t('Same', '같음'), value: parts[1], tone: '' },
              { label: t('Lower', '더 낮음'), value: parts[2], tone: 'warn' },
            ],
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `Query 800: vector search ranked a relevant document ${f.recovery.q800.dense}nd, but after fusion it fell to ${f.recovery.q800.hybrid}th.`,
            `800번 쿼리에서 벡터 검색이 ${f.recovery.q800.dense}위로 찾은 관련 문서가 두 결과를 합치자 ${f.recovery.q800.hybrid}위로 밀렸습니다.`,
          ),
        ],
        [
          'measured',
          t(
            'Query 834 is the one query where BM25 found a relevant document in its top 50 and hybrid did not.',
            '834번은 BM25가 50위 안에 찾았지만 하이브리드는 놓친 유일한 쿼리입니다.',
          ),
        ],
        [
          'note',
          t(
            'RRF adds up ranks, not scores. A document ranked high by only one search can land in the middle after fusion.',
            'RRF는 점수가 아니라 순위를 기준으로 합칩니다. 한쪽 검색에서만 순위가 높은 문서는 합친 뒤 중간으로 밀릴 수 있습니다.',
          ),
        ],
      ],
      scope: t(
        'SciFact, 300 queries, rank_constant 60 and 50 results per list. The evaluation set had already been inspected, so read this as exploratory.',
        'SciFact 쿼리 300개, rank_constant 60, 검색 결과마다 상위 50개를 합쳤습니다. 이미 분석에 쓴 평가 데이터이므로 탐색적 결과로 봐야 합니다.',
      ),
    },
    {
      id: 'deadline',
      topic: 'quality',
      lab: 'budget',
      route: 'retrieval/?view=scenario&k=5&ms=10',
      notes: 'search/07-context-assembly',
      verdict: 'depends',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en', budget: true },
      mine: [
        { key: 'ms', mode: 'floor', unit: 'ms', label: t('My latency budget', '내 응답 시간 목표'), from: 'budget' },
        { key: 'k', mode: 'exact', unit: '', label: t('Results my app shows or passes to the model', '애플리케이션이 보여 주거나 모델에 넘기는 결과 수') },
      ],
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Fix the latency target and how many documents the model reads first, then compare quality under those limits.",
        "목표 응답 시간과 모델에 넘길 문서 수를 먼저 정하고, 그 조건 안에서 검색 품질을 비교하세요.",
      ),
      claim: t(
        'Just pick the search method with the best average score',
        '평균 점수가 가장 높은 검색 방식을 고르면 된다',
      ),
      context: t(
        'Retrieval for RAG is often compared using a single quality metric such as nDCG.',
        'RAG의 검색 방식을 정할 때 nDCG 같은 평균 지표 하나로 비교하는 경우가 많습니다.',
      ),
      takeaway: (f) => {
        const g = f.deadline.grid;
        return t(
          `Count a success only when a relevant document arrives in time. Passing five documents, ${short[g['5/10'].best]} won at 10 ms and ${short[g['5/20'].best]} at 20 ms. Passing one document with a 1 s budget, ${short[g['1/1000'].best]} came first.`,
          `정답 문서가 목표 시간 안에 도착한 경우만 성공으로 세면 결과가 달라집니다. 상위 5개를 넘길 때 목표가 10ms면 ${short[g['5/10'].best]}, 20ms면 ${short[g['5/20'].best]}의 성공 건수가 가장 많았습니다. 1개만 넘기고 1초까지 기다릴 수 있으면 ${short[g['1/1000'].best]} 방식이 가장 많았습니다.`,
        );
      },
      controls: [
        {
          key: 'ms',
          label: t('Latency budget', '목표 응답 시간'),
          options: [5, 10, 20, 50, 550, 1000].map((v) => [String(v), v + ' ms']),
          initial: '10',
        },
        {
          key: 'k',
          label: t('Documents passed to the model', '모델에 넘길 문서'),
          options: [
            ['5', t('Top 5', '상위 5개')],
            ['1', t('Top 1', '상위 1개')],
          ],
        },
      ],
      chart: (f, s) => {
        const d = f.deadline;
        const cell = d.grid[s.k + '/' + s.ms];
        return [
          {
            type: 'bars',
            title: t(
              `Queries with a relevant document in the top ${s.k} within ${s.ms} ms`,
              `${s.ms}ms 안에 상위 ${s.k}개에 정답 문서를 담아 보낸 쿼리`,
            ),
            max: d.queries,
            rows: ['bm25', 'dense', 'hybrid', 'rerank'].map((m) => {
              const late = d.p95[m] > +s.ms;
              return {
                label: method[m],
                value: cell[m],
                text: cell[m] + ' / ' + d.queries,
                tone: cell.best === m ? 'hl' : late ? 'mute' : '',
                note: late
                  ? t(`p95 ${fmt(d.p95[m], 1)} ms is over budget`, `p95 ${fmt(d.p95[m], 1)}ms로 목표 초과`)
                  : cell.best === m
                    ? t('Most on time among methods within budget at p95', 'p95가 목표 안인 방식 중 최다')
                    : '',
              };
            }),
          },
        ];
      },
      why: (f) => {
        const p = f.deadline.p95;
        return [
          [
            'measured',
            t(
              `Measured p95: BM25 ${fmt(p.bm25, 1)} ms, vector ${fmt(p.dense, 1)} ms, hybrid ${fmt(p.hybrid, 1)} ms, hybrid plus reranker ${fmt(p.rerank, 1)} ms.`,
              `측정한 p95는 BM25 ${fmt(p.bm25, 1)}ms, 벡터 ${fmt(p.dense, 1)}ms, 하이브리드 ${fmt(p.hybrid, 1)}ms, 하이브리드 + reranker ${fmt(p.rerank, 1)}ms였습니다.`,
            ),
          ],
          [
            'note',
            t(
              'A document that arrives late, or ranks below what the application passes on, never reaches the model.',
              '늦게 도착했거나 모델에 넘기는 범위 밖에 있는 문서는 답변에 쓰이지 않습니다.',
            ),
          ],
        ];
      },
      scope: t(
        'One Mac, one sequential run per query and method. The budgets were chosen after measuring, for illustration. Concurrency and answer generation were not measured.',
        'Mac 한 대에서 쿼리와 검색 방식마다 한 번씩 순차 실행한 결과입니다. 목표 시간은 측정한 뒤 설명을 위해 정했고, 동시 요청과 답변 생성 시간은 측정하지 않았습니다.',
      ),
    },
    {
      id: 'rerank-all',
      topic: 'quality',
      lab: '010',
      route: 'native/?lab=010',
      notes: 'search/12-context-metrics',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("300 queries, replayed", "쿼리 300개, 기존 순위로 재계산"), small: false },
      action: t(
        "Test a simple rule, such as reranking only when the keyword and vector top results differ, on your own queries before reranking everything.",
        "모든 검색에 reranker를 붙이기 전에, 키워드와 벡터 검색의 1위가 다를 때만 rerank하는 식의 간단한 조건을 실제 쿼리로 먼저 시험해 보세요.",
      ),
      claim: t(
        'Reranking only pays off if you apply it to every query',
        'Reranking은 모든 쿼리에 적용해야 효과가 있다',
      ),
      context: t(
        "A reranker is the slowest step in the pipeline. Does every query need it?",
        "Reranker는 검색 파이프라인에서 가장 느린 단계입니다. 모든 검색에 붙여야 할까요?",
      ),
      takeaway: (f) => {
        const p = f.native.selective;
        return t(
          `Reranking all ${p.calls.rerank} queries gave nDCG@10 ${n4(p.ndcg.rerank)}, below hybrid without reranking at ${n4(p.ndcg.hybrid)}. Reranking only when the first keyword and vector results disagreed took ${p.calls['1']} calls and scored ${n4(p.ndcg['1'])}.`,
          `쿼리 ${p.calls.rerank}개를 모두 rerank했더니 nDCG@10은 ${ro(n4(p.ndcg.rerank))} rerank하지 않은 하이브리드의 ${n4(p.ndcg.hybrid)}보다 낮았습니다. 키워드와 벡터 검색의 1위가 다를 때만 rerank하면 호출 ${p.calls['1']}번으로 ${was(n4(p.ndcg['1']))}.`,
        );
      },
      controls: [
        {
          key: 'policy',
          label: t('Rerank when', 'Rerank 조건'),
          options: [
            ['hybrid', t('Never', '안 함')],
            ['10', t('No overlap in the top 10', '상위 10개가 하나도 겹치지 않을 때')],
            ['3', t('No overlap in the top 3', '상위 3개가 겹치지 않을 때')],
            ['1', t('Top results differ', '1위가 서로 다를 때')],
            ['rerank', t('Always', '항상')],
          ],
          initial: '1',
        },
      ],
      chart: (f, s) => {
        const p = f.native.selective;
        const order = ['hybrid', '10', '5', '3', '1', 'rerank'];
        const name = (k) =>
          k === 'hybrid'
            ? t('Never', '안 함')
            : k === 'rerank'
              ? t('Always', '항상')
              : t(`No overlap in top ${k}`, `상위 ${k}개 겹침 없음`);
        return [
          {
            type: 'dots',
            title: t('Mean nDCG@10', '평균 nDCG@10'),
            domain: [0.675, 0.705],
            rows: order.map((k) => ({
              label: name(k),
              value: p.ndcg[k],
              text: n4(p.ndcg[k]),
              tone: k === s.policy ? 'hl' : '',
            })),
          },
          {
            type: 'bars',
            title: t('Reranker calls, out of 300 queries', '쿼리 300개 중 reranker 호출 수'),
            max: 300,
            rows: order.map((k) => ({
              label: name(k),
              value: p.calls[k],
              text: fmt(p.calls[k]),
              tone: k === s.policy ? 'hl' : '',
            })),
          },
        ];
      },
      why: (f) => {
        const ci = f.native.selective.ci;
        return [
          [
            'measured',
            t(
              `Compared with hybrid alone, every rule's 95% interval includes zero (always reranking: ${range(ci.rerank)}). None of them is clearly better, and reranking everything did not help.`,
              `하이브리드만 쓴 경우와 비교한 95% 신뢰구간은 모든 조건에서 0을 포함합니다(항상 rerank: ${range(ci.rerank)}). 어느 조건이 확실히 낫다고 할 수 없고, 전부 rerank해도 나아지지 않았습니다.`,
            ),
          ],
          [
            'note',
            t(
              'The rule assumes that when both searches agree on the top result, reranking adds little.',
              '두 검색이 같은 문서를 1위로 꼽았다면 rerank해도 얻을 것이 적다는 가정에서 나온 조건입니다.',
            ),
          ],
        ];
      },
      scope: t(
        'A simulation over the rankings recorded in lab 002. Call counts are computed. Actual cost savings were not measured.',
        '실험 002에서 기록한 순위로 다시 계산한 시뮬레이션입니다. 호출 수는 계산값이고 실제 비용 절감액은 측정하지 않았습니다.',
      ),
    },
    {
      id: 'basic-hybrid',
      topic: 'es',
      lab: '011',
      route: 'hybrid/',
      notes: 'search/06-retrieval-layer',
      verdict: 'partly',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en', basic: true },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "On Basic, fetch both lists with query plus knn or _msearch and normalize before merging in the application. Do not add raw scores.",
        "Basic에서는 query + knn이나 _msearch로 두 결과를 받아 애플리케이션에서 정규화한 뒤 합치세요. 원래 점수를 그대로 더하면 안 됩니다.",
      ),
      claim: t(
        'Hybrid search does not work on a Basic license',
        'Basic 라이선스에서는 하이브리드 검색을 쓸 수 없다',
      ),
      context: t(
        "Whether hybrid search is possible on a Basic license comes up often.",
        "Basic 라이선스에서 키워드 검색과 벡터 검색을 합칠 수 있는지 자주 묻습니다.",
      ),
      takeaway: (f) => {
        const b = f.basic;
        return t(
          `On Elasticsearch 9.6.0 Basic, query + knn and _msearch both returned 200. Combining the two lists in the application scored nDCG@10 ${n4(b.ndcg.basic.client_linear)}, the same as the built-in Linear retriever on Trial. The built-in RRF and Linear retrievers returned 403 on Basic.`,
          `Elasticsearch 9.6.0 Basic에서 query + knn과 _msearch는 모두 200을 반환했습니다. 두 결과를 애플리케이션에서 Linear 방식으로 합치자 nDCG@10이 ${ro(n4(b.ndcg.basic.client_linear))} Trial의 내장 Linear retriever와 같았습니다. 내장 RRF retriever와 Linear retriever는 Basic에서 403을 반환했습니다.`,
        );
      },
      controls: [
        {
          key: 'tier',
          label: t('Node', '노드'),
          options: [
            ['basic', 'Basic'],
            ['trial', 'Trial'],
          ],
        },
      ],
      chart: (f, s) => {
        const b = f.basic;
        const names = {
          bm25: 'BM25',
          knn: 'kNN',
          sum: t('query + knn, raw score sum', 'query + knn, 점수 그대로 합산'),
          weighted: t('query + knn, boosts', 'query + knn, boost 조정'),
          client_rrf: t('App-side RRF (_msearch)', '애플리케이션 RRF (_msearch)'),
          client_linear: t('App-side Linear (_msearch)', '애플리케이션 Linear (_msearch)'),
          rrf: t('Built-in RRF retriever', '내장 RRF retriever'),
          linear: t('Built-in Linear retriever', '내장 Linear retriever'),
        };
        return [
          {
            type: 'dots',
            title: t('nDCG@10 by request type', '요청 방식별 nDCG@10'),
            domain: [0.64, 0.72],
            rows: b.methods.map((m) => {
              const ok = b.status[s.tier][m] === 200;
              return {
                label: names[m],
                value: ok ? b.ndcg[s.tier][m] : null,
                text: ok ? n4(b.ndcg[s.tier][m]) : t('HTTP 403 · license error', 'HTTP 403 · 라이선스 오류'),
                tone: ok ? (m.includes('linear') ? 'hl' : '') : 'warn',
              };
            }),
          },
        ];
      },
      why: (f) => {
        const b = f.basic;
        const cut = 1 - b.bytes.linear / b.bytes.client_linear;
        return [
          [
            'measured',
            t(
              `On the same Trial node, the built-in Linear retriever moved ${fmt(b.bytes.linear)} bytes of request and response body per search, against ${fmt(b.bytes.client_linear)} for the app-side version, about ${pct(cut, 0)} less.`,
              `같은 Trial 노드에서 검색 1건당 요청·응답 본문 크기는 내장 Linear retriever가 ${fmt(b.bytes.linear)}바이트로, 애플리케이션에서 합친 방식의 ${fmt(b.bytes.client_linear)}바이트보다 약 ${pct(cut, 0)} 작았습니다.`,
            ),
          ],
          [
            'measured',
            t(
              `Adding raw scores (query + knn) scored ${n4(b.ndcg.basic.sum)}, below normalized Linear at ${n4(b.ndcg.basic.client_linear)}.`,
              `점수를 그대로 더한 query + knn은 ${ro(n4(b.ndcg.basic.sum))} 정규화한 Linear의 ${n4(b.ndcg.basic.client_linear)}보다 낮았습니다.`,
            ),
          ],
          [
            'note',
            t(
              'Fusing in the application means fetching both lists and writing normalization and tie handling yourself.',
              '애플리케이션에서 합치려면 두 결과를 모두 받아 와야 하고, 점수 정규화와 동점 처리도 직접 구현해야 합니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Two fresh local single-node clusters with a 1 GiB heap each. We did not benchmark a paid deployment or evaluate pricing.',
        'JVM heap 1 GiB인 로컬 단일 노드 클러스터 두 개에서 측정했습니다. 유료 배포 환경의 성능이나 가격은 평가하지 않았습니다.',
      ),
    },
    {
      id: 'tie-order',
      topic: 'es',
      lab: '011',
      route: 'hybrid/?q=507#detail',
      notes: 'search/06-retrieval-layer',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en', paid: true },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Agree on a tie-break rule before comparing your RRF with the built-in one.",
        "직접 구현한 RRF와 내장 RRF를 비교하기 전에 동점 처리 규칙부터 맞추세요.",
      ),
      claim: t(
        'If your app and Elasticsearch rank RRF results differently, one of them is wrong',
        '애플리케이션과 Elasticsearch의 RRF 순위가 다르면 둘 중 하나는 잘못 구현된 것이다',
      ),
      context: t(
        'Teams that compare a hand-written RRF with the built-in one are often surprised by different orders.',
        '직접 구현한 RRF를 내장 RRF와 비교해 보면 순서가 달라서 원인을 찾느라 시간을 쓰는 경우가 있습니다.',
      ),
      takeaway: (f) => {
        const a = f.basic.tieAudit.rrf;
        return t(
          `The order of the top ten differed on ${a.queries} of 300 queries, yet all ${a.positions} changed positions held tied scores. In query 507, two documents both scored 1/61 + 1/62.`,
          `쿼리 300개 중 ${a.queries}개에서 상위 10개의 순서가 달랐지만, 순서가 바뀐 ${a.positions}곳은 모두 점수가 같은 동점이었습니다. 507번 쿼리에서는 두 문서의 점수가 모두 1/61 + 1/62였습니다.`,
        );
      },
      controls: [
        {
          key: 'm',
          label: t('Method', '결합 방식'),
          options: [
            ['rrf', 'RRF'],
            ['linear', 'Linear'],
          ],
        },
      ],
      chart: (f, s) => {
        const a = f.basic.tieAudit[s.m];
        return [
          {
            type: 'bars',
            title: t('App-side vs built-in, same Trial index', '같은 Trial 인덱스에서 직접 구현과 내장 기능 비교'),
            max: 300,
            rows: [
              {
                label: t('Queries with a different order', '순서가 다른 쿼리'),
                value: a.queries,
                text: a.queries + ' / 300',
                tone: 'warn',
              },
              {
                label: t('Queries with a different top-ten set', '상위 10개 구성이 다른 쿼리'),
                value: a.sets,
                text: a.sets + ' / 300',
              },
            ],
          },
          {
            type: 'bars',
            title: t('Changed positions that were ties', '순서가 바뀐 위치 중 동점인 곳'),
            max: Math.max(a.positions, 1),
            rows: [
              {
                label: t('Tied scores', '동점'),
                value: a.ties,
                text: a.ties + ' / ' + a.positions,
                tone: 'hl',
              },
            ],
          },
        ];
      },
      why: () => [
        [
          'measured',
          t(
            'Sorting ties by numeric document ID reproduced the Elasticsearch order on all 300 queries. This is a post-hoc simulation on one index built in ascending ID order.',
            '동점인 문서를 문서 ID 순으로 정렬하자 쿼리 300개 모두 Elasticsearch와 같은 순서가 나왔습니다. ID 순으로 색인한 인덱스 하나에서 결과를 보고 나서 맞춰 본 것입니다.',
          ),
        ],
        [
          'note',
          t(
            'RRF uses only ranks, so ties are common. Do not assume Elasticsearch guarantees a tie order.',
            'RRF는 순위만 쓰기 때문에 동점이 자주 생깁니다. Elasticsearch가 동점 문서의 순서를 보장한다고 가정하면 안 됩니다.',
          ),
        ],
      ],
      scope: t(
        'Elasticsearch 9.6.0 Trial, one shard force-merged to one segment, 50 results per list and rank_constant 60.',
        'Elasticsearch 9.6.0 Trial, shard 1개, segment 1개로 force merge, 검색 결과당 50개, rank_constant 60 조건입니다.',
      ),
    },
    {
      id: 'linear-vs-rrf',
      topic: 'es',
      lab: 'es',
      route: 'native/',
      notes: 'search/06-retrieval-layer',
      verdict: 'unproven',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en', paid: true },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Tune weights on one set of queries and compare the two methods on a held-out set.",
        "가중치는 튜닝용 쿼리로 정하고, 따로 떼어 둔 검증용 쿼리로 두 방식을 비교하세요.",
      ),
      claim: t('Linear fusion beats RRF', '하이브리드 검색에서는 Linear가 RRF보다 낫다'),
      context: t(
        "Hybrid search needs a choice between Linear, which normalizes scores, and RRF, which adds ranks.",
        "하이브리드 검색을 구성하려면 점수를 정규화해 합치는 Linear와 순위로 합치는 RRF 중 하나를 골라야 합니다.",
      ),
      takeaway: (f) => {
        const x = f.native.fusion;
        return t(
          `Linear averaged ${n4(x.linear.ndcg)} and RRF ${n4(x.rrf.ndcg)}. Their 95% intervals of gain over BM25 overlap, this run never tested the two directly, and Linear used fixed 0.5 weights. Treat it as undecided.`,
          `평균 nDCG@10은 Linear ${n4(x.linear.ndcg)}, RRF ${was(n4(x.rrf.ndcg))}. 하지만 BM25 대비 개선 폭의 95% 신뢰구간이 겹치고, 두 방식을 직접 비교한 검정도 하지 않았으며, Linear 가중치는 0.5로 고정했습니다. 이 데이터로는 어느 쪽이 낫다고 판단할 수 없습니다.`,
        );
      },
      controls: [
        {
          key: 'view',
          label: t('Show', '보기'),
          options: [
            ['avg', t('Averages only', '평균만')],
            ['ci', t('With 95% confidence intervals', '95% 신뢰구간 포함')],
          ],
        },
      ],
      chart: (f, s) => {
        const x = f.native.fusion;
        const rows = [
          ['rrf', 'RRF'],
          ['linear', 'Linear'],
          ['rerank', t('RRF + reranker', 'RRF + reranking')],
        ];
        return [
          {
            type: 'dots',
            title: t('Gain in nDCG@10 over BM25', 'BM25 대비 nDCG@10 개선 폭'),
            domain: [-0.02, 0.08],
            zero: 0,
            rows: rows.map(([k, label]) => ({
              label,
              value: x[k].delta,
              ci: s.view === 'ci' ? x[k].ci : null,
              text: s.view === 'ci' ? signed(x[k].delta) + '  [' + range(x[k].ci) + ']' : signed(x[k].delta),
              tone: k === 'linear' ? 'hl' : '',
            })),
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `Both put a relevant document in the top five for ${f.native.fusion.linear.hits5} of 300 queries.`,
            `상위 5개 안에 정답 문서가 들어온 쿼리는 두 방식 모두 300개 중 ${f.native.fusion.linear.hits5}개였습니다.`,
          ),
        ],
        [
          'note',
          t(
            'Separate intervals against BM25 cannot show a difference between the two methods.',
            '각 방식을 BM25와 비교한 신뢰구간만으로는 두 방식 사이의 차이를 말할 수 없습니다.',
          ),
        ],
      ],
      scope: t(
        'Elasticsearch 9.6.0 Trial, built-in retrievers, rank_window_size 50, rank_constant 60, Linear with min–max normalization and equal weights.',
        'Elasticsearch 9.6.0 Trial의 내장 retriever, rank_window_size 50, rank_constant 60 조건입니다. Linear는 min–max 정규화와 동일 가중치를 썼습니다.',
      ),
    },
    {
      id: 'int8-quality',
      topic: 'es',
      lab: '005',
      route: 'native/?lab=005&id=198',
      notes: 'search/06-retrieval-layer',
      verdict: 'true',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("300 queries, 5,183 vectors", "쿼리 300개, 벡터 5,183개"), small: false },
      action: t(
        "Measure overlap with exact kNN and a relevance metric on your own vectors before switching.",
        "적용하기 전에 실제 데이터의 벡터로 exact kNN 대비 겹침률과 relevance 지표를 함께 측정하세요.",
      ),
      claim: t(
        'Compressing vectors to int8 barely changes the results',
        '벡터를 int8로 양자화해도 검색 결과는 거의 같다',
      ),
      context: t(
        'When teams consider quantization, the first worry is lost accuracy.',
        '벡터 양자화를 검토할 때 가장 먼저 걱정하는 것은 정확도 손실입니다.',
      ),
      takeaway: (f) => {
        const v = f.native.vectors;
        return t(
          `For 5,183 vectors of 384 dimensions, the int8 HNSW top ten overlapped the exact top ten by ${pct(v.int8.overlap10)} (float HNSW ${pct(v.float.overlap10)}). nDCG@10 was ${n4(v.int8.ndcg)} versus ${n4(v.float.ndcg)}.`,
          `384차원 벡터 5,183개에서 int8 HNSW의 상위 10개는 exact kNN 상위 10개와 평균 ${pct(v.int8.overlap10)} 겹쳤습니다(float HNSW는 ${pct(v.float.overlap10)}). nDCG@10은 int8이 ${n4(v.int8.ndcg)}, float이 ${was(n4(v.float.ndcg))}.`,
        );
      },
      controls: [
        {
          key: 'metric',
          label: t('Show', '보기'),
          options: [
            ['overlap', t('Overlap with exact', 'Exact kNN과 겹침')],
            ['hits', t('Relevant doc in top 5', '상위 5개 내 정답')],
            ['p95', 'p95'],
          ],
        },
      ],
      chart: (f, s) => {
        const v = f.native.vectors;
        const keys = [
          ['exact', t('Exact kNN (all vectors)', 'Exact kNN (전체 비교)')],
          ['float', 'float HNSW'],
          ['int8', 'int8 HNSW'],
        ];
        if (s.metric === 'hits')
          return [
            {
              type: 'bars',
              title: t('Queries with a relevant document in the top 5', '상위 5개 안에 정답 문서가 있는 쿼리'),
              max: 300,
              rows: keys.map(([k, label]) => ({ label, value: v[k].hits5, text: v[k].hits5 + ' / 300', tone: k === 'int8' ? 'hl' : '' })),
            },
          ];
        if (s.metric === 'p95')
          return [
            {
              type: 'bars',
              title: t('p95 per search, ms', '검색 1건당 p95 (ms)'),
              max: 3,
              rows: keys.map(([k, label]) => ({ label, value: v[k].p95, text: fmt(v[k].p95, 2) + ' ms', tone: k === 'int8' ? 'hl' : '' })),
            },
          ];
        return [
          {
            type: 'bars',
            title: t('Average overlap with the exact kNN top 10', 'Exact kNN 상위 10개와 평균 겹침률'),
            max: 1,
            rows: keys.map(([k, label]) => ({ label, value: v[k].overlap10, text: pct(v[k].overlap10), tone: k === 'int8' ? 'hl' : '' })),
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `Queries with a relevant document in the top five: float ${f.native.vectors.float.hits5}, int8 ${f.native.vectors.int8.hits5}.`,
            `상위 5개 안에 정답 문서가 있는 쿼리는 float ${f.native.vectors.float.hits5}개, int8 ${f.native.vectors.int8.hits5}개였습니다.`,
          ),
        ],
        [
          'docs',
          t(
            'Elastic recommends a quantized index for float vectors with 384 or more dimensions.',
            'Elastic 문서는 384차원 이상의 float 벡터에 양자화 인덱스를 권장합니다.',
          ),
        ],
        [
          'note',
          t(
            'Overlap says how similar the lists are, not how relevant they are.',
            '겹침률은 두 결과가 얼마나 비슷한지를 보여 줄 뿐, 결과가 관련 있는지를 보여 주지는 않습니다.',
          ),
        ],
      ],
      scope: t(
        'all-MiniLM-L6-v2, 384 dimensions, cosine, m 16, ef_construction 100, k 50, num_candidates 100, one merged segment.',
        'all-MiniLM-L6-v2 384차원, cosine, m 16, ef_construction 100, k 50, num_candidates 100, segment 1개 조건입니다.',
      ),
    },
    {
      id: 'int8-disk',
      topic: 'es',
      lab: '005',
      route: 'native/?lab=005',
      notes: 'search/06-retrieval-layer',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("5,183 vectors", "벡터 5,183개"), small: false },
      action: t(
        "Size disk and memory separately. int8 reduces the memory needed for fast search and adds to disk.",
        "디스크와 메모리는 따로 계산하세요. int8은 빠른 검색에 필요한 메모리는 줄이지만 디스크 사용량은 늘립니다.",
      ),
      claim: t(
        'int8 quantization cuts vector disk usage to a quarter',
        'int8로 양자화하면 벡터의 디스크 사용량이 4분의 1로 줄어든다',
      ),
      context: t(
        "float takes 4 bytes per dimension and int8 takes 1, and disk sizing often starts from that ratio.",
        "float은 차원당 4바이트, int8은 1바이트입니다. 디스크 사이징도 이 비율로 계산하는 경우가 많습니다.",
      ),
      takeaway: (f) => {
        const d = f.native.diskBytes;
        return t(
          `_disk_usage reported ${mb(d.float)} for the float field and ${mb(d.int8)} for the int8 field, ${pct(d.int8 / d.float - 1)} more. Elasticsearch keeps the original float vectors and adds the int8 copy.`,
          `_disk_usage로 측정한 벡터 필드 크기는 float ${mb(d.float)}, int8 ${mb(d.int8)}로 int8이 ${pct(d.int8 / d.float - 1)} 컸습니다. Elasticsearch는 원본 float 벡터를 그대로 두고 int8 벡터를 추가로 저장합니다.`,
        );
      },
      controls: [
        {
          key: 'view',
          label: t('Show', '보기'),
          options: [
            ['disk', t('Disk, measured', '디스크 (측정)')],
            ['ram', t('Memory for fast search, estimated', '빠른 검색에 필요한 메모리 (추정)')],
          ],
        },
      ],
      chart: (f, s) => {
        const src = s.view === 'ram' ? f.native.ramEstimate : f.native.diskBytes;
        const max = Math.max(src.float, src.int8) * 1.05;
        return [
          {
            type: 'bars',
            title:
              s.view === 'ram'
                ? t('Off-heap RAM from the documented formula, incl. HNSW graph', '문서 계산식으로 추정한 off-heap RAM (HNSW 그래프 포함)')
                : t('Vector field size from _disk_usage', '_disk_usage로 측정한 벡터 필드 크기'),
            max,
            rows: [
              { label: 'float HNSW', value: src.float, text: mb(src.float) },
              { label: 'int8 HNSW', value: src.int8, text: mb(src.int8), tone: s.view === 'ram' ? 'good' : 'warn' },
            ],
          },
        ];
      },
      why: (f) => {
        const r = f.native.ramEstimate;
        return [
          [
            'docs',
            t(
              'Elastic documents that int8 cuts the memory needed for fast search by 4x and increases disk usage for the field by up to 25%, because both quantized and raw vectors are stored.',
              'Elastic 문서에 따르면 int8은 빠른 검색에 필요한 메모리를 4분의 1로 줄이고, 원본 벡터와 양자화 벡터를 함께 저장하므로 해당 필드의 디스크 사용량은 최대 25% 늘어납니다.',
            ),
          ],
          [
            'estimate',
            t(
              `With the documented formula, ${fmt(r.documents)} vectors need about ${mb(r.float)} of off-heap RAM as float and ${mb(r.int8)} as int8. This is an estimate, not a measurement.`,
              `문서의 계산식을 적용하면 벡터 ${fmt(r.documents)}개에 필요한 off-heap RAM은 float ${mb(r.float)}, int8 ${mb(r.int8)} 정도입니다. 측정값이 아니라 추정값입니다.`,
            ),
          ],
          [
            'note',
            t(
              `The measured increase, ${pct(f.native.diskBytes.int8 / f.native.diskBytes.float - 1)}, is slightly above the documented maximum of 25%. The cause of that small gap was not investigated.`,
              `측정한 증가율은 ${pct(f.native.diskBytes.int8 / f.native.diskBytes.float - 1)}로 문서의 최대 25%보다 조금 큽니다. 이 작은 차이의 원인은 따로 확인하지 않았습니다.`,
            ),
          ],
        ];
      },
      scope: t(
        'One index of 5,183 documents on Elasticsearch 9.6.0. _disk_usage includes stored vectors and does not show resident memory.',
        'Elasticsearch 9.6.0에서 문서 5,183건을 담은 인덱스 하나를 측정했습니다. _disk_usage는 저장된 벡터까지 포함하며 실제 메모리 사용량은 보여 주지 않습니다.',
      ),
    },
    {
      id: 'post-filter',
      topic: 'es',
      lab: '006',
      route: 'native/?lab=006&id=1',
      notes: 'search/06-retrieval-layer',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'en' },
      sample: { text: t("300 queries", "쿼리 300개"), small: false },
      action: t(
        "Put filters that must always hold, such as access rules, inside the kNN filter.",
        "접근 권한처럼 반드시 지켜야 하는 조건은 kNN 안의 filter에 넣으세요.",
      ),
      claim: t(
        'Filtering after a vector search gives the same results',
        '벡터 검색을 먼저 하고 나중에 필터를 걸어도 결과는 같다',
      ),
      context: t(
        "A kNN search needs a place for its filter, and filtering the results afterwards is a common setup.",
        "kNN 검색에서는 필터를 어디에 둘지 정해야 합니다. 검색 결과를 받은 뒤 거르는 구성도 많이 씁니다.",
      ),
      takeaway: (f) => {
        const x = f.native.filter;
        return t(
          `With a filter that keeps 10% of the documents, a filter inside kNN matched ${pct(x.filtered.overlap10)} of the exact filtered top ten. Filtering after kNN matched only ${pct(x.post.overlap10)}. The rest of the slots were empty.`,
          `문서의 10%만 남기는 필터를 kNN 안에 넣었을 때는 필터를 건 exact kNN 상위 10개와 ${pct(x.filtered.overlap10)} 일치했습니다. kNN 뒤에 걸렀을 때는 ${pct(x.post.overlap10)}만 일치했고 나머지 자리는 비었습니다.`,
        );
      },
      controls: [
        {
          key: 'metric',
          label: t('Show', '보기'),
          options: [
            ['overlap', t('Match with exact top 10', 'Exact kNN 상위 10개와 일치')],
            ['p95', 'p95'],
          ],
        },
      ],
      chart: (f, s) => {
        const x = f.native.filter;
        const rows = [
          ['pre', t('Exact kNN with filter', '필터 + exact kNN')],
          ['filtered', t('Filter inside kNN', 'kNN 안에 필터')],
          ['post', t('Filter after kNN', 'kNN 뒤에 필터')],
        ];
        if (s.metric === 'p95')
          return [
            {
              type: 'bars',
              title: t('p95 per search, ms', '검색 1건당 p95 (ms)'),
              max: 2,
              rows: rows.map(([k, label]) => ({ label, value: x[k].p95, text: fmt(x[k].p95, 2) + ' ms', tone: k === 'post' ? 'warn' : k === 'filtered' ? 'hl' : '' })),
            },
          ];
        return [
          {
            type: 'bars',
            title: t('Average match with the filtered exact kNN top 10', '필터를 건 exact kNN 상위 10개와 평균 일치율'),
            max: 1,
            rows: rows.map(([k, label]) => ({ label, value: x[k].overlap10, text: pct(x[k].overlap10), tone: k === 'post' ? 'warn' : k === 'filtered' ? 'hl' : '' })),
          },
        ];
      },
      why: () => [
        [
          'docs',
          t(
            'A filter outside the kNN search runs after it and can leave fewer than k. In 9.6, a filter inside the knn clause, knn query or knn retriever is applied during the search when Elasticsearch estimates that under 70% of the vectors match (index.dense_vector.post_filter_selectivity_threshold, default 0.7). Above that, it searches without the filter, gathers extra candidates and then filters. The 10% filter here was applied during the search.',
            'kNN 밖에 둔 필터는 검색이 끝난 뒤에 적용되므로 k개보다 적게 남을 수 있습니다. 9.6에서는 knn 절, knn query, knn retriever 안의 filter도 조건에 맞는 벡터가 70% 미만으로 추정될 때만 검색 중에 적용합니다(index.dense_vector.post_filter_selectivity_threshold, 기본값 0.7). 그 이상이면 필터 없이 후보를 더 모은 뒤 거릅니다. 이번 10% 필터는 검색 중에 적용되는 경우입니다.',
          ),
        ],
        [
          'docs',
          t(
            'Filtering afterwards is still reasonable when the filter matches most documents.',
            '필터 조건에 대부분의 문서가 해당된다면 나중에 거르는 방식도 괜찮은 선택입니다.',
          ),
        ],
      ],
      scope: t(
        'The filter keeps documents whose ID ends in 0. It does not model access control.',
        '필터는 문서 ID 끝자리가 0인 문서만 남깁니다. 실제 권한 제어를 재현한 실험은 아닙니다.',
      ),
    },
    {
      id: 'model-swap',
      topic: 'es',
      lab: 'notes',
      route: notesLab('labs/search/model-dependency'),
      notes: 'search/08-model-dependency',
      verdict: 'false',
      version: "Elastic Cloud Hosted 9.5.5",
      fit: { work: ['search', 'rag'], lang: 'ko', paid: true },
      sample: { text: t("65 sections", "매뉴얼 섹션 65개"), small: false },
      action: t(
        "To change models, build a new index with the new model and switch an alias.",
        "모델을 바꿀 때는 새 인덱스에 다시 색인한 뒤 alias를 전환하세요.",
      ),
      claim: t(
        'If the dimensions match, you can point inference_id at a new model',
        '차원이 같은 임베딩 모델이면 inference_id만 바꿔도 된다',
      ),
      context: t(
        "From 9.3 the inference_id of a semantic_text field can be changed with a mapping update. Is that enough to change models?",
        "9.3부터 semantic_text 필드의 inference_id를 mapping 업데이트로 바꿀 수 있습니다. 이것만으로 임베딩 모델을 교체해도 될까요?",
      ),
      takeaway: (f) => {
        const m = f.notesRuns.modelSwap;
        return t(
          `The mapping update from jina-embeddings-v3 to v5 small, both 1024 dimensions, was accepted. The right section ranked first for ${pct(m.before.section)} of questions before and ${pct(m.swapped.section)} after. Reindexing into a new index with v5 small gave ${pct(m.reindexed.section)}.`,
          `jina-embeddings-v3로 색인한 인덱스의 inference_id를 같은 1024차원인 v5 small로 바꾸는 요청은 성공했습니다. 하지만 정답 섹션이 1위인 질문의 비율은 ${pct(m.before.section)}에서 ${pct(m.swapped.section)}로 떨어졌습니다. 새 인덱스에 v5 small로 다시 색인하면 ${pct(m.reindexed.section)}였습니다.`,
        );
      },
      controls: [
        {
          key: 'unit',
          label: t('Ranked first', '1위 기준'),
          options: [
            ['section', t('Right section', '정답 섹션')],
            ['document', t('Right document', '정답 문서')],
          ],
        },
      ],
      chart: (f, s) => {
        const m = f.notesRuns.modelSwap;
        return [
          {
            type: 'bars',
            title: s.unit === 'section'
              ? t('Questions with the right section first', '정답 섹션이 1위인 질문 비율')
              : t('Questions with the right document first', '정답 문서가 1위인 질문 비율'),
            max: 1,
            rows: [
              ['before', t('Indexed and searched with v3', 'v3로 색인하고 v3로 검색'), ''],
              ['swapped', t('inference_id switched to v5 small', 'inference_id만 v5 small로 변경'), 'warn'],
              ['reindexed', t('New index built with v5 small', '새 인덱스에 v5 small로 재색인'), 'good'],
            ].map(([k, label, tone]) => ({ label, value: m[k][s.unit], text: pct(m[k][s.unit]), tone })),
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            'No error or warning appeared. Switching a 768-dimension index to the 1024-dimension model was rejected, the only case that was refused here.',
            '오류나 경고는 없었습니다. 이 실험에서 요청이 거부된 경우는 768차원 인덱스를 1024차원 모델로 바꾸려 했을 때뿐이었습니다.',
          ),
        ],
        [
          'docs',
          t(
            'Elastic documents that the new endpoint must be compatible with the embeddings already indexed, which usually means the same model.',
            'Elastic 문서는 이미 색인된 임베딩과 호환되는 endpoint, 보통은 같은 모델로만 바꾸라고 안내합니다.',
          ),
        ],
        [
          'note',
          t(
            'Two models with the same dimensions still map text into different vector spaces.',
            '차원이 같아도 모델이 다르면 벡터 공간이 다릅니다.',
          ),
        ],
      ],
      scope: t(
        'Elastic Cloud Hosted 9.5.5 with Jina models on EIS. 65 sections of a fictional internal IT manual.',
        'Elastic Cloud Hosted 9.5.5에서 EIS의 Jina 모델로, 가상의 사내 IT 운영 매뉴얼 섹션 65개를 대상으로 측정했습니다.',
      ),
    },
    {
      id: 'synonym-live',
      topic: 'analysis',
      lab: 'notes',
      route: notesLab('labs/search/synonyms'),
      evidence: [[notesLab('labs/editorial-103/synonym-cache'), t('9.6.0 cache trials', '9.6.0 캐시 실험')]],
      notes: 'search/05-synonyms',
      verdict: 'partly',
      version: "ECH 9.5.5 · Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'ko' },
      sample: { text: t("1 hosted trial and 2 local trials", "클라우드 1회, 로컬 2회"), small: true },
      action: t(
        'After reloading the analyzer, clear the request cache for the affected index with POST <index>/_cache/clear?request=true. Repeat the same query and compare the matching IDs.',
        '분석기를 다시 로드한 뒤 POST <index>/_cache/clear?request=true로 해당 인덱스의 요청 캐시를 비우세요. 같은 검색을 다시 실행해 일치하는 문서 ID를 비교하세요.',
      ),
      claim: t(
        'A Synonyms API update shows up in every search right away',
        'Synonyms API로 동의어 규칙을 바꾸면 모든 검색에 바로 반영된다',
      ),
      context: t(
        "Synonym sets reload without a reindex. Does every request use the new rule right away?",
        "동의어 세트는 재색인 없이 다시 로드됩니다. 그렇다면 바꾼 직후부터 모든 요청에 새 규칙이 적용될까요?",
      ),
      takeaway: (f) => {
        const l = f.notesRuns.synonyms.live;
        return t(
          `Right after adding galaxy ↔ 갤럭시, a _search with size 10 found ${l.searchAfter} document, but the same _count request as before still returned ${l.countAfter}. After clearing the request cache, _count returned ${l.countAfterClear}.`,
          `갤럭시 ↔ galaxy 규칙을 추가한 직후 size 10인 _search는 ${l.searchAfter}건을 찾았습니다. 그런데 추가 전과 같은 본문으로 보낸 _count는 여전히 ${l.countAfter}건이었습니다. request cache를 비우자 _count도 ${l.countAfterClear}건이 됐습니다.`,
        );
      },
      controls: [{ key: 'run', label: t('Local trial', '로컬 실험'), options: [['1', t('Run 1', '1회차')], ['2', t('Run 2', '2회차')]] }],
      chart: (f, s) => {
        const r = f.notesRuns.synonyms.cacheRuns[Number(s.run) - 1];
        const l = f.notesRuns.synonyms.live;
        const n = (v) => t(v + (v === 1 ? ' doc' : ' docs'), v + '건');
        return [
          {
            type: 'bars',
            title: t('ECH 9.5.5 · Matches for galaxy', 'ECH 9.5.5 · galaxy 검색 결과'),
            max: 1,
            rows: [
              { label: t('_count, before the rule', '_count, 규칙 추가 전'), value: l.countBefore, text: n(l.countBefore) },
              { label: t('_search size 10, after the rule', '_search size 10, 추가 직후'), value: l.searchAfter, text: n(l.searchAfter), tone: 'good' },
              { label: t('_count, after the rule', '_count, 추가 직후'), value: l.countAfter, text: n(l.countAfter), tone: 'warn' },
              { label: t('_count, cache cleared', '_count, 캐시 비운 뒤'), value: l.countAfterClear, text: n(l.countAfterClear), tone: 'good' },
            ],
          },
          {
            type: 'bars',
            title: t('Local 9.6.0 · Matches for notebook after reload', '로컬 9.6.0 · 규칙 변경 후 notebook 검색 결과'),
            max: 1,
            rows: [
              [t('Warm _count', '기존 _count'), r.after_count],
              [t('Warm size 0', '기존 size 0'), r.after_zero],
              [t('Size 0, cache bypassed', '캐시 우회, size 0'), r.uncached],
              ['size 10', r.top10],
              [t('_count after clearing', '캐시 삭제 후 _count'), r.clear1_count],
              [t('Size 0 after clearing', '캐시 삭제 후 size 0'), r.clear1_zero],
            ].map(([label, value]) => ({ label, value, text: n(value), tone: value ? 'good' : 'warn' })),
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `The index request cache hit count went from ${f.notesRuns.synonyms.live.cacheHitsBefore} to ${f.notesRuns.synonyms.live.cacheHitsAfter} when that _count ran again, so the old answer came from the cache.`,
            `추가 직후 같은 _count를 보내자 인덱스의 request cache hit_count가 ${f.notesRuns.synonyms.live.cacheHitsBefore}에서 ${f.notesRuns.synonyms.live.cacheHitsAfter}로 올랐습니다. 이전 결과를 캐시에서 돌려준 것입니다.`,
          ),
        ],
        [
          'measured',
          t(
            'In both local runs, repeating the warmed requests returned zero matches. The same size 0 search with request_cache=false found the document. Clearing the cache brought both requests up to one match.',
            '로컬 두 회차 모두 미리 실행해 둔 요청은 0건을 반환했습니다. 같은 size 0 검색에 request_cache=false를 지정하자 1건을 찾았습니다. 캐시를 비우고 나면 두 요청 모두 1건을 반환했습니다.',
          ),
        ],
        [
          'docs',
          t(
            'This matches the documentation. The synonym rule API reloads the analyzers that use the set, and the reload search analyzers API says to clear the request cache afterwards so it does not return responses from the old analyzer.',
            '공식 문서와 같은 결과입니다. 동의어 규칙 API는 세트를 쓰는 analyzer를 다시 로드하고, reload search analyzers API 문서는 그 뒤 request cache를 비워 이전 analyzer로 만든 응답이 나오지 않게 하라고 안내합니다.',
          ),
        ],
      ],
      scope: t(
        'The galaxy trial used Kibana Console on ECH 9.5.5. Each local 9.6.0 trial used a fresh node, one primary shard and one laptop document. Periodic refresh was off. We warmed both requests before changing the synonym.',
        'galaxy는 ECH 9.5.5의 Kibana Console에서 검색했습니다. 로컬 9.6.0에서는 매번 새 노드에 기본 샤드 하나와 laptop 문서 한 건을 준비했습니다. 주기적인 새로 고침을 끄고 동의어를 바꾸기 전에 두 요청을 미리 실행했습니다.',
      ),
    },
    {
      id: 'synonym-strict',
      topic: 'analysis',
      lab: 'notes',
      route: notesLab('labs/search/synonyms'),
      notes: 'search/05-synonyms',
      verdict: 'false',
      version: "Elasticsearch 9.5.7",
      fit: { work: ['search', 'rag'], lang: 'ko' },
      sample: { text: t("1 test index", "테스트 인덱스 1개"), small: true },
      action: t(
        "Validate a new set with lenient: false on an isolated index, then keep production at lenient: true and check the must-match queries after reload.",
        "새 동의어 세트는 별도 인덱스에서 lenient: false로 먼저 검증하세요. 운영 인덱스는 lenient: true로 두고, reload 뒤에 반드시 검색돼야 하는 검색어를 확인하세요.",
      ),
      claim: t(
        'With lenient: false, a synonym rule the analyzer cannot handle is rejected',
        'lenient: false로 두면 처리할 수 없는 동의어 규칙은 저장되지 않는다',
      ),
      context: t(
        "lenient: true drops rules it cannot handle without an error. Does lenient: false keep such a rule out?",
        "lenient: true는 처리하지 못한 규칙을 오류 없이 버립니다. lenient: false로 두면 그런 규칙이 들어오는 것을 막을 수 있을까요?",
      ),
      takeaway: (f) => {
        const s = f.notesRuns.synonyms.strict;
        return t(
          `Adding 그리고, 그러나, which Nori removes entirely, returned "${s.putResult}" and the set kept ${s.rulesStored} rules. Search kept working on the old analyzer. After closing and reopening the index it went ${s.healthAfterReopen}, stayed ${s.healthAfterDelete} after deleting the rule, and only came back after another close and open.`,
          `Nori가 토큰을 모두 제거하는 "그리고, 그러나" 규칙을 넣어도 응답은 "${s.putResult}"였고, 세트에는 규칙 ${s.rulesStored}개가 저장됐습니다. 검색은 이전 analyzer로 계속 동작했습니다. 인덱스를 close 후 open하자 ${s.healthAfterReopen.toUpperCase()}가 됐고, 잘못된 규칙을 지워도 ${s.healthAfterDelete.toUpperCase()}였습니다. 한 번 더 close 후 open해야 정상으로 돌아왔습니다.`,
        );
      },
      chart: (f) => {
        const s = f.notesRuns.synonyms.strict;
        const state = (h) => ({ text: h.toUpperCase(), value: h === 'green' ? 1 : 0, tone: h === 'green' ? 'good' : 'warn' });
        return [
          {
            type: 'bars',
            title: t('Index state at each step (a full bar means searchable)', '단계별 인덱스 상태 (막대가 가득 차면 검색 가능)'),
            max: 1,
            rows: [
              { label: t('Bad rule saved', '잘못된 규칙 저장 직후'), value: 1, text: t('searchable, old analyzer', '검색 가능, 이전 analyzer'), tone: 'good' },
              { label: t('Index closed and reopened', '인덱스 close 후 open'), ...state(s.healthAfterReopen) },
              { label: t('Bad rule deleted', '잘못된 규칙 삭제'), ...state(s.healthAfterDelete) },
              { label: t('Closed and reopened again', '한 번 더 close 후 open'), ...state(s.healthAfterSecondReopen) },
            ],
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `The response only reported the problem inside reload_analyzers_details, as ${f.notesRuns.synonyms.strict.reloadFailed} failed shard.`,
            `문제는 응답의 reload_analyzers_details 안에 실패한 shard ${f.notesRuns.synonyms.strict.reloadFailed}개로만 나타났습니다.`,
          ),
        ],
        [
          'measured',
          t(
            `With decompound_mode mixed and lenient: false, the index was ${f.notesRuns.synonyms.mixedStrict.toUpperCase()} right after creation.`,
            `decompound_mode가 mixed이고 lenient가 false인 인덱스는 생성 직후부터 ${f.notesRuns.synonyms.mixedStrict.toUpperCase()}였습니다.`,
          ),
        ],
        [
          'docs',
          t(
            'The synonym rule API documentation says the API returns an error if a rule is invalid. Here the rule was written in valid Solr format and only became empty after Nori analysis; the API stored it and reported the failure in reload_analyzers_details. This was one index on 9.5.7, so check your own version before relying on either behavior.',
            '동의어 규칙 API 문서는 잘못된 규칙이면 오류를 돌려준다고 설명합니다. 이번 규칙은 Solr 형식으로는 맞고 Nori 분석 뒤에 비는 경우였는데, API는 규칙을 저장하고 실패를 reload_analyzers_details에만 남겼습니다. 9.5.7 인덱스 하나에서 본 결과이므로, 어느 쪽 동작이든 기대기 전에 쓰는 버전에서 확인하세요.',
          ),
        ],
        [
          'note',
          t(
            'A node restart or shard relocation opens the index again in the same way as close and open.',
            '노드 재시작이나 shard 재배치 때도 인덱스를 close 후 open할 때와 같은 방식으로 다시 엽니다.',
          ),
        ],
      ],
      scope: t(
        'Local Elasticsearch 9.5.7 single node with analysis-nori. Closing and reopening the index stands in for a restart.',
        '로컬 Elasticsearch 9.5.7 단일 노드와 analysis-nori를 썼습니다. 인덱스 close 후 open으로 재시작 상황을 재현했습니다.',
      ),
    },
    {
      id: 'nori-modes',
      topic: 'analysis',
      lab: 'notes',
      route: notesLab('labs/replay'),
      notes: 'search/04-korean-analysis',
      verdict: 'partly',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['search', 'rag'], lang: 'ko' },
      sample: { text: t("100,000 products, 2 runs", "상품 10만 건, 2회 측정"), small: false },
      action: t(
        "Use mixed only where you need both the compound and its parts, and check synonym rules and index size with it.",
        "mixed는 복합어와 분해된 단어가 모두 필요할 때만 쓰고, 동의어 규칙과 인덱스 크기를 함께 확인하세요.",
      ),
      claim: t(
        'Nori decompound_mode does not change what search finds',
        'Nori decompound_mode는 무엇을 골라도 검색 결과가 같다',
      ),
      context: t(
        "Nori offers three decompound modes: discard, mixed and none. Does the choice change what search finds?",
        "Nori의 decompound_mode는 discard, mixed, none 세 가지입니다. 어떤 모드를 고르는지에 따라 검색 결과도 달라질까요?",
      ),
      takeaway: (f) => {
        const n = f.notesRuns.nori;
        const same = n.queries.filter((q) => new Set(['discard', 'mixed', 'none'].map((m) => n.match[q][m])).size === 1).length;
        const p = n.match['휴대폰'];
        const grow = n.titleBytes[0].mixed / n.titleBytes[0].discard - 1;
        return t(
          `Across 100,000 products, ${same} of ${n.queries.length} queries returned the same count in discard, mixed and none. 휴대폰 matched ${fmt(p.discard)} in discard against ${fmt(p.mixed)} in the other two, with ${fmt(n.truth['휴대폰'])} products in that category. The title index was about ${pct(grow, 0)} larger with mixed than with discard.`,
          `상품 10만 건에서 검색어 ${n.queries.length}개 중 ${same}개는 discard, mixed, none의 검색 건수가 같았습니다. 휴대폰은 discard에서 ${fmt(p.discard)}건으로 나머지 두 모드의 ${fmt(p.mixed)}건보다 많았고, 실제 휴대폰 카테고리 상품은 ${fmt(n.truth['휴대폰'])}건이었습니다. title 필드의 역색인은 mixed가 discard보다 약 ${pct(grow, 0)} 컸습니다.`,
        );
      },
      controls: [
        {
          key: 'view',
          label: t('Show', '보기'),
          options: [
            ['휴대폰', t('Matches for 휴대폰', '휴대폰 검색 건수')],
            ['이어폰', t('Matches for 이어폰', '이어폰 검색 건수')],
            ['size', t('Title index size', 'title 역색인 크기')],
          ],
        },
      ],
      chart: (f, s) => {
        const n = f.notesRuns.nori;
        const label = { discard: 'discard', mixed: 'mixed', none: 'none', standard: t('standard analyzer', 'standard analyzer') };
        if (s.view === 'size') {
          const b = n.titleBytes[0];
          return [
            {
              type: 'bars',
              title: t('Inverted index bytes for the title field, first run', 'title 필드 역색인 크기 (1회차)'),
              max: Math.max(...n.modes.map((m) => b[m])),
              rows: n.modes.map((m) => ({ label: label[m], value: b[m], text: fmt(b[m] / 1e6, 2) + ' MB', tone: m === 'mixed' ? 'warn' : '' })),
            },
          ];
        }
        const q = n.match[s.view];
        const truth = n.truth[s.view];
        return [
          {
            type: 'bars',
            title: t(`match on "${s.view}" (${fmt(truth)} products in that category)`, `"${s.view}" match 검색 건수 (해당 카테고리 ${fmt(truth)}건)`),
            max: Math.max(truth, ...n.modes.map((m) => q[m])),
            rows: n.modes.map((m) => ({
              label: label[m],
              value: q[m],
              text: t(fmt(q[m]), fmt(q[m]) + '건'),
              tone: q[m] > truth ? 'warn' : q[m] === truth ? 'good' : '',
            })),
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `In a separate 9.5.7 test, the rule 노트북, 랩탑 was silently dropped under mixed and kept under discard and none, because mixed puts 노트북 and 노트 at the same position.`,
            `9.5.7에서 따로 실험했을 때 "노트북, 랩탑" 규칙은 mixed에서만 오류 없이 빠졌고 discard와 none에서는 동작했습니다. mixed는 노트북과 노트를 같은 position에 두기 때문입니다.`,
          ),
        ],
        [
          'measured',
          t(
            `match_phrase on 휴대폰 returned ${fmt(f.notesRuns.nori.phrase['휴대폰'].discard)} in discard, the same as the category.`,
            `휴대폰을 match_phrase로 검색하면 discard에서도 카테고리 상품 수와 같은 ${fmt(f.notesRuns.nori.phrase['휴대폰'].discard)}건이었습니다.`,
          ),
        ],
        [
          'note',
          t(
            'discard splits 휴대폰 into 휴대 and 폰, so the match query seems to also find other products that contain 폰.',
            'discard는 휴대폰을 휴대와 폰으로 나누기 때문에, match 쿼리가 폰이 들어간 다른 상품까지 찾은 것으로 보입니다.',
          ),
        ],
      ],
      scope: t(
        'Local Elasticsearch 9.6.0 with analysis-nori, 100,000 products generated with seed 42, indexed fresh twice. Counts matched across runs; sizes differ slightly.',
        '로컬 Elasticsearch 9.6.0과 analysis-nori로, seed 42로 생성한 상품 10만 건을 처음부터 두 번 색인했습니다. 두 회차의 검색 건수는 같았고 인덱스 크기는 조금 달랐습니다.',
      ),
    },
    {
      id: 'nori-enough',
      topic: 'rag',
      lab: '003',
      route: 'native/?lab=003&id=4',
      notes: 'search/04-korean-analysis',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['rag'], lang: 'ko' },
      mine: [{ key: 'k', mode: 'exact', unit: '', label: t('Articles I pass to the model', '모델에 넘기는 도움말 문서 수') }],
      sample: { text: t("30 tickets", "문의 30건"), small: true },
      action: t(
        "Use keyword search for product codes and exact terms and vector search for paraphrased questions, together.",
        "제품 코드나 정확한 용어는 키워드 검색으로, 다른 표현으로 쓴 문의는 벡터 검색으로 찾도록 둘을 함께 쓰세요.",
      ),
      claim: t(
        'Short Korean questions only need Nori keyword search',
        '짧은 한국어 문의는 Nori 키워드 검색만으로 충분하다',
      ),
      context: t(
        'Some argue that with a well-tuned Korean analyzer, vectors are unnecessary.',
        '한국어 형태소 분석기만 잘 설정하면 벡터 검색은 필요 없다는 의견도 있습니다.',
      ),
      takeaway: (f) => {
        const h = f.korean.hits['5'];
        return t(
          `Of 30 fictional tickets, the right article reached the top five for ${h.nori} with Nori BM25, ${h.large} with BGE-M3 vectors and ${h.rrf} with RRF. Customers rarely use the article's wording.`,
          `가상 문의 30건 중 상위 5개 안에 정답 도움말 문서가 들어온 문의는 Nori BM25 ${h.nori}건, BGE-M3 벡터 ${h.large}건, RRF ${h.rrf}건이었습니다. 고객은 도움말 문서와 다른 표현으로 묻는 경우가 많습니다.`,
        );
      },
      controls: [{ key: 'k', label: t('Articles read', '확인할 도움말 문서'), options: depthOptions, initial: '5' }],
      chart: (f, s) => {
        const h = f.korean.hits[s.k];
        return [
          {
            type: 'bars',
            title: t(`Tickets with the right article in the top ${s.k}`, `상위 ${s.k}개 안에 정답 도움말 문서가 있는 문의`),
            max: f.korean.answerable,
            rows: [
              ['nori', 'Nori BM25'],
              ['large', t('BGE-M3 vector', 'BGE-M3 벡터')],
              ['rrf', 'RRF'],
              ['linear', 'Linear'],
            ].map(([k, label]) => ({ label, value: h[k], text: h[k] + ' / ' + f.korean.answerable, tone: k === 'nori' ? 'warn' : '' })),
          },
        ];
      },
      why: (f) => {
        const h = f.korean.hits['1'];
        return [
          [
            'measured',
            t(
              `At the first position, BGE-M3 alone (${h.large}) beat RRF (${h.rrf}). Combining helps the top five more than the top one here.`,
              `1위만 보면 BGE-M3 단독(${h.large}건)이 RRF(${h.rrf}건)보다 많았습니다. 이 데이터셋에서는 결합의 효과가 1위보다 상위 5개에서 컸습니다.`,
            ),
          ],
        ];
      },
      scope: t(
        '30 authored articles and 30 tickets. The set is small and shares wording with its articles, so it does not describe Korean search in general.',
        '직접 작성한 도움말 문서 30건과 문의 30건입니다. 데이터셋이 작고 문의 표현이 도움말 문서와 비슷하게 작성돼, 한국어 검색 전반으로 일반화할 수는 없습니다.',
      ),
    },
    {
      id: 'no-space',
      topic: 'rag',
      lab: '003',
      route: 'native/?lab=003',
      notes: 'search/04-korean-analysis',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['rag'], lang: 'ko' },
      mine: [{ key: 'k', mode: 'exact', unit: '', label: t('Articles I pass to the model', '모델에 넘기는 도움말 문서 수') }],
      sample: { text: t("30 tickets", "문의 30건"), small: true },
      action: t(
        "Check paraphrased questions before spacing. In this set, wording caused the misses.",
        "띄어쓰기보다 도움말 문서와 다르게 표현한 문의를 먼저 점검하세요. 이 데이터셋에서 검색이 실패한 원인은 표현 차이였습니다.",
      ),
      claim: t(
        'Korean keyword search breaks when users skip spaces',
        '띄어쓰기 없이 입력하면 Nori 검색 결과가 크게 나빠진다',
      ),
      context: t(
        "Korean users often type without spaces. Does Nori keyword search still find the right article?",
        "한국어 사용자는 띄어쓰기 없이 입력하는 경우가 많습니다. 이때도 Nori 키워드 검색이 정답 도움말 문서를 찾을까요?",
      ),
      takeaway: (f) =>
        t(
          `Removing every space from the 30 tickets changed the Nori result list for ${f.korean.noSpaceChanged} ticket. The right article reached the top five for ${f.korean.hits['5'].joined} tickets, the same as with spaces.`,
          `문의 30건에서 공백을 모두 지워도 Nori 검색 결과가 바뀐 문의는 ${f.korean.noSpaceChanged}건이었습니다. 상위 5개 안에 정답 도움말 문서가 들어온 문의도 ${f.korean.hits['5'].joined}건으로 같았습니다.`,
        ),
      controls: [{ key: 'k', label: t('Articles read', '확인할 도움말 문서'), options: depthOptions, initial: '5' }],
      chart: (f, s) => {
        const h = f.korean.hits[s.k];
        return [
          {
            type: 'bars',
            title: t(`Tickets with the right article in the top ${s.k}`, `상위 ${s.k}개 안에 정답 도움말 문서가 있는 문의`),
            max: f.korean.answerable,
            rows: [
              { label: t('With spaces', '띄어쓰기 그대로'), value: h.nori, text: h.nori + ' / 30' },
              { label: t('Spaces removed', '공백 모두 제거'), value: h.joined, text: h.joined + ' / 30', tone: 'hl' },
            ],
          },
        ];
      },
      why: () => [
        [
          'note',
          t(
            'Nori splits text into morphemes using its dictionary, so it can find words even without spaces.',
            'Nori는 사전을 기반으로 문장을 형태소 단위로 나누기 때문에 공백이 없어도 단어를 구분할 수 있습니다.',
          ),
        ],
        [
          'note',
          t(
            'The same experiment shows Nori missing paraphrased tickets. Spacing was not the weak point here; wording was.',
            '같은 실험에서 Nori가 놓친 문의는 띄어쓰기가 아니라 도움말 문서와 표현이 다른 문의였습니다.',
          ),
        ],
      ],
      scope: t(
        'Only the tickets lost their spaces. The articles stayed unchanged. Small authored set.',
        '문의에서만 공백을 지웠고 도움말 문서는 그대로 두었습니다. 직접 만든 작은 데이터셋입니다.',
      ),
    },
    {
      id: 'bigger-model',
      topic: 'rag',
      lab: '007',
      route: 'native/?lab=007&id=4',
      notes: 'search/08-model-dependency',
      verdict: 'depends',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['rag'], lang: 'ko' },
      mine: [{ key: 'k', mode: 'exact', unit: '', label: t('Articles I pass to the model', '모델에 넘기는 도움말 문서 수') }],
      sample: { text: t("30 tickets", "문의 30건"), small: true },
      action: t(
        "Decide how many documents your application reads, then compare models at that depth.",
        "애플리케이션이 읽는 문서 수를 먼저 정하고, 그 깊이에서 모델을 비교하세요.",
      ),
      claim: t(
        'A larger embedding model always finds the right article first',
        '큰 임베딩 모델이 항상 정답 문서를 더 위에 올린다',
      ),
      context: t(
        "Choosing an embedding model often starts with the larger one.",
        "임베딩 모델을 고를 때 큰 모델부터 검토하는 경우가 많습니다.",
      ),
      takeaway: (f) => {
        const h = f.korean.hits;
        return t(
          `At the first position, EmbeddingGemma 2 found ${h['1'].small} and BGE-M3 ${h['1'].large}. Within the top three, BGE-M3 found ${h['3'].large} and EmbeddingGemma 2 ${h['3'].small}. The winner depends on how many results you read.`,
          `1위만 보면 EmbeddingGemma 2가 ${h['1'].small}건, BGE-M3가 ${h['1'].large}건이었습니다. 상위 3개까지 보면 BGE-M3 ${h['3'].large}건, EmbeddingGemma 2 ${h['3'].small}건으로 순서가 바뀝니다. 몇 개까지 보느냐에 따라 앞서는 모델이 달라집니다.`,
        );
      },
      controls: [{ key: 'k', label: t('Articles read', '확인할 도움말 문서'), options: depthOptions, initial: '1' }],
      chart: (f, s) => {
        const h = f.korean.hits[s.k];
        const lead = h.small === h.large ? '' : h.small > h.large ? 'small' : 'large';
        return [
          {
            type: 'bars',
            title: t(`Tickets with the right article in the top ${s.k}`, `상위 ${s.k}개 안에 정답 도움말 문서가 있는 문의`),
            max: f.korean.answerable,
            rows: [
              ['small', 'EmbeddingGemma 2 (270M)'],
              ['large', 'BGE-M3'],
            ].map(([k, label]) => ({ label, value: h[k], text: h[k] + ' / 30', tone: k === lead ? 'hl' : '' })),
          },
        ];
      },
      why: () => [
        [
          'note',
          t(
            'The two models differ in family, dimensions, quantization and size at once, so this is not a controlled test of size alone.',
            '두 모델은 구조, 벡터 차원, 양자화, 크기가 모두 다르므로 모델 크기만의 효과를 비교한 실험은 아닙니다.',
          ),
        ],
      ],
      scope: t(
        'Ollama embeddinggemma-2:270m and bge-m3, exact cosine search over 30 Korean articles, raw inputs without prefixes.',
        'Ollama의 embeddinggemma-2:270m과 bge-m3로 한국어 도움말 문서 30건을 exact kNN으로 검색했습니다. 모델별 task prefix 없이 원문을 그대로 넣었습니다.',
      ),
    },
    {
      id: 'retry',
      topic: 'rag',
      lab: '009',
      route: 'native/?lab=009&id=16',
      notes: 'search/07-context-assembly',
      verdict: 'true',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['rag'], lang: 'ko' },
      sample: { text: t("36 tickets, 1 run", "문의 36건, 1회 측정"), small: true },
      action: t(
        "Before adding a retry loop, compare it with a better first search such as hybrid.",
        "재검색 단계를 넣기 전에, 1차 검색을 하이브리드로 바꾼 경우와 먼저 비교하세요.",
      ),
      claim: t(
        'Letting the model search again when it finds nothing solves more tickets',
        '답을 못 찾았을 때 다시 검색하게 하면 더 많은 문의를 해결한다',
      ),
      context: t(
        'Agentic RAG often adds a second search when the first answer is empty.',
        'Agentic RAG에서는 첫 답변을 찾지 못하면 한 번 더 검색하게 하는 구성을 많이 씁니다.',
      ),
      takeaway: (f) => {
        const r = f.korean.routing;
        return t(
          `Yes. Searching again with BGE-M3 when the answer was NONE raised correct routing from ${r.nori.correct} to ${r.retry.correct} of 30, at ${r.retry.calls - r.nori.calls} extra model calls. A single hybrid search from the start got ${r.rrf.correct} with no extra calls.`,
          `맞습니다. 첫 응답이 NONE일 때 BGE-M3로 다시 검색하자 올바르게 분류한 문의가 30건 중 ${r.nori.correct}건에서 ${r.retry.correct}건으로 늘었습니다. 대신 모델 호출이 ${r.retry.calls - r.nori.calls}번 늘었습니다. 처음부터 하이브리드로 한 번만 검색한 경우는 추가 호출 없이 ${r.rrf.correct}건이었습니다.`,
        );
      },
      controls: [
        {
          key: 'metric',
          label: t('Show', '보기'),
          options: [
            ['correct', t('Correctly routed', '올바르게 분류')],
            ['calls', t('Model calls', '모델 호출')],
          ],
        },
      ],
      chart: (f, s) => {
        const r = f.korean.routing;
        const rows = [
          ['nori', t('Nori, one search', 'Nori 1회 검색')],
          ['retry', t('Nori, retry on NONE', 'Nori, NONE이면 재검색')],
          ['rrf', t('Hybrid, one search', '하이브리드 1회 검색')],
        ];
        return [
          s.metric === 'calls'
            ? {
                type: 'bars',
                title: t('Model calls for 36 tickets', '문의 36건 처리에 쓴 모델 호출 수'),
                max: 60,
                rows: rows.map(([k, label]) => ({ label, value: r[k].calls, text: String(r[k].calls), tone: k === 'retry' ? 'warn' : '' })),
              }
            : {
                type: 'bars',
                title: t('Tickets routed with the right code, out of 30', '올바른 코드로 분류한 문의 (30건 중)'),
                max: 30,
                rows: rows.map(([k, label]) => ({ label, value: r[k].correct, text: r[k].correct + ' / 30', tone: k === 'retry' ? 'hl' : k === 'rrf' ? 'good' : '' })),
              },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `All three correctly declined the ${f.korean.unanswerable} tickets that had no matching article.`,
            `정답 도움말 문서가 없는 문의 ${f.korean.unanswerable}건에는 세 방식 모두 올바르게 NONE으로 답했습니다.`,
          ),
        ],
        [
          'measured',
          t(
            'The retry runs only on a literal NONE. When the first answer is a wrong code, no second search happens.',
            '재검색은 응답이 정확히 NONE일 때만 실행됩니다. 첫 응답이 틀린 코드라면 다시 검색하지 않습니다.',
          ),
        ],
        [
          'note',
          t(
            'A retry is a patch for weak first retrieval.',
            '재검색은 1차 검색의 약점을 보완하는 방법일 뿐입니다.',
          ),
        ],
      ],
      scope: t(
        'Gemma 4 picks one routing code or NONE from up to three articles. Each prompt ran once. A fixed policy, not an autonomous agent or an end-to-end latency test.',
        'Gemma 4가 도움말 문서를 최대 3건 읽고 분류 코드 하나나 NONE을 고릅니다. 조합마다 한 번씩 실행했습니다. 정해진 규칙대로 동작하는 실험이며, 자율 에이전트나 전체 응답 시간을 측정한 실험이 아닙니다.',
      ),
    },
    {
      id: 'more-context',
      topic: 'rag',
      lab: 'notes',
      route: notesLab('labs/replay'),
      notes: 'search/07-context-assembly',
      verdict: 'unproven',
      version: "Elasticsearch 9.6.0, Gemma 4",
      fit: { work: ['rag'], lang: 'ko' },
      sample: { text: t("8 questions, 2 runs", "질문 8개, 2회 측정"), small: true },
      action: t(
        "Start with fewer passages and add more only when answers actually improve.",
        "모델에 넘기는 문서는 적게 시작하고, 늘렸을 때 답변이 실제로 좋아지는지 확인한 뒤에 늘리세요.",
      ),
      claim: t(
        'Passing more passages to the model gives more accurate answers',
        '모델에 문서를 많이 넘길수록 답변이 정확해진다',
      ),
      context: t(
        "How many passages to pass to the model has to be decided. Passing the whole top ten is a common setup.",
        "RAG에서는 모델에 넘길 문서 수를 정해야 합니다. 상위 10개를 모두 넘기는 구성도 흔합니다.",
      ),
      takeaway: (f) => {
        const [a, b] = f.notesRuns.context;
        const same = ['1', '3', '10', 'doc'].every((k) => a[k].hits === a['1'].hits && b[k].hits === a['1'].hits);
        return t(
          `Over 8 questions, the median prompt grew from ${fmt(a['1'].tokens, 1)} tokens with the top passage to ${fmt(a['10'].tokens)} with the top ten. Answers containing the expected phrase stayed at ${a['1'].hits} of ${a['1'].questions}${same ? ' in every setting and in both runs' : ''}.`,
          `질문 8개에서 상위 1개 섹션을 넘길 때 입력 토큰 중앙값은 ${fmt(a['1'].tokens, 1)}개, 상위 10개 섹션이면 ${fmt(a['10'].tokens)}개였습니다. 기대 문구가 들어간 답변은 ${a['1'].questions}개 중 ${a['1'].hits}개로${same ? ' 모든 조건과 두 회차에서' : ''} 같았습니다.`,
        );
      },
      controls: [
        {
          key: 'metric',
          label: t('Show', '보기'),
          options: [
            ['hits', t('Expected phrase found', '기대 문구 포함')],
            ['tokens', t('Prompt tokens (median)', '입력 토큰 중앙값')],
          ],
        },
      ],
      chart: (f, s) => {
        const a = f.notesRuns.context[0];
        const rows = [
          ['1', t('Top passage', '상위 1개 섹션')],
          ['3', t('Top 3 passages', '상위 3개 섹션')],
          ['10', t('Top 10 passages', '상위 10개 섹션')],
          ['doc', t('Whole document of the top passage', '1위 섹션이 속한 문서 전체')],
        ];
        return [
          s.metric === 'tokens'
            ? {
                type: 'bars',
                title: t('Median prompt tokens, first run', '입력 토큰 중앙값 (1회차)'),
                max: Math.max(...rows.map(([k]) => a[k].tokens)),
                rows: rows.map(([k, label]) => ({ label, value: a[k].tokens, text: fmt(a[k].tokens, a[k].tokens % 1 ? 1 : 0), tone: k === '10' ? 'warn' : '' })),
              }
            : {
                type: 'bars',
                title: t('Answers with the expected phrase, first run', '기대 문구가 들어간 답변 (1회차)'),
                max: a['1'].questions,
                rows: rows.map(([k, label]) => ({ label, value: a[k].hits, text: a[k].hits + ' / ' + a[k].questions })),
              },
        ];
      },
      why: (f) => {
        const [a, b] = f.notesRuns.context;
        return [
          [
            'measured',
            t(
              `The median processing time with ten passages was ${fmt(a['10'].ms, 2)} ms in the first run and ${fmt(b['10'].ms, 2)} ms in the second. Cache and order effects were not separated, so this is not a latency result.`,
              `10개 섹션의 처리 시간 중앙값은 1회차 ${fmt(a['10'].ms, 2)}ms, 2회차 ${fmt(b['10'].ms, 2)}ms였습니다. 캐시와 실행 순서의 영향을 분리하지 못했으므로 응답 시간 결과로 보면 안 됩니다.`,
            ),
          ],
          [
            'note',
            t(
              'The check only looks for an expected phrase. It does not grade factual accuracy or citations.',
              '기대 문구가 들어 있는지만 확인했습니다. 사실 정확성이나 인용 정확도는 평가하지 않았습니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Local Gemma 4 on Ollama with BGE-M3 hybrid ranks, 8 questions × 4 settings × 2 runs. The second run reversed the order.',
        '로컬 Ollama의 Gemma 4와 BGE-M3 하이브리드 순위로, 질문 8개 × 조건 4개 × 2회 실행했습니다. 2회차는 실행 순서를 뒤집었습니다.',
      ),
    },
    {
      id: 'ack-complete',
      topic: 'ops',
      lab: 'notes',
      route: notesLab('labs/replay'),
      notes: 'ingest/06-flow-dashboard',
      verdict: 'false',
      version: "Filebeat 9.5.5, Elasticsearch 9.6.0",
      fit: { work: ['ingest'], lang: null, eps: ['500', '8000'] },
      mine: [{ key: 'rate', mode: 'exact', unit: 'EPS', label: t('My peak ingest rate', '내 최대 수집량 (EPS)'), from: 'eps' }],
      sample: { text: t("12 settings, 64,000 events each at 8,000 EPS", "조건 12개, 8,000 EPS 조건은 64,000건씩"), small: false },
      action: t(
        "Reconcile what the sender produced with what was stored, by count or by ID, instead of trusting acknowledgements.",
        "ACK만 믿지 말고, 보낸 쪽 건수와 Elasticsearch에 저장된 건수(또는 ID)를 대조하세요.",
      ),
      claim: t(
        'If Filebeat acknowledges every event, no logs were lost',
        'Filebeat output ACK가 100%면 유실된 로그는 없다',
      ),
      context: t(
        "Ingest health is often read from Filebeat output acked compared with events received. Do equal counts mean nothing was lost?",
        "수집 상태는 Filebeat의 output acked와 수신 이벤트 수를 비교해 판단하는 경우가 많습니다. 둘이 같으면 유실이 없다고 봐도 될까요?",
      ),
      takeaway: (f) => {
        const a = f.notesRuns.ack;
        const all = Object.values(a).every((x) => x.acked === x.received);
        const u = (k) => pct(a[k].unique / a[k].sent, 2);
        return t(
          `${all ? 'In all 12 UDP runs' : 'In the UDP runs'}, acked divided by received events was 100%. With one Logstash stopped at 8,000 EPS, the unique IDs that reached Elasticsearch were ${u('1-stop-8000')} and ${u('2-stop-8000')} of the 64,000 sent.`,
          `UDP로 보낸 ${all ? '12개 조건 모두' : '조건에서'} acked ÷ 수신 이벤트는 100%였습니다. 그런데 Logstash 한 대를 멈춘 8,000 EPS 조건에서는 보낸 64,000건 중 Elasticsearch에 저장된 고유 ID가 ${u('1-stop-8000')}, ${u('2-stop-8000')}였습니다.`,
        );
      },
      controls: [
        {
          key: 'path',
          label: t('Path', '경로'),
          options: [
            ['direct', t('Direct to Elasticsearch', 'Elasticsearch로 직접 전송')],
            ['pair', t('Two Logstash', 'Logstash 두 대')],
            ['stop', t('One Logstash stopped', 'Logstash 한 대 중지')],
          ],
          initial: 'stop',
        },
        { key: 'rate', label: t('Load', '부하'), options: [['500', '500 EPS'], ['8000', '8,000 EPS']], initial: '8000' },
        { key: 'run', label: t('Run', '회차'), options: [['1', t('Run 1', '1회차')], ['2', t('Run 2', '2회차')]] },
      ],
      chart: (f, s) => {
        const x = f.notesRuns.ack[`${s.run}-${s.path}-${s.rate}`];
        const arrived = x.unique / x.sent;
        return [
          {
            type: 'bars',
            title: t(`${fmt(x.sent)} events sent`, `보낸 이벤트 ${fmt(x.sent)}건`),
            max: 1,
            rows: [
              { label: t('acked ÷ received by Filebeat', 'acked ÷ Filebeat 수신 이벤트'), value: x.acked / x.received, text: pct(x.acked / x.received), tone: 'good' },
              { label: t('Unique IDs stored ÷ sent', '저장된 고유 ID ÷ 보낸 이벤트'), value: arrived, text: pct(arrived, 2), tone: arrived < 1 ? 'warn' : 'good' },
            ],
          },
        ];
      },
      why: (f) => {
        const a = f.notesRuns.ack;
        return [
          [
            'measured',
            t(
              'Events received by Filebeat equalled the unique IDs stored in every run. The missing events never reached Filebeat, so its counters could not see them.',
              '모든 조건에서 Filebeat 수신 이벤트 수와 저장된 고유 ID 수가 같았습니다. 유실된 이벤트는 Filebeat에 도착하지도 않았기 때문에 Filebeat 지표에는 나타나지 않습니다.',
            ),
          ],
          [
            'measured',
            t(
              `The output failed counter read ${fmt(a['1-stop-500'].failed)} and ${fmt(a['2-stop-500'].failed)} at 500 EPS with one Logstash stopped, yet no ID was missing. Retries are counted too, so failed is not a loss count.`,
              `Logstash 한 대를 멈춘 500 EPS 조건에서 output failed는 각각 ${fmt(a['1-stop-500'].failed)}건, ${fmt(a['2-stop-500'].failed)}건이었지만 유실된 ID는 없었습니다. 재시도도 이 지표에 함께 집계되므로 failed를 유실 건수로 보면 안 됩니다.`,
            ),
          ],
        ];
      },
      scope: t(
        'Standalone Filebeat 9.5.5 reading UDP, Logstash 9.5.5 and Elasticsearch 9.6.0 in local Docker. Each run started fresh.',
        'UDP를 수신하는 standalone Filebeat 9.5.5, Logstash 9.5.5, Elasticsearch 9.6.0을 로컬 Docker에서 조건마다 새로 띄웠습니다.',
      ),
    },
    {
      id: 'udp-buffer',
      topic: 'ops',
      lab: 'notes',
      route: notesLab('labs/controlled'),
      evidence: [
        [notesLab('labs/editorial-103/udp'), t('4-byte bursts', '4바이트 연속 전송')],
        [notesLab('labs/editorial-103/udp-and-cutover'), t('512-byte bursts', '512바이트 연속 전송')],
      ],
      notes: 'ingest/04-syslog-udp',
      verdict: 'depends',
      version: "Filebeat 9.5.5 · Linux UDP",
      fit: { work: ['ingest'], lang: null, eps: ['8000'] },
      sample: { text: t("8 pipeline runs and 4 paired burst tests", "수집 경로 8회, 버스트 비교 4쌍"), small: true },
      action: t(
        'Compare distinct sent IDs with the IDs stored by a fixed cutoff. Track socket drops and queue depth. Increase the buffer only if repeated tests at the same load show fewer missing IDs.',
        '집계 시점을 정하고 송신에 성공한 고유 ID 중 저장되지 않은 ID를 세세요. 소켓에서 버린 건수와 대기열도 확인하세요. 같은 부하에서 버퍼만 키웠을 때 누락이 반복해서 줄어들면 적용하세요.',
      ),
      claim: t(
        'A bigger UDP receive buffer means fewer lost logs',
        'UDP 수신 버퍼를 키우면 로그 유실이 줄어든다',
      ),
      context: t(
        'When syslog over UDP starts losing messages, the buffer is usually the first thing raised.',
        'syslog를 UDP로 받다가 유실이 생기면 보통 수신 버퍼부터 늘립니다.',
      ),
      takeaway: (f) => {
        const b = f.notesRuns.buffers;
        const lost = (k) => fmt(b[k].sent - b[k].unique);
        return t(
          `A larger buffer absorbed a short burst while the receiver waited. With two Logstash instances under sustained traffic, raising the buffer from 64 to 256 KiB cut missing IDs from ${lost('1-pair-64')} to ${lost('1-pair-256')} in run 1. In run 2 they rose from ${lost('2-pair-64')} to ${lost('2-pair-256')}.`,
          `수신기가 읽기를 잠시 멈췄을 때는 큰 버퍼가 한꺼번에 들어온 데이터를 모두 담았습니다. Logstash 두 대에 계속 전송한 시험에서는 버퍼를 64 KiB에서 256 KiB로 키우자 누락이 1회차에는 ${lost('1-pair-64')}건에서 ${lost('1-pair-256')}건으로 줄었고, 2회차에는 ${lost('2-pair-64')}건에서 ${lost('2-pair-256')}건으로 늘었습니다.`,
        );
      },
      controls: [{ key: 'run', label: t('Run', '회차'), options: [['1', t('Run 1', '1회차')], ['2', t('Run 2', '2회차')]] }],
      chart: (f, s) => {
        const b = f.notesRuns.buffers;
        const keys = ['direct-256', 'pair-64', 'pair-256', 'stop-256'];
        const max = Math.max(...Object.values(b).map((x) => x.sent - x.unique));
        const label = {
          'direct-256': t('Direct, 256 KiB', '직접 전송, 256KiB'),
          'pair-64': t('Two Logstash, 64 KiB', 'Logstash 두 대, 64KiB'),
          'pair-256': t('Two Logstash, 256 KiB', 'Logstash 두 대, 256KiB'),
          'stop-256': t('One Logstash stopped, 256 KiB', 'Logstash 한 대 중지, 256KiB'),
        };
        return [
          {
            type: 'bars',
            title: t('Events lost out of 64,000 sent at 8,000 EPS', '8,000 EPS로 보낸 64,000건 중 유실'),
            max,
            rows: keys.map((k) => {
              const x = b[`${s.run}-${k}`];
              const lost = x.sent - x.unique;
              return { label: label[k], value: lost, text: fmt(lost), tone: lost ? 'warn' : 'good' };
            }),
          },
          {
            type: 'bars',
            title: t('Linux loopback · Missing IDs per 64 datagrams', 'Linux 루프백 · 64개씩 연속 전송했을 때 누락된 ID 수'),
            max: 64,
            rows: f.notesRuns.bursts[Number(s.run) - 1].map(({ payload, effective, missing }) => ({
              label: t(`${payload} B, ${effective / 1024} KiB buffer`, `${payload}바이트, 버퍼 ${effective / 1024} KiB`),
              value: missing, text: fmt(missing), tone: missing ? 'warn' : 'good',
            })),
          },
        ];
      },
      why: (f) => {
        const b = Object.values(f.notesRuns.buffers);
        const matched = b.every((x) => x.kernelErrors === x.sent - x.unique && x.socketDrops === x.sent - x.unique);
        const silent = b.every((x) => x.filebeatDrops === 0);
        return [
          [
            'measured',
            t(
              `${matched ? 'In all 8 pipeline runs the kernel receive buffer errors and socket drops matched the losses exactly' : 'Kernel receive buffer errors tracked the losses'}${silent ? ', while Filebeat system_packet_drops stayed at 0' : ''}.`,
              `${matched ? '수집 경로 시험 8회 모두 커널의 수신 버퍼 오류(RcvbufErrors)와 소켓 drop 수가 유실 건수와 정확히 같았습니다' : '커널의 수신 버퍼 오류가 유실 건수와 함께 늘었습니다'}${silent ? '. Filebeat의 system_packet_drops는 계속 0이었습니다' : ''}.`,
            ),
          ],
          [
            'measured',
            t(
              'The loopback receiver waited for all 64 sends before reading. Compare the two effective buffer sizes within each payload. Both repetitions gave the same result. These tests cannot size a production buffer.',
              '루프백 실험에서는 64개를 모두 보낸 뒤에 읽었습니다. 데이터 크기가 같은 두 행에서 소켓에 실제로 적용된 버퍼 크기를 비교하세요. 두 회차의 결과는 같았습니다. 이 값만으로 운영 환경의 버퍼 크기를 정할 수는 없습니다.',
            ),
          ],
          [
            'note',
            t(
              'Downstream back pressure and a shared VM were not separated from the buffer setting.',
              '후단 처리 지연(back pressure)과 공유 VM의 영향을 버퍼 설정의 영향과 분리하지 못했습니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Filebeat 9.5.5 in local Docker on 2 shared vCPUs, 64,000 events in 8 seconds per run. The second run reversed the order.',
        '로컬 Docker(공유 vCPU 2개)의 Filebeat 9.5.5로 조건마다 8초 동안 64,000건을 보냈습니다. 2회차는 실행 순서를 뒤집었습니다.',
      ),
    },
    {
      id: 'failure-store',
      topic: 'ops',
      lab: 'notes',
      route: notesLab('labs/replay'),
      notes: 'ingest/02-where-to-parse',
      verdict: 'false',
      version: "Elasticsearch 9.6.0",
      fit: { work: ['ingest'], lang: null },
      sample: { text: t("300 documents, 2 runs", "문서 300건, 2회 측정"), small: false },
      action: t(
        "Judge recovery by the reprocessing result (created ÷ total) and by new failures over time.",
        "복구 여부는 재처리 결과(created ÷ total)와, 이후 새로 생기는 실패의 시각·유형으로 판단하세요.",
      ),
      claim: t(
        'Documents left in the failure store mean recovery is not done',
        'failure store에 문서가 남아 있으면 아직 복구되지 않은 것이다',
      ),
      context: t(
        "After a failure is fixed and the data reprocessed, the failure store count is often used to judge recovery.",
        "실패 원인을 고치고 재처리한 뒤, failure store의 문서 수로 복구 여부를 판단하는 경우가 많습니다.",
      ),
      takeaway: (f) => {
        const [x, y] = f.notesRuns.failureStore;
        const same = JSON.stringify(x) === JSON.stringify(y);
        return t(
          `After fixing the pipeline and mapping, reprocessing the ${x.failed} failed documents created ${x.created} of ${x.reprocessed} and the data stream held all ${x.stored}. The failure store still held ${x.stillInFailureStore}${same ? ', in both runs' : ''}.`,
          `ingest pipeline과 mapping을 고친 뒤 실패한 ${x.failed}건을 재처리하자 ${x.reprocessed}건 중 ${x.created}건이 생성됐고, data stream에는 ${x.stored}건이 모두 들어갔습니다. 그래도 failure store에는 이전 실패 ${x.stillInFailureStore}건이 그대로 남았습니다${same ? '. 두 회차 모두 같았습니다' : ''}.`,
        );
      },
      chart: (f) => {
        const x = f.notesRuns.failureStore[0];
        return [
          {
            type: 'bars',
            title: t('Documents at each step', '단계별 문서 수'),
            max: x.sent,
            rows: [
              { label: t('Sent', '보낸 문서'), value: x.sent, text: fmt(x.sent) },
              { label: t('Failed into the failure store', 'failure store로 간 실패 문서'), value: x.failed, text: fmt(x.failed), tone: 'warn' },
              { label: t('Reprocessed and created', '재처리해 생성'), value: x.created, text: fmt(x.created), tone: 'good' },
              { label: t('In the data stream afterwards', '복구 후 data stream'), value: x.stored, text: fmt(x.stored), tone: 'good' },
              { label: t('Still in the failure store', '복구 후에도 failure store에 남음'), value: x.stillInFailureStore, text: fmt(x.stillInFailureStore), tone: 'warn' },
            ],
          },
        ];
      },
      why: (f) => [
        [
          'measured',
          t(
            `Reprocessing reported ${f.notesRuns.failureStore[0].reindexFailures} failures and no version conflicts. Reprocessing copies documents out and leaves the old failures in place.`,
            `재처리 중 실패는 ${f.notesRuns.failureStore[0].reindexFailures}건이었습니다. 재처리는 문서를 다시 넣을 뿐 이전 실패 기록을 지우지 않습니다.`,
          ),
        ],
      ],
      scope: t(
        'Local Elasticsearch 9.6.0. Of 300 documents, 30 failed in the pipeline and 30 on the mapping. Two runs.',
        '로컬 Elasticsearch 9.6.0에서 문서 300건 중 ingest pipeline 실패 30건과 mapping 실패 30건을 일으켜 두 번 실행했습니다.',
      ),
    },
    {
      id: 'mw-scope',
      topic: 'ops',
      lab: 'notes',
      route: notesLab('labs/ops-checks'),
      notes: 'detection/03-silencing',
      verdict: 'false',
      version: "Kibana 9.6.0",
      fit: { work: ['alerting'], lang: null, paid: true },
      sample: { text: t("4 windows", "maintenance window 4개"), small: true },
      action: t(
        "Set alerting_v2 in the window scope, and before the work send a test event to check the suppression reason and where it went.",
        "maintenance window의 scope에 alerting_v2를 명시하고, 작업 전에 테스트 이벤트로 억제 사유와 실제 알림 수신처를 확인하세요.",
      ),
      claim: t(
        'A maintenance window silences every alert while it runs',
        'maintenance window를 설정하면 그 시간 동안 알림이 모두 멈춘다',
      ),
      context: t(
        "Maintenance windows are a common way to stop notifications during planned work.",
        "작업 중 알림을 멈추려고 maintenance window를 설정하는 경우가 많습니다.",
      ),
      takeaway: (f) => {
        const [u] = f.notesRuns.windows.filter((w) => w.kind === 'unscoped');
        const [v] = f.notesRuns.windows.filter((w) => w.kind === 'v2');
        return t(
          `With no scope set, all ${u.fire} notifications inside the window went out to Universal Alerting rules. With alerting_v2 named in the scope, ${v.suppress} were suppressed, but ${v.notified} still went out about ${fmt(v.firstFire)} seconds after the window started.`,
          `scope를 생략한 maintenance window에서는 기간 중 Universal Alerting 알림 ${u.fire}건이 모두 발송됐습니다. scope에 alerting_v2를 명시하자 ${v.suppress}건이 억제됐지만, window가 시작되고 약 ${fmt(v.firstFire)}초 뒤에 ${v.notified}건이 그대로 발송됐습니다.`,
        );
      },
      controls: [
        {
          key: 'kind',
          label: t('Window scope', 'window scope'),
          options: [
            ['unscoped', t('Not set', '생략')],
            ['v2', t('alerting_v2 enabled', 'alerting_v2 명시')],
          ],
        },
        { key: 'run', label: t('Run', '회차'), options: [['1', t('Run 1', '1회차')], ['2', t('Run 2', '2회차')]] },
      ],
      chart: (f, s) => {
        const w = f.notesRuns.windows.filter((x) => x.kind === s.kind)[Number(s.run) - 1];
        return [
          {
            type: 'split',
            title: t(`Notifications inside a ${w.seconds}-second window`, `${w.seconds}초 window 동안의 알림`),
            total: w.fire + w.suppress,
            parts: [
              { label: t('Sent', '발송'), value: w.fire, tone: 'warn' },
              { label: t('Suppressed', '억제'), value: w.suppress, tone: 'good' },
            ],
          },
        ];
      },
      why: (f) => {
        const u = f.notesRuns.windows.find((w) => w.kind === 'unscoped');
        return [
          [
            'measured',
            t(
              `${u.scope ? 'Kibana stored a scope for this window' : 'Kibana stored no scope for the window'}, and nothing inside it was suppressed.`,
              `${u.scope ? 'Kibana에 scope가 저장돼 있었고' : 'scope 없이 만든 window는 Kibana에도 scope가 저장되지 않았고'}, window 동안 억제된 알림은 없었습니다.`,
            ),
          ],
          [
            'docs',
            t(
              'The documentation is not uniform here. The maintenance windows page says a window affects all rules in its space by default and, from 9.6, also pauses Universal Alerting dispatch. The create maintenance window API reference says that if alerting_v2 is omitted, the window does not affect Alerting V2 alerts.',
              '이 부분은 공식 문서끼리도 설명이 다릅니다. maintenance window 안내 문서는 기본적으로 space의 모든 rule에 적용되고 9.6부터 Universal Alerting 발송도 멈춘다고 설명합니다. maintenance window 생성 API 문서는 alerting_v2를 생략하면 Alerting V2 alert에는 적용되지 않는다고 설명합니다.',
            ),
          ],
          [
            'note',
            t(
              'The window without a scope behaved as the API reference describes. This comes from one local Kibana 9.6.0 with windows created through the API, two runs per setting, so confirm with a test event on your own deployment before planned work.',
              'scope 없이 만든 window는 API 문서의 설명대로 동작했습니다. 로컬 Kibana 9.6.0 한 곳에서 API로 만든 window를 설정마다 두 번 시험한 결과이므로, 작업 전에 내 환경에서 테스트 이벤트로 확인하세요.',
            ),
          ],
          [
            'note',
            t(
              'Do not read the suppressed share as a success rate. Window length and evaluation timing differed, and an evaluation just before the start can still send.',
              '억제된 비율을 정책의 성공률로 보면 안 됩니다. window 길이와 rule 실행 시점이 달랐고, 시작 직전에 실행된 rule의 알림은 window 안에서도 발송될 수 있습니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Local Kibana 9.6.0, one rule on a 1-minute schedule and an action policy that runs every time. A workflow wrote a document instead of sending mail. Windows without scope ran 120 seconds and the alerting_v2 windows 90 seconds.',
        '로컬 Kibana 9.6.0에서 1분 주기 rule 하나와 매번 실행되는 action policy를 썼습니다. 실제 메일 대신 workflow가 기록한 문서를 셌습니다. scope 생략 window는 120초, alerting_v2 명시 window는 90초였습니다.',
      ),
    },
    {
      id: 'logsdb-savings',
      topic: 'data',
      lab: 'notes',
      route: notesLab('labs/data/storage-footprint'),
      notes: 'data/03-storage-footprint',
      verdict: 'depends',
      version: 'Elasticsearch 9.6.0',
      fit: { work: ['ingest'], lang: null, paid: true },
      sample: { text: t('4 datasets, 100,000 to 300,000 documents each', '데이터셋 4종, 각 10만~30만 건'), small: false },
      action: t(
        'Measure the saving against the codec and source mode you run today, not against the default settings.',
        '절감률은 기본 설정이 아니라 지금 쓰는 codec과 source 모드를 기준으로 다시 재세요.',
      ),
      claim: t('Switching to LogsDB cuts log storage by about 60%', 'LogsDB로 바꾸면 로그 저장 용량이 60% 정도 줄어든다'),
      context: t(
        "Elastic's documentation says LogsDB can reduce storage by up to 60%, and that figure often goes straight into capacity plans.",
        'Elastic 문서에 LogsDB로 저장 용량을 최대 60%까지 줄일 수 있다고 나와 있어, 이 수치를 용량 계획에 그대로 쓰는 경우가 많습니다.',
      ),
      takeaway: (f) => {
        const s = f.notesRuns.storage.datasets.base;
        const cut = (from, to) => pct(1 - s.bytes[to] / s.bytes[from]);
        return t(
          `On the same 300,000 synthetic log documents, LogsDB was ${cut('std', 'logsdb')} smaller than a standard index with the default codec, but only ${cut('std-bc', 'logsdb')} smaller than a standard index that already used best_compression.`,
          `같은 합성 로그 30만 건에서 LogsDB는 기본 codec의 standard index보다 ${cut('std', 'logsdb')} 작았지만, 이미 best_compression을 쓰는 standard index와 비교하면 ${cut('std-bc', 'logsdb')} 작았습니다.`,
        );
      },
      controls: [
        {
          key: 'data',
          label: t('Dataset', '데이터셋'),
          options: [
            ['base', t('50 hosts', 'host 50개')],
            ['hicard', t('50,000 hosts', 'host 5만 개')],
            ['fields200', t('200 fields', '필드 200개')],
            ['longmsg', t('2 KB messages', 'message 2KB')],
          ],
        },
        {
          key: 'base',
          label: t('Compare against', '비교 기준'),
          options: [
            ['std-bc', t('standard + best_compression', 'standard + best_compression')],
            ['std', t('standard, default codec', 'standard, 기본 codec')],
          ],
        },
      ],
      chart: (f, s) => {
        const d = f.notesRuns.storage.datasets[s.data];
        const per = (c) => d.bytes[c] / d.docs;
        const names = {
          std: t('standard, default codec', 'standard, 기본 codec'),
          'std-bc': t('standard + best_compression', 'standard + best_compression'),
          'std-syn': t('standard + synthetic _source', 'standard + synthetic _source'),
          logsdb: 'LogsDB',
          columnar: t('logsdb_columnar (tech preview)', 'logsdb_columnar (tech preview)'),
        };
        const base = per(s.base);
        return [
          {
            type: 'bars',
            title: t('Bytes per document after force merge', 'force merge 뒤 문서당 바이트'),
            max: per('std'),
            rows: Object.keys(names).map((c) => {
              const r = per(c) / base;
              return {
                label: names[c],
                value: per(c),
                text: fmt(per(c), 2) + ' B',
                tone: c === s.base ? 'hl' : c === 'logsdb' ? 'good' : undefined,
                note:
                  c === s.base
                    ? t('baseline', '비교 기준')
                    : r < 1
                      ? t(`${pct(1 - r)} smaller than the baseline`, `기준보다 ${pct(1 - r)} 작음`)
                      : t(`${pct(r - 1)} larger than the baseline`, `기준보다 ${pct(r - 1)} 큼`),
              };
            }),
          },
        ];
      },
      why: (f) => {
        const g = f.notesRuns.storage;
        return [
          [
            'measured',
            t(
              `In this run, best_compression alone made a standard index ${pct(1 - g.datasets.base.bytes['std-bc'] / g.datasets.base.bytes.std)} smaller on the 50-host data. The two runs differed by at most ${pct(g.runGap, 2)} per document.`,
              `이 측정에서는 best_compression만 켜도 host 50개 데이터에서 standard index가 ${pct(1 - g.datasets.base.bytes['std-bc'] / g.datasets.base.bytes.std)} 작아졌습니다. 두 회차의 문서당 바이트 차이는 최대 ${pct(g.runGap, 2)}였습니다.`,
            ),
          ],
          [
            'docs',
            t(
              "The logs data stream page says LogsDB cut log storage by up to 60% in Elastic's benchmarks, without naming the baseline, and that results vary by data set and version. The index.codec setting says best_compression alone gave up to about 28% on log datasets.",
              'logs data stream 문서는 Elastic 벤치마크에서 LogsDB가 로그 저장 용량을 최대 60% 줄였다고 설명합니다. 비교 기준은 적혀 있지 않고, 결과는 데이터와 버전에 따라 다르다고 밝힙니다. index.codec 설정 문서는 로그 데이터에서 best_compression만으로 최대 약 28% 줄었다고 설명합니다.',
            ),
          ],
          [
            'docs',
            t(
              'Synthetic _source is an Enterprise feature in the self-managed subscription table, so sizes were measured with a trial license. logsdb_columnar is a tech preview in 9.5 and 9.6.',
              '자체 관리형 구독표에서 synthetic _source는 Enterprise 기능이라 크기는 trial 라이선스로 쟀습니다. logsdb_columnar는 9.5와 9.6에서 tech preview입니다.',
            ),
          ],
          [
            'note',
            t(
              'Several figures here are above the documented maximums (60% and about 28%). The data is synthetic ECS logs from one generator, which may compress better than real logs; that was not checked. Read the numbers as a comparison between settings on the same input, not as a correction to the documentation.',
              '이 측정의 일부 수치는 문서의 최대치(60%, 약 28%)보다 큽니다. 데이터가 생성기 하나로 만든 ECS 형태 합성 로그라 실제 로그보다 압축이 잘 됐을 수 있지만, 이 부분은 확인하지 않았습니다. 같은 입력에서 설정끼리 비교한 결과로 읽고, 문서 수치를 반박하는 근거로 쓰지 마세요.',
            ),
          ],
          [
            'note',
            t(
              'A saving quoted against the default codec overstates what a team already on best_compression will get. The Engineering Notes article found the built-in logs@settings template already sets best_compression on 9.5.5 and 9.6.0.',
              '기본 codec 기준의 절감률을 이미 best_compression을 쓰는 환경에 그대로 쓰면 효과를 크게 잡게 됩니다. Engineering Notes 글에서는 9.5.5와 9.6.0의 내장 logs@settings template이 이미 best_compression을 설정하는 것을 확인했습니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Local Elasticsearch 9.6.0 single node (4 vCPU, 1 GB heap), trial license, 2026-12-14. Synthetic ECS-style logs from one generator. Primary store size after force merge divided by the document count, run 2 of 2.',
        '로컬 Elasticsearch 9.6.0 단일 노드(vCPU 4, JVM heap 1GB), trial 라이선스, 2026년 12월 14일 측정입니다. 데이터는 생성기 하나로 만든 ECS 형태 합성 로그입니다. force merge 뒤 primary 저장 크기를 문서 수로 나눈 값이며 두 회차 중 2회차 결과입니다.',
      ),
    },
    {
      id: 'field-limit',
      topic: 'data',
      lab: 'notes',
      route: notesLab('labs/data/mappings-and-fields'),
      notes: 'data/06-mappings-and-fields',
      verdict: 'partly',
      version: 'Elasticsearch 9.5.5',
      fit: { work: ['ingest'], lang: null, basic: true },
      sample: { text: t('1 document with 1,200 keys, written to 3 targets', '키 1,200개짜리 문서 1건, 대상 3곳'), small: true },
      action: t(
        'A 201 does not mean every field is searchable. Check each bulk item for failure_store, and count documents with _ignored.',
        '201을 받아도 모든 필드가 검색되는 것은 아닙니다. bulk 항목마다 failure_store 값을 보고, _ignored가 있는 문서 수를 확인하세요.',
      ),
      claim: t(
        'A document that goes over the field limit is rejected with an error',
        '필드 수 한도를 넘는 문서는 오류와 함께 거부된다',
      ),
      context: t(
        'When a document would push the mapping past index.mapping.total_fields.limit (1,000 by default), the client is usually expected to get an error.',
        '문서 때문에 매핑이 index.mapping.total_fields.limit(기본 1,000)를 넘으면 클라이언트가 오류를 받는다고 보는 경우가 많습니다.',
      ),
      takeaway: (f) => {
        const d = f.notesRuns.fieldLimit;
        return t(
          `Only the standard index rejected it (${d.standard.status}). The LogsDB index answered ${d.logsdb.status}, mapped ${fmt(d.logsdb.mapped)} of the ${fmt(d.logsdb.sent)} keys and left ${fmt(d.logsdb.ignored)} names in _ignored. The data stream with a failure store also answered ${d.failureStore.status} and kept the document in the failure store.`,
          `오류로 거부한 것은 standard index(${d.standard.status})뿐이었습니다. LogsDB index는 ${d.logsdb.status}을 돌려주고 키 ${fmt(d.logsdb.sent)}개 중 ${fmt(d.logsdb.mapped)}개만 매핑했으며, 나머지 ${fmt(d.logsdb.ignored)}개는 이름만 _ignored에 남겼습니다. failure store를 켠 data stream도 ${d.failureStore.status}을 돌려주고 문서를 failure store에 보관했습니다.`,
        );
      },
      controls: [
        {
          key: 'target',
          label: t('Written to', '쓴 대상'),
          options: [
            ['standard', t('standard index', 'standard index')],
            ['logsdb', t('LogsDB index', 'LogsDB index')],
            ['fs', t('data stream + failure store', 'data stream + failure store')],
          ],
        },
      ],
      chart: (f, s) => {
        const d = f.notesRuns.fieldLimit;
        const sent = d.logsdb.sent;
        const parts = {
          standard: [{ label: t(`Rejected with ${d.standard.status}`, `${d.standard.status}으로 거부`), value: sent, tone: 'warn' }],
          logsdb: [
            { label: t('Mapped and searchable', '매핑돼 검색 가능'), value: d.logsdb.mapped, tone: 'good' },
            { label: t('Name only in _ignored', '_ignored에 이름만 남음'), value: d.logsdb.ignored, tone: 'warn' },
          ],
          fs: [{ label: t(`Kept in the failure store (${d.failureStore.error})`, `failure store에 보관 (${d.failureStore.error})`), value: sent, tone: 'warn' }],
        }[s.target];
        const status = { standard: d.standard.status, logsdb: d.logsdb.status, fs: d.failureStore.status }[s.target];
        return [
          {
            type: 'split',
            title: t(`Where the ${fmt(sent)} keys went (response ${status})`, `키 ${fmt(sent)}개가 간 곳 (응답 ${status})`),
            total: sent,
            parts,
          },
        ];
      },
      why: (f) => {
        const d = f.notesRuns.fieldLimit;
        return [
          [
            'measured',
            t(
              `The LogsDB index reported ignore_dynamic_beyond_limit = ${d.logsdb.ignoreBeyondLimit} by default. An exists query on a key past the limit returned ${d.logsdb.existsOnUnmapped} documents.`,
              `LogsDB index의 ignore_dynamic_beyond_limit 기본값은 ${d.logsdb.ignoreBeyondLimit}였습니다. 한도를 넘어 매핑되지 않은 키로 exists 쿼리를 하자 ${d.logsdb.existsOnUnmapped}건이 나왔습니다.`,
            ),
          ],
          [
            'docs',
            t(
              'The limit counts object mappers, multi-fields, aliases and runtime fields, not only leaf fields. ignore_dynamic_beyond_limit defaults to true for logsdb and logsdb_columnar and to false for other modes.',
              '한도에는 leaf 필드뿐 아니라 object mapping, multi-field, field alias, runtime field도 들어갑니다. ignore_dynamic_beyond_limit은 logsdb와 logsdb_columnar에서 true, 다른 모드에서 false가 기본값입니다.',
            ),
          ],
          [
            'note',
            t(
              'With string keys mapped as text plus keyword, each key takes two fields, which is why fewer than 500 keys fit.',
              '문자열 키가 text와 keyword 두 필드로 매핑되면 키 하나가 필드 두 개를 쓰므로, 500개 남짓만 들어갔다고 봅니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Local Elasticsearch 9.5.5 single node (1 vCPU, 1 GB heap), Basic license. One document with @timestamp, message and keys attr.k0000 to attr.k1199, written once to each target.',
        '로컬 Elasticsearch 9.5.5 단일 노드(vCPU 1, JVM heap 1GB), Basic 라이선스입니다. @timestamp, message와 attr.k0000부터 attr.k1199까지 키를 담은 문서 1건을 대상마다 한 번씩 썼습니다.',
      ),
    },
    {
      id: 'upgrade-deprecations',
      topic: 'data',
      lab: 'notes',
      route: notesLab('labs/change/upgrade-95-96'),
      notes: 'change/11-upgrade-95-96',
      verdict: 'false',
      version: 'Elasticsearch 9.5.7 → 9.6.0',
      fit: { work: ['search', 'ingest'], lang: null },
      sample: { text: t('1 node, 1 upgrade', '단일 노드, 업그레이드 1회'), small: true },
      action: t(
        'Read the 9.6.0 breaking changes, then roll over and re-PUT your real templates and pipelines on a 9.6.0 test cluster before the production upgrade.',
        '9.6.0 breaking changes를 읽고, 운영 업그레이드 전에 검증용 9.6.0 클러스터에서 실제 template과 pipeline으로 rollover와 PUT을 해 보세요.',
      ),
      claim: t(
        'If the deprecations API shows no warnings, the upgrade will not change behavior',
        'deprecations API에 경고가 없으면 업그레이드해도 동작은 바뀌지 않는다',
      ),
      context: t(
        'Before a minor upgrade, teams often run GET _migration/deprecations or open Upgrade Assistant, and go ahead when it is empty.',
        '마이너 업그레이드 전에 GET _migration/deprecations나 Upgrade Assistant를 확인하고, 경고가 없으면 진행하는 경우가 많습니다.',
      ),
      takeaway: (f) => {
        const u = f.notesRuns.upgrade;
        return t(
          `The deprecations API returned ${u.deprecationWarnings['9.5.7']} warnings on 9.5.7 and ${u.deprecationWarnings['9.6.0']} on 9.6.0. After the upgrade, ILM stopped managing the lookup index (retry and move returned ${u.lookup.retryStatus}), re-sending a pipeline of about ${fmt(u.pipeline.kb)} KB returned ${u.pipeline.put960[0]}, dense_vector values came back from the fields API in a different form, and two TSDS moved to data stream lifecycle.`,
          `deprecations API의 경고는 9.5.7에서 ${u.deprecationWarnings['9.5.7']}건, 9.6.0에서도 ${u.deprecationWarnings['9.6.0']}건이었습니다. 그런데 업그레이드 뒤 ILM은 lookup index를 관리하지 않았고(retry와 move 모두 ${u.lookup.retryStatus}), 약 ${fmt(u.pipeline.kb)}KB pipeline을 같은 내용으로 다시 PUT하자 ${u.pipeline.put960[0]}이 돌아왔습니다. dense_vector를 fields API로 읽은 형식도 바뀌었고, TSDS 두 개는 data stream lifecycle로 넘어갔습니다.`,
        );
      },
      controls: [
        {
          key: 'change',
          label: t('Change', '변경'),
          options: [
            ['lookup', t('Lookup index and ILM', 'lookup index와 ILM')],
            ['pipeline', t('Pipeline over 1 MB', '1MB 넘는 pipeline')],
            ['vector', t('dense_vector in fields', 'fields의 dense_vector')],
            ['tsds', t('TSDS lifecycle', 'TSDS lifecycle')],
          ],
        },
      ],
      chart: (f, s) => {
        const u = f.notesRuns.upgrade;
        const kind = (k) => (k === 'string' ? t('string', '문자열') : t('array', '배열'));
        const vec = (v) => kind(v['1']) + ' / ' + kind(v['2']);
        const same = (v) => (JSON.stringify(v) === JSON.stringify(u.vector['9.5.7']) ? 1 : 0);
        const who = (m) => ({ 'Index Lifecycle Management': 'ILM', 'Data stream lifecycle': 'data stream', Unmanaged: t('none', '없음') })[m] || m;
        const rows = {
          lookup: [
            { label: '9.5.7', value: 1, text: u.lookup.deletedByIlmOn957 ? t('ILM deleted it', 'ILM이 삭제') : t('kept', '남음'), note: t('delete phase reached through ILM move', 'ILM move로 delete phase 실행') },
            { label: '9.6.0', value: 0, tone: 'warn', text: u.lookup.lookupKept ? t('ILM skips it', 'ILM 대상 아님') : t('deleted', '삭제'), note: t(`retry ${u.lookup.retryStatus}, move ${u.lookup.moveStatus}; a plain index with the same policy was ${u.lookup.plainDeleted ? 'deleted' : 'kept'}`, `retry ${u.lookup.retryStatus}, move ${u.lookup.moveStatus}. 같은 policy의 일반 index는 ${u.lookup.plainDeleted ? '삭제됨' : '남음'}`) },
          ],
          pipeline: [
            { label: '9.5.7', value: 1, text: 'PUT ' + u.pipeline.put957, note: t(`about ${fmt(u.pipeline.kb)} KB`, `약 ${fmt(u.pipeline.kb)}KB`) },
            { label: '9.6.0', value: 0, tone: 'warn', text: 'PUT ' + u.pipeline.put960[0], note: t(`the existing pipeline still ran in _simulate (${u.pipeline.simulate960})`, `기존 pipeline의 _simulate는 정상(${u.pipeline.simulate960})`) },
          ],
          vector: [
            { label: '9.5.7', value: 1, text: vec(u.vector['9.5.7']), note: t('documents 1 / 2: a base64 string or a number array', '문서 1 / 2: base64 문자열 또는 숫자 배열') },
            { label: '9.6.0', value: same(u.vector['9.6.0']), tone: 'warn', text: vec(u.vector['9.6.0']) },
            { label: t('9.6.0, format: binary', '9.6.0, format: binary'), value: same(u.vector.binary), text: vec(u.vector.binary) },
          ],
          tsds: [
            { label: t('No lifecycle, 9.5.7', 'lifecycle 없음, 9.5.7'), value: 1, text: who(u.tsds.unmanaged['9.5.7']) },
            { label: t('No lifecycle, 9.6.0', 'lifecycle 없음, 9.6.0'), value: u.tsds.unmanaged['9.6.0'] === u.tsds.unmanaged['9.5.7'] ? 1 : 0, tone: 'warn', text: who(u.tsds.unmanaged['9.6.0']), note: 'managed_by: ' + u.tsds.unmanaged['9.6.0'] },
            { label: t('prefer_ilm false, 9.5.7', 'prefer_ilm false, 9.5.7'), value: 1, text: who(u.tsds.preferFalse['9.5.7']) },
            { label: t('prefer_ilm false, 9.6.0', 'prefer_ilm false, 9.6.0'), value: u.tsds.preferFalse['9.6.0'] === u.tsds.preferFalse['9.5.7'] ? 1 : 0, tone: 'warn', text: who(u.tsds.preferFalse['9.6.0']), note: 'managed_by: ' + u.tsds.preferFalse['9.6.0'] },
          ],
        }[s.change];
        return [
          {
            type: 'bars',
            title: t('Deprecation warnings', 'deprecations API 경고 수'),
            max: 1,
            rows: ['9.5.7', '9.6.0'].map((v) => ({ label: v, value: u.deprecationWarnings[v], text: t(`${u.deprecationWarnings[v]}`, `${u.deprecationWarnings[v]}건`) })),
          },
          {
            type: 'bars',
            title: t('Same behavior as 9.5.7? (full bar = same)', '9.5.7과 같은 동작인가 (막대가 차면 같음)'),
            max: 1,
            rows,
          },
        ];
      },
      why: (f) => {
        const u = f.notesRuns.upgrade;
        return [
          [
            'measured',
            t(
              'On 9.6.0, a TSDS whose template set prefer_ilm to false without a lifecycle moved from its ILM policy, which had a delete phase, to data stream lifecycle.',
              '9.6.0에서는 template에 prefer_ilm false만 두고 lifecycle을 정하지 않은 TSDS가, delete phase가 있는 ILM policy에서 data stream lifecycle로 넘어갔습니다.',
            ),
          ],
          [
            'docs',
            t(
              'All four are listed under 9.6.0 in the Elasticsearch breaking changes. TSDS lifecycle and pipeline size have settings that restore the old behavior; lookup indices do not. The changelog says the minimum lifecycle only rolls over and merges, with no retention.',
              '네 가지 모두 Elasticsearch breaking changes의 9.6.0 항목에 있습니다. TSDS lifecycle과 pipeline 크기는 예전 동작으로 되돌리는 설정이 있지만, lookup index는 없습니다. changelog에 따르면 minimum lifecycle은 rollover와 merge만 하고 retention은 하지 않습니다.',
            ),
          ],
          [
            'note',
            t(
              'An empty deprecations response only says that no deprecated settings or usage were found. It is not a list of behavior changes.',
              'deprecations API가 비어 있다는 것은 deprecated 설정이나 사용을 찾지 못했다는 뜻일 뿐, 동작 변경 목록이 아닙니다.',
            ),
          ],
        ];
      },
      scope: t(
        'Local self-managed single node, 2026-12-14. Elasticsearch 9.5.7 was stopped and 9.6.0 started on the same data path, with security and ML off. The format: binary result is from a rerun of the same steps. No rolling upgrade, multiple nodes, Kibana or integrations.',
        '2026년 12월 14일 로컬 self-managed 단일 노드에서 9.5.7을 멈추고 같은 data path로 9.6.0을 띄웠습니다. security와 ML은 껐습니다. format: binary 결과는 같은 절차를 다시 실행한 기록입니다. rolling upgrade, 여러 노드, Kibana와 integration은 다루지 않았습니다.',
      ),
    },
    {
      id: 'esql-like',
      topic: 'es',
      lab: 'notes',
      route: notesLab('labs/search/esql'),
      notes: 'search/03-esql',
      verdict: 'false',
      version: 'Elasticsearch 9.5.7',
      fit: { work: ['search', 'ingest'], lang: null, basic: true },
      sample: { text: t('10 runs per query, 2 rounds', '쿼리마다 10회, 2회차'), small: false },
      action: t(
        'To find words in a text field, use MATCH or MATCH_PHRASE. On match_only_text, MATCH_PHRASE also read _source and took seconds here, so check with profile which operators the condition runs in.',
        'text 필드에서 단어를 찾을 때는 MATCH나 MATCH_PHRASE를 쓰세요. match_only_text에서는 MATCH_PHRASE도 _source를 읽어 이번 측정에서 몇 초가 걸렸으니, profile로 조건이 어떤 operator에서 처리되는지 확인하세요.',
      ),
      claim: t(
        'In ES|QL, LIKE and MATCH take about the same time when they return the same rows',
        'ES|QL에서 같은 건수를 돌려준다면 LIKE와 MATCH의 속도도 비슷하다',
      ),
      context: t(
        'LIKE "*phrase*" in a WHERE clause is a common way to look for text in log messages with ES|QL.',
        'ES|QL로 로그 메시지에서 문구를 찾을 때 WHERE 절에 LIKE "*문구*"를 쓰는 경우가 많습니다.',
      ),
      takeaway: (f) => {
        const d = f.notesRuns.esql.match_only_text;
        return t(
          `All three conditions returned ${fmt(d.like.count)} rows on the match_only_text index. The median was ${fmt(d.like.ms[0])} ms for LIKE "*pool exhausted*" and ${fmt(d.match.ms[0])} ms for MATCH with AND.`,
          `match_only_text index에서 세 조건 모두 ${fmt(d.like.count)}건을 돌려줬습니다. 중앙값은 LIKE "*pool exhausted*"가 ${fmt(d.like.ms[0])}ms, AND로 쓴 MATCH가 ${fmt(d.match.ms[0])}ms였습니다.`,
        );
      },
      controls: [
        {
          key: 'field',
          label: t('Field type', '필드 타입'),
          options: [
            ['match_only_text', 'match_only_text'],
            ['text', 'text'],
          ],
        },
        { key: 'run', label: t('Round', '회차'), options: [['1', t('Round 1', '1회차')], ['2', t('Round 2', '2회차')]] },
      ],
      chart: (f, s) => {
        const d = f.notesRuns.esql[s.field];
        const i = Number(s.run) - 1;
        const names = {
          like: 'LIKE "*pool exhausted*"',
          match: t('MATCH, operator AND', 'MATCH, operator AND'),
          match_phrase: 'MATCH_PHRASE',
        };
        return [
          {
            type: 'bars',
            title: t(`Median time over ${d.like.runs} runs (ms)`, `${d.like.runs}회 측정 중앙값 (ms)`),
            max: Math.max(...Object.keys(names).map((k) => d[k].ms[i])),
            rows: Object.keys(names).map((k) => ({
              label: names[k],
              value: d[k].ms[i],
              text: fmt(d[k].ms[i], d[k].ms[i] % 1 ? 1 : 0) + ' ms',
              tone: k === 'like' ? 'warn' : 'good',
              note: t(`${fmt(d[k].count)} rows`, `${fmt(d[k].count)}건`),
            })),
          },
        ];
      },
      why: () => [
        [
          'docs',
          t(
            "This matches Elastic's ES|QL performance guide: full-text functions are much faster than LIKE for text search, LIKE has been pushed down to Lucene since 8.18 and 9.0, and leading wildcards stay especially expensive. match_only_text stores no positions, so a phrase check reads _source.",
            'Elastic의 ES|QL 성능 가이드와 같은 결과입니다. 문서는 텍스트 검색에서 전문 검색 함수가 LIKE보다 훨씬 빠르고, LIKE는 8.18과 9.0부터 Lucene으로 넘어가지만 앞에 붙은 와일드카드는 여전히 비용이 크다고 설명합니다. match_only_text는 위치 정보를 저장하지 않아 구를 확인할 때 _source를 읽습니다.',
          ),
        ],
        [
          'note',
          t(
            'The same row count does not mean the same result. LIKE matches a character pattern, MATCH with AND matches both words in any order, and MATCH_PHRASE matches the analyzed phrase. "exhausted pool" would match only MATCH with AND.',
            '건수가 같다고 결과가 같은 것은 아닙니다. LIKE는 문자열 패턴, AND로 쓴 MATCH는 순서와 관계없이 두 단어, MATCH_PHRASE는 분석한 구를 찾습니다. "exhausted pool"은 이 중 AND로 쓴 MATCH에만 맞습니다.',
          ),
        ],
        [
          'note',
          t(
            'The two indices differ in document count as well as field type, so do not read the gap between the rows as the effect of the field type alone.',
            '두 index는 필드 타입뿐 아니라 문서 수도 달라서, 두 필드 타입 사이의 차이를 필드 타입만의 효과로 보면 안 됩니다.',
          ),
        ],
      ],
      scope: t(
        'Local Elasticsearch 9.5.7 single node (1 vCPU, 1 GB heap), Basic license, security off. Median of 10 runs after 2 warm-ups, in two rounds. The match_only_text index lab-logs holds 1 million log documents and the text index lab-map-dynamic 300,000.',
        '로컬 Elasticsearch 9.5.7 단일 노드(vCPU 1, JVM heap 1GB), Basic 라이선스, 보안 끔 환경입니다. 2회 예열 뒤 10회 잰 중앙값을 두 회차로 남겼습니다. match_only_text index lab-logs는 로그 100만 건, text index lab-map-dynamic은 30만 건입니다.',
      ),
    },
    {
      id: 'ad-alert-delay',
      topic: 'ops',
      lab: 'notes',
      route: notesLab('labs/anomaly-detection/alert-ingested'),
      notes: 'ml/anomaly-detection/06-operations',
      verdict: 'depends',
      version: 'Elastic Cloud Hosted 9.6.0',
      fit: { work: ['alerting'], lang: null, paid: true },
      sample: { text: t('2 rules, 1 pair of anomalous buckets', 'rule 2개, 이어진 이상 bucket 1쌍'), small: true },
      action: t(
        'On a rule with Alert delay, set the check interval to the job’s bucket span and confirm in the rule’s run history that an alert opens.',
        'Alert delay를 쓰는 rule은 check interval을 job의 bucket span과 같게 두고, rule 실행 기록에서 alert가 실제로 열리는지 확인하세요.',
      ),
      claim: t(
        'With Alert delay set to 2, two anomalous buckets in a row raise an alert',
        'Alert delay를 2로 두면 이상 bucket이 두 번 이어질 때 알림이 온다',
      ),
      context: t(
        'Alert delay is a common setting on anomaly detection rules for skipping one-off spikes.',
        '한 번 튀고 마는 spike를 거르려고 이상 탐지 rule에 Alert delay를 거는 경우가 많습니다.',
      ),
      takeaway: (f) => {
        const a = f.notesRuns.alertDelay;
        const [b1, b2] = a.buckets.filter((b) => b.at === '12:20' || b.at === '12:25');
        const five = a.fiveMinute.find((e) => e.state === 'new');
        const late = a.oneMinute.filter((e) => e.state === 'new' && e.at >= b1.ingested);
        return t(
          `The ${b1.at} and ${b2.at} buckets scored ${b1.score} and ${b2.score}, both above severity 25. The rule checking every 5 minutes opened an alert at ${five.at}. The rule checking every minute opened ${late.length ? late.length : 'none'} for them.`,
          `${b1.at}, ${b2.at} bucket의 score는 ${b1.score}, ${b2.score}로 둘 다 severity 25를 넘었습니다. 5분마다 실행한 rule은 ${five.at}에 alert를 열었지만, 1분마다 실행한 rule은 ${late.length ? late.length + '건 열었습니다' : '열지 않았습니다'}.`,
        );
      },
      controls: [
        {
          key: 'every',
          label: t('Check interval', 'check interval'),
          options: [
            ['5', t('5 minutes (= bucket span)', '5분 (= bucket span)')],
            ['1', t('1 minute', '1분')],
          ],
        },
      ],
      chart: (f, s) => {
        const a = f.notesRuns.alertDelay;
        const events = s.every === '5' ? a.fiveMinute : a.oneMinute;
        const from = a.buckets.find((b) => b.at === '12:20').ingested;
        const after = events.filter((e) => e.at >= from);
        const state = (e) => (e.state === 'new' ? t('alert opened', 'alert 열림') : t('recovered', 'recovered'));
        return [
          {
            type: 'bars',
            title: t('Bucket score (severity 25 or more counts as anomalous)', 'bucket score (severity 25 이상이 이상)'),
            max: 60,
            rows: a.buckets
              .filter((b) => b.at >= '12:15' && b.at <= '12:35')
              .map((b) => ({
                label: b.at,
                value: b.score,
                text: fmt(b.score, 1),
                tone: b.score >= 25 ? 'warn' : undefined,
                note: t(`result written at ${b.ingested}`, `결과 기록 ${b.ingested}`),
              })),
          },
          {
            type: 'bars',
            title: t(`Alerts from the rule checking every ${s.every} minute${s.every === '1' ? '' : 's'}, after the 12:20 result was written (${from})`, `${s.every}분 주기 rule의 alert (12:20 결과가 기록된 ${from} 이후)`),
            max: 1,
            rows: after.length
              ? after.map((e) => ({ label: e.at, value: 1, text: state(e), tone: e.state === 'new' ? 'warn' : 'good' }))
              : [{ label: t('Until 12:36', '12:36까지'), value: 0, text: t('none', '없음') }],
          },
        ];
      },
      why: (f) => {
        const a = f.notesRuns.alertDelay;
        const r = a.renormalized[0];
        const first = a.oneMinute.find((e) => e.state === 'new');
        return [
          [
            'measured',
            t(
              `The 1-minute rule opened one alert, at ${first.at}, right after it was created. When renormalization lowered the ${r.at} bucket from ${r.first} to ${r.later}, its event.ingested stayed at the time it was first written.`,
              `1분 주기 rule이 연 alert는 만든 직후 ${first.at}의 한 건뿐이었습니다. renormalization으로 ${r.at} bucket의 score가 ${r.first}에서 ${r.later}로 내려가도 event.ingested는 처음 기록된 시각 그대로였습니다.`,
            ),
          ],
          [
            'note',
            t(
              'From 9.6, the rule evaluates only results written after its previous run, while Alert delay counts consecutive runs that found an anomaly. With a 1-minute check on a 5-minute bucket, the runs in between find nothing and the count starts over.',
              '9.6부터 rule은 지난 실행 뒤에 새로 기록된 결과만 평가하고, Alert delay는 이상을 찾은 실행이 몇 번 이어졌는지 셉니다. 5분 bucket을 1분마다 확인하면 그 사이 실행은 아무것도 찾지 못해 횟수가 처음부터 다시 시작된다고 봅니다.',
            ),
          ],
          [
            'docs',
            t(
              'The anomaly detection rule documentation recommends a check interval close to the bucket span. It says results with event.ingested are evaluated once, which avoids duplicate alerts when the check interval is shorter than the bucket span, and that Alert delay is the number of consecutive matches required. It does not describe how the two combine.',
              '이상 탐지 rule 문서는 check interval을 job의 bucket span에 가깝게 두라고 권장합니다. event.ingested가 있는 결과는 한 번만 평가해 check interval이 bucket span보다 짧아도 중복 alert가 나지 않으며, Alert delay는 연속으로 조건을 만족해야 하는 횟수라고 설명합니다. 두 동작이 겹칠 때의 결과는 문서에 나와 있지 않습니다.',
            ),
          ],
          [
            'note',
            t(
              'This is one pair of anomalous buckets on one deployment, so treat it as a reason to test your own rule, not as settled behavior.',
              '배포 하나에서 이어진 이상 bucket 한 쌍으로 본 결과이므로, 확정된 동작이 아니라 내 rule을 직접 시험해 볼 이유로 보세요.',
            ),
          ],
        ];
      },
      scope: t(
        'Elastic Cloud Hosted 9.6.0, 2026-12-14. One high_mean job with a 5-minute bucket span and two Bucket rules with severity 25 and Alert delay 2, checking every 1 and 5 minutes. The 5-minute rule was created at 12:15, after the earlier pair of anomalous buckets.',
        '2026년 12월 14일 Elastic Cloud Hosted 9.6.0입니다. bucket span 5분인 high_mean job 하나에 severity 25, Alert delay 2인 Bucket rule을 check interval 1분과 5분으로 걸었습니다. 5분 rule은 앞선 이상 bucket 쌍이 지나간 12:15에 만들었습니다.',
      ),
    },
  ];
  return { topics, myths };
};
