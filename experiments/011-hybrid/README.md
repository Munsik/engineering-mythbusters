# 011 · Can you run hybrid search on Basic?

[English demo](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=en) · [한국어 데모](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko) · [한국어 설명](#한국어) · [Measurements](../../docs/hybrid/metrics.csv) · [Per-query measurements and ranks](../../docs/hybrid/trace.json)

**Yes.** On Elasticsearch 9.6.0, Basic accepted a single search combining `query` and `knn`. It also accepted two independent searches in one `_msearch` call. Our Python client combined those two lists. The **built-in** RRF and Linear retrievers each returned HTTP 403 with an explicit license error on Basic and HTTP 200 on Trial. The trace includes the license type, status and probe responses. We ran the reranker only on Trial.

These were two fresh self-managed nodes. Trial gave us access to the features under test. We did not benchmark a paid deployment or evaluate pricing. Check [Elastic subscriptions](https://www.elastic.co/subscriptions) for your deployment.

## What changed?

| Method | Node | nDCG@10 | Queries with evidence in the first five, out of 300 |
| --- | --- | ---: | ---: |
| BM25 | Basic | 0.6606 | 223 |
| HNSW | Basic | 0.6451 | 226 |
| Raw sum | Basic | 0.6708 | 227 |
| Raw boosts 0.3 and 0.7 | Basic | 0.6775 | 229 |
| Client RRF | Basic | 0.6949 | 233 |
| Client Linear | Basic | 0.7146 | 233 |
| Native RRF | Trial | 0.6887 | 233 |
| Native Linear | Trial | 0.7146 | 233 |
| Native RRF + local MiniLM | Trial | 0.6807 | 229 |

We repeated all six Basic paths on Trial. All six returned identical ordered top tens across the two nodes for every query. The two lists of 50 candidates and their scores also matched. To study where fusion runs, compare client and native **on the same Trial index**.

| Trial path | Mean request + response | App CPU, ms per search, runs 1 / 2 | p95, ms, runs 1 / 2 |
| --- | ---: | ---: | ---: |
| Client RRF | 17.58 kB | 0.298 / 0.351 | 2.01 / 1.99 |
| Native RRF | 9.43 kB | 0.267 / 0.301 | 3.65 / 2.29 |
| Client Linear | 17.58 kB | 0.280 / 0.375 | 1.91 / 2.32 |
| Native Linear | 9.49 kB | 0.264 / 0.262 | 2.28 / 2.30 |

One worker, 300 queries per run. Returning ten hits instead of two lists of 50 cut uncompressed body bytes by about 46%. Latency varied. With four workers and 60 queries per run, native Linear p95 ranged from 2.31 to 23.36 ms. These short bursts cannot establish sustained throughput.

### Ties explain the apparent RRF gap

[Query 507](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=en&method=rrf&q=507#detail) has two papers ranked first and second in opposite orders. Both score 1/61 + 1/62. The app keeps the first paper it sees, scanning BM25 first. The labeled paper ranked first in the app and second in Elasticsearch.

Across 300 queries, the ordered top ten differed on 67 for RRF and 11 for Linear. The set of papers differed on 26 and zero respectively. All 154 changed RRF positions and all 22 changed Linear positions tied under the reconstructed scores. Sorting ties by numeric paper ID reproduced the observed native order on all 300 queries for both methods. This is a post-hoc simulation on one index built in ascending numeric ID order. Do not assume Elasticsearch promises that tie order. [Experiment 002](../002-retrieval/) used exact dense search and a string ID tie-break. Its Hybrid row is a separate baseline.

### How much evidence is there?

On Basic, client Linear gained 0.0540 nDCG@10 over BM25 (95% interval +0.0321 to +0.0763). It improved 72 queries and hurt 25. On Trial, native minus client RRF was −0.0062 (−0.0135 to +0.0003). The interval includes zero. Both Linear implementations scored identically on each query. Adding MiniLM to native RRF changed nDCG by −0.0079 (−0.0346 to +0.0197). This run provides little evidence for adding that reranker by default.

We used binary SciFact labels and log₂(rank + 1) discounting. A hit means at least one labeled paper, which may contradict the claim. We bootstrapped paired per-query differences with 10,000 resamples, seed 1101 and percentile endpoints. Repeated timings do not increase the quality sample beyond 300. The test split has been examined before. These intervals are exploratory and unadjusted for multiple comparisons.

## Reproduce from the repository root

To verify the published data, use Python 3.12 and NumPy. The check runs offline and does not start Elasticsearch.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install numpy==2.2.6
python experiments/011-hybrid/analyze.py --check
```

For a new measurement, use a clean, disposable Elasticsearch 9.6.0 distribution on a private development machine. In the first terminal set `ES_HOME` to its extracted directory. Authentication is disabled on loopback. The launcher uses fresh temporary data paths, HTTP ports 19271 and 19272 and transport ports 19371 and 19372. Keep these ports free. Never use a shared installation.

```sh
ES_HOME=/path/to/elasticsearch-9.6.0 bash experiments/011-hybrid/nodes.sh
```

After both nodes report ready, run in a second terminal. The first run downloads checksum-pinned ONNX models. The published document matrix is already in the repository.

```sh
. .venv/bin/activate
python -m pip install -r experiments/001-reranking/requirements.txt
python -u experiments/011-hybrid/measure.py --output .cache/011/trace.json
python experiments/011-hybrid/analyze.py --directory .cache/011
```

Stop the launcher with Ctrl+C after the run. It also stops after about 45 minutes. Temporary logs and data remain in the printed directory. The harness removes its own indices and temporary inference endpoint on normal exit. A ten-query smoke test is available via `--quick` with a separate output path. The analyzer requires a full run. If ranks diverge between repeats or common paths, inspect the trace before pooling any results.

## Measurement boundaries

- Apple M4 Pro, two single-node processes, 1 GiB heap each, one primary, no replicas, one merged segment per index. We ran one method at a time. Each index held 5,183 SciFact titles and abstracts. The 384-dimensional FP32 cosine vectors came from all-MiniLM-L6-v2. HNSW used m=16, ef_construction=100, k=50 and num_candidates=100.
- [Request builder](measure.py) and [shared native retrievers](../native/run.py). Both raw sums use top-level query and knn. Boosts multiply raw scores. They do not fix the share of the final score. We used illustrative weights without tuning. Both fusion methods use up to 50 hits per list. RRF uses a constant of 60. Linear gives each min–max normalized score a weight of 0.5. Missing documents contribute zero.
- One HTTP request per search. Client fusion uses two subsearches. Native reranking passes the first 30 RRF hits to a single-request local custom inference service running ms-marco-MiniLM-L6-v2 in FP32. The elapsed time includes inference. All methods return ten IDs to the caller with document source disabled.
- Each of 15 paths ran twice with one worker over all 300 queries and twice with four workers over a fixed sample of 60. We randomized method order, reversed it on the second pass, shuffled query order and excluded five warm-ups per block. The trace holds 10,800 timed requests. Each row stores elapsed ms, caller thread CPU ms, request bytes, response bytes and ordered IDs. The CSV separates timing sample size (`n`) from the quality denominator (`quality_n`).
- Measurements cover serialization, loopback HTTP, parsing and client fusion. Query embeddings were precomputed. Body bytes exclude headers, transport and the inference hop. CPU excludes Elasticsearch and model work. QPS divides completed calls by elapsed block time, including small bookkeeping costs. Each worker sends another request after the previous one finishes. Percentiles use nearest rank. At n=60, p99 is the maximum.
- Before deployment, test your own queries, filters, shards, document fetches, compression, network distance and sustained load. Compare failure handling, pagination and ownership of ranking logic. A client must check both subresponses even if the HTTP status is 200. Tie policy matters when an application forwards just one result.

## 한국어

Basic에서 하이브리드 검색을 시작하려면 `query + knn`으로 키워드 점수와 벡터 점수를 합쳐 보세요. 가중치 0.3과 0.7은 원점수에 곱하는 값입니다. 두 검색이 최종 점수에 30%와 70%씩 기여한다는 뜻은 아닙니다.

순위를 기준으로 합치거나 점수를 정규화하려면 `_msearch`로 두 목록을 받아 앱에서 계산할 수도 있습니다. 이번 실험에서는 각 목록에서 50개씩 받아 상위 10개를 골랐습니다. Basic에서 내장 RRF와 Linear를 요청하면 모두 라이선스 오류로 HTTP 403이 반환됐습니다. 내장 기능은 별도로 띄운 Trial에서 측정했습니다. 유료 환경의 성능이나 비용을 측정한 실험은 아닙니다.

**어떤 차이가 있었나요?** Basic에서 앱으로 계산한 Linear는 BM25보다 관련 논문을 상위 5개 안에 올린 질문이 10개 더 많았습니다. 평균 nDCG@10은 0.0540 올랐습니다. 질문별로 보면 72개는 개선됐지만 25개는 하락했습니다. 어떤 질문에서 손해를 보는지 함께 살펴보세요.

동일한 Trial 인덱스에서 앱과 내장 기능을 비교하면 Linear의 질문별 nDCG@10은 모두 같았습니다. RRF는 상위 10개 순서가 67개 질문에서 달랐습니다. 순위가 달라진 154자리 모두 다시 계산한 점수가 같았습니다. [507번 질문](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko&method=rrf&q=507#detail)에서 동점 기준을 바꿔 보세요. 논문 번호가 작은 순으로 정렬하면 이번 색인의 결과와 일치합니다. 다른 환경에서도 같은 순서가 보장되지는 않습니다.

**실무에서는 무엇을 확인해야 할까요?** 내장 기능은 앱과 주고받는 HTTP 본문을 약 46% 줄였습니다. 응답시간은 회차별 편차가 컸습니다. 특히 동시 요청 4개는 회차당 60건이라 p99가 곧 최댓값입니다. 실제 문서 본문을 가져오는 비용, 샤드 수, 필터, 네트워크와 장시간 부하를 포함해 다시 측정하세요. 앱에서 합칠 때는 일부 검색 실패, 동점, 페이지 이동을 어떻게 처리할지도 정해야 합니다.

**재현 방법**은 [위 명령](#reproduce-from-the-repository-root)을 따르세요. 기존 기록 검증에는 Python과 NumPy만 필요합니다. 재측정할 때는 인증을 끈 노드 두 개를 로컬에 띄우므로 별도 테스트 설치본을 사용하세요. 두 노드가 준비되면 두 번째 터미널에서 측정과 분석을 실행합니다. 작업을 마친 뒤 첫 번째 터미널에서 Ctrl+C로 종료하세요.

## References

[Elastic subscriptions](https://www.elastic.co/subscriptions) · [kNN and hybrid search](https://www.elastic.co/docs/solutions/search/vector/knn) · [Multi search](https://www.elastic.co/docs/api/doc/elasticsearch/operation/operation-msearch) · [RRF](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/rrf-retriever) · [Linear](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/linear-retriever) · [Text similarity reranker](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/text-similarity-reranker-retriever) · [SciFact data and attribution](../../NOTICE.md)
