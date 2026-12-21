# From retrieval scores to application decisions

[한국어](#한국어) · [Run the comparison](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&k=5&ms=10#scenario)

## Available now · evidence under a time limit

For a RAG application, a result can arrive too late or rank below the documents the application forwards. Set K and a deadline. For each of the 300 SciFact queries, count a success only if a labeled paper appears in the first K **and** the measured search finishes within the deadline. Among methods meeting the p95 target, prefer the highest success count, breaking ties by lower p95. The CSV includes the two outcomes separately so reviewers can audit each case.

| Scenario | BM25 | Dense | Hybrid | Hybrid + reranker | Highest count within p95 budget |
| --- | ---: | ---: | ---: | ---: | --- |
| [5 papers, 5 ms](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&k=5&ms=5#scenario) | 220 | 43 | 0 | 0 | BM25 |
| [5 papers, 10 ms](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&k=5&ms=10#scenario) | 223 | 226 | 210 | 0 | Dense |
| [5 papers, 20 ms](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&k=5&ms=20#scenario) | 223 | 226 | 232 | 0 | Hybrid |
| [1 paper, 1,000 ms](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&k=1&ms=1000#scenario) | 160 | 151 | 164 | 169 | Hybrid + reranker |

These examples illustrate sensitivity to the chosen constraints. Deadlines were selected after measurement. K changes only the cutoff for inspection. [Recorded timings](docs/retrieval/run.json) come from one Mac and one sequential run per query and method. A hit can refute the claim. Answer generation, concurrency and production network overhead remain unmeasured.

## Now available

[Elasticsearch lab and reproduction guide](experiments/native/) · [Interactive experiments 003–010](https://munsik.github.io/engineering-mythbusters/native/?lab=003&lang=en)

The native lab covers exact search, HNSW, int8, filtered retrieval, RRF, Linear and reranking. Experiments 003 and 007–009 are small Korean pilots with synthetic judgments. Experiment 004 replays RRF settings. Experiment 010 simulates selective reranking. The next validation steps below extend those measurements.

[011 · Hybrid on Basic](experiments/011-hybrid/) compares nine strategies on two Elasticsearch 9.6.0 nodes. Inspect [a tied result](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=en&q=507#detail) or compare repeated timings on the same Trial node. Sustained multi-shard load remains open.

## Further validation

1. **Does hybrid still help in Korean?** Compare Korean BM25 with Nori, multilingual E5, equal-weight RRF and a normalized linear blend. Use the Korean MIRACL corpus and labels. Select weights and depth using training queries only, then freeze the protocol before scoring dev. Report paired nDCG@10, Hits@5, gains and losses by query length. Separately test original and spacing-perturbed queries with unchanged intent. Treat these as paired variants. Keep a small, separately judged set of product codes, English acronyms and Korean troubleshooting requests for domain transfer. Never pool these with the benchmark.
2. **Does the fastest design survive load?** Replay a fixed query mix on a dedicated cluster and separate load driver. Compare exact search on a tractable reference subset with approximate kNN at several candidate depths. Hold corpus, hardware, shard count and relevance labels fixed. Test warm and cold runs, concurrent users and selective tenant filters. Publish throughput, p50/p95/p99, timeout rate, memory and relevant results delivered on time. Include failed requests in the denominator. Tune only on a development split.
3. **When should an agent decline to answer?** Compare single-pass retrieval with a bounded second search through an index search tool. Use synthetic tenant roles, conflicting versions and deliberately unanswerable questions. Enforce authorization before retrieval and check every returned passage, tool trace and citation. Block promotion on any unauthorized disclosure. Report correct abstention, citation support, tool calls, latency and cost per supported answer. Review disagreements against source text.

## 한국어

[실험 011](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko)은 Basic과 Trial에서 검색 방식 9가지를 비교합니다. 같은 Trial 인덱스에서 앱과 내장 기능의 순위, 응답시간, 전송량을 확인할 수 있습니다. 여러 샤드에 장시간 부하를 주는 실험은 아직 진행하지 않았습니다.

### 지금 실행할 수 있는 실험

[문서 5개와 검색 시간 10ms로 시작](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=ko&k=5&ms=10#scenario)한 뒤 20ms로 바꿔 보세요. 상위 5개에 관련 논문이 하나 이상 있고 검색 시간도 목표 이내일 때만 성공으로 셉니다. p95 목표를 충족하는 방식 가운데 성공 건수가 가장 많은 방식을 표시합니다. 동률이면 p95가 낮은 쪽을 선택합니다.

10ms에서 벡터 검색은 226건, 하이브리드는 210건입니다. 20ms로 늘리면 하이브리드가 232건으로 올라갑니다. 초과 건수를 눌러 어떤 질문에서 시간이 걸렸는지 살펴보고 CSV로 확인할 수 있습니다.

목표 시간은 측정 후 시연용으로 선택했습니다. K를 바꾸면 결과를 읽는 범위만 달라집니다. Mac 한 대에서 질문과 방식별로 한 번씩 순차 실행한 기록입니다. 생성 답변의 정확도와 시간, 동시 요청과 운영 환경의 네트워크 비용은 측정하지 않았습니다.

### 지금 확인할 수 있는 결과

[Elasticsearch 실험실](https://munsik.github.io/engineering-mythbusters/native/?lang=ko)에서 실제 검색 엔진으로 측정한 결과와 실험 003~010을 살펴볼 수 있습니다. 한국어 실험은 직접 만든 고객 문의로 진행했습니다. 더 큰 공개 자료와 실제 요청 부하를 적용하는 일은 다음 단계입니다.

### 다음 검증 과제

1. **한국어에서도 하이브리드가 유리할까?** MIRACL 한국어 자료에서 Nori 기반 BM25, 다국어 E5, RRF, 점수를 정규화한 가중합을 비교합니다. 학습용 질문으로만 가중치와 후보 수를 정하고 평가 전에 고정합니다. 별도 검증 질문에서 nDCG@10과 상위 5개 검색 성공 건수, 개선·손실을 비교합니다. 같은 질문에 띄어쓰기 변형을 적용해 순위가 얼마나 흔들리는지 측정합니다. 제품 코드, 영문 약어, 한국어 장애 문의는 별도 평가 세트로 분리합니다.
2. **동시 요청에서도 목표 시간을 지킬까?** 전용 클러스터와 부하 발생기를 분리합니다. 같은 자료와 장비에서 exact kNN을 기준으로 근사 kNN 후보 수, 동시 사용자 수, 캐시 상태, 테넌트 필터 조건을 바꿉니다. 처리량, p50·p95·p99, 메모리, 시간 초과율과 시간 내 검색 성공률을 함께 봅니다. 실패한 요청도 분모에 포함합니다.
3. **에이전트는 언제 답변을 보류해야 할까?** 한 번만 검색하는 방식과 한 차례 추가 검색을 허용하는 방식을 비교합니다. 가상의 고객사별 권한, 서로 다른 버전의 문서, 정답이 없는 질문을 준비합니다. 검색 전에 권한을 적용하고 검색 결과·도구 기록·인용에서 권한 밖 문서가 한 건이라도 노출되면 배포를 보류합니다. 올바른 답변 보류율, 인용 근거 충족률, 호출 횟수, 응답시간, 근거가 확인된 답변당 비용을 비교합니다.

### References / 참고 자료

- [MIRACL data and splits](https://huggingface.co/datasets/miracl/miracl/blob/main/README.md) · [Nori](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori) · [Multilingual E5](https://www.elastic.co/docs/explore-analyze/machine-learning/nlp/ml-nlp-e5)
- [RRF](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/rrf-retriever) · [Linear retriever](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/linear-retriever) · [Ranking evaluation](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/search-rank-eval)
- [Elastic benchmark methodology](https://elasticsearch-benchmarks.elastic.co/) · [kNN filtering](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-knn-query)
- [Agent Builder index search](https://www.elastic.co/docs/explore-analyze/ai-features/agent-builder/tools/index-search-tools) · [Document-level security for connectors](https://www.elastic.co/docs/reference/search-connectors/document-level-security)
