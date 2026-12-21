# Elasticsearch lab

[English replay](https://munsik.github.io/engineering-mythbusters/native/?lang=en) · [한국어 실측 결과](https://munsik.github.io/engineering-mythbusters/native/?lang=ko) · [한국어 설명](#한국어)

The SciFact run here used **Trial**. In [011](../011-hybrid/) we also tested Basic. Basic accepted `query + knn` and `_msearch`. Its built-in RRF and Linear retrievers returned HTTP 403.

## Which parts actually run on Elasticsearch?

The website reads [saved response IDs and timings](../../docs/native/scifact.json). The scripts here sent real requests to a disposable Elasticsearch 9.6.0 node. The English SciFact run used one primary, no replicas and one merged segment on an Apple M4 Pro, with a 1 GiB heap and a fresh local trial license. No remote inference service or API credit was used.

| Pipeline | What ran |
| --- | --- |
| BM25 | Standard retriever on title plus abstract. Cross-checked with normalized DCG at 10 through `_rank_eval`. |
| Exact | Cosine `script_score` over all 5,183 papers, using the float field. |
| HNSW float and int8 | The same 384-dimensional vector in two fields. Both use cosine, M 16, ef_construction 100, k 50 and num_candidates 100. |
| RRF and Linear | Native two-branch retrievers over BM25 and float HNSW. Depth 50. RRF constant 60. Linear weights 0.5 each, min–max normalization per branch. |
| RRF + MiniLM | Native `text_similarity_reranker` passes the first 30 to a temporary Elasticsearch custom inference endpoint. A Python service on loopback runs the FP32 cross-encoder from 002 and returns scores. Elasticsearch returns the first 10 results. |
| Filter experiment | Partition by numeric paper ID modulo 10. Keep bucket zero. Compare exact filtered cosine with kNN filtering and with a post-filter after unfiltered kNN. Measure overlap with the exact eligible top 10, counting missing slots as misses. This filter does not model access control. |

The question vectors use the pinned all-MiniLM-L6-v2 model from 002. After five warm-up inputs, we shuffled 300 questions × 10 methods with seed 317. Each timing includes local HTTP and decoding the response, including inference for reranking. Document indexing, query encoding, answer generation and online concurrency are excluded. The search request returns IDs without source. Rerank and filter requests return at most 10 documents, other requests return 50. The p95 is the 285th fastest of 300 observations. **Do not compare these numbers directly to the end-to-end timings in 002.**

The [analysis](../../docs/native/analysis.json) resamples paired query differences 10,000 times with seed 317. Each interval compares one method with BM25. The test split was previously inspected. These exploratory intervals are unadjusted and do not establish which method is best on new data. In particular, separate intervals against BM25 cannot establish a difference between Linear and RRF. HNSW graph construction, hardware and tie order can change the results. Disk usage comes from `_disk_usage`. The estimate includes stored vectors and cannot establish the resident memory footprint.

## Reproduce locally

Use a **new, disposable** Elasticsearch 9.6.0 installation. These loopback settings disable authentication. Never apply them to a shared cluster. The example uses a self-generated trial on a fresh data directory for advanced features. Verify your license before reproducing. No script starts a trial on an existing cluster.

In the extracted Elasticsearch directory, install Nori for the Korean run. Start the node in its own terminal.

```sh
bin/elasticsearch-plugin install analysis-nori
ES_JAVA_OPTS="-Xms1g -Xmx1g" bin/elasticsearch \
  -Ecluster.name=mb-native-local -Ediscovery.type=single-node \
  -Enetwork.host=127.0.0.1 -Ehttp.port=19258 -Etransport.port=19358 \
  -Expack.security.enabled=false -Expack.ml.enabled=false \
  -Expack.license.self_generated.type=trial -Eingest.geoip.downloader.enabled=false
```

From the repository root in another terminal, use Python 3.12. The first run downloads checksum-pinned models to the ignored 002 cache. The original document matrix is already in the repository. Each invocation builds and removes a unique index. The reranking wrapper also creates and removes a temporary inference endpoint on the disposable node. The Python process and Elasticsearch must share a loopback network. Stop the test node after use.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r experiments/001-reranking/requirements.txt
python experiments/native/local_rerank.py --query "How does sleep affect memory?" --top 3
python experiments/native/local_rerank.py --output .cache/native.json
python experiments/native/run.py --output .cache/without-reranker.json
```

The final command omits reranking. An explicitly supplied `--reranker` with `run.py` uses that existing inference endpoint, which may process text outside your machine. The published run used only `local_rerank.py`. The generated endpoint identifier in the trace is historical and cannot be reused.

To audit the **published** results without starting Elasticsearch, run these commands from the repository root. The analysis reads checked-in artifacts and never overwrites a new run.

```sh
python -m unittest discover -s tests -v
python experiments/native/analysis.py
node tests/fusion.mjs
```

## Korean customer support pilot

[Thirty fictional articles and 36 Korean requests](service.tsv) cover ordering, delivery, payments and accounts. Each of 30 requests has one hand-assigned answer. Six are deliberately unanswered. This small authored set shares wording and intent with its articles. It cannot substitute for MIRACL or production judgments. English display translations do not enter inference.

Use the Nori plugin and a loopback Ollama server with `embeddinggemma-2:270m`, `bge-m3:latest` and `gemma4:latest` installed. The exact local digests used are in [service.json](../../docs/native/service.json). Tags can move. Compare digests before interpreting differences. The script checks installed models and does not automatically pull weights.

```sh
python experiments/native/service.py --output .cache/service.json
```

- **003** compares Nori BM25, a no-space query stress test, two exact cosine searches, and native RRF and Linear over Nori plus BGE-M3. Fusion uses depth 10, constant 60 or equal min–max weights. Every comparison at a given K uses the same 30 answerable requests.
- **004** [recombines the original 002 rankings](../../docs/retrieval/fusion.mjs). Only the new RRF row is recalculated. Reranking always uses the recorded 60, so no scores are invented for new candidates. The K control is independent of the deadline simulator. No new latency is attributed to replay.
- **005 and 006** use the English SciFact vector and filter measurements above.
- **007** compares two embedding models on the same raw Korean inputs without task-specific prefixes. Model family, dimensions, quantization and parameter count all vary. This is not a controlled test of size alone.
- **008** gives Gemma 4 up to three Nori or RRF articles. The prompt asks for one routing code or NONE. A successful code must be correct and present in the supplied context. We score abstention separately on the six unanswered requests. This is a bounded RAG classification task. It does not assess free-form answers.
- **009** reuses the Nori response. Only a literal NONE triggers one new BGE-M3 lookup and model decision. Fourteen of 36 requests triggered a retry. Retrieval lists were precomputed, so this is a fixed policy replay with actual second model calls, not an autonomous agent or an end-to-end latency test.
- **010** replays the original English retrieval lists. If there is no overlap in the first N keyword and dense results, substitute the original reranked list. Otherwise keep Hybrid. We report simulated calls and measured-rank quality, not dollar savings.

## 한국어

이 실험의 SciFact 검색에는 Trial을 사용했습니다. [실험 011](../011-hybrid/#한국어)에서는 Basic과 Trial에서 같은 요청을 실행했습니다. Basic에서는 `query + knn`과 `_msearch`가 동작했고 내장 RRF와 Linear는 라이선스 오류로 실행되지 않았습니다.

이 페이지는 로컬 Elasticsearch 9.6.0에서 실행한 결과를 재생합니다. GitHub Pages에서 검색 서버로 직접 연결하지 않습니다. 위 명령에서 `--query`에 영어 질문을 넣으면 실제 Elasticsearch에 요청을 보낼 수 있습니다. 실행할 때마다 임시 색인을 만들고 종료 시 삭제합니다. 보안 기능을 끈 예제이므로 외부에서 접속할 수 없는 별도 테스트 노드에서만 실행하세요. 기존 클러스터의 라이선스는 변경하지 마세요.

SciFact에서는 논문 5,183편과 질문 300개로 검색 방식과 필터 조건을 비교했습니다. 질문 벡터를 미리 계산하고 검색 요청부터 응답 해석까지 걸린 시간을 쟀습니다. 상위 30편을 rerank하는 경우에는 Elasticsearch가 호출한 로컬 모델의 추론 시간도 포함했습니다. 질문 임베딩과 답변 생성 시간은 제외했습니다. 실험 002와 시간의 측정 범위가 다릅니다.

한국어 실험의 문의와 안내문은 직접 만든 예시입니다. 안내문 30건과 답이 있는 문의 30건, 답이 없는 문의 6건을 사용했습니다. 008과 009에서는 문서에 있는 접수 코드를 맞혀야 정답으로 인정하고, 답이 없는 경우에는 모델이 답변을 보류했는지 따로 봅니다. 실제 고객 데이터나 한국어 전반의 검색 품질로 해석할 수 없습니다.

실험 004와 010은 공개된 002 검색 목록을 재사용합니다. 설정에 따라 순위와 호출 횟수가 어떻게 달라지는지 살펴보는 용도입니다. 설정값을 채택하기 전에는 별도 검증 데이터와 실제 운영 부하로 다시 시험해야 합니다.

## References

[Elastic RRF](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/rrf-retriever) · [Linear](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/linear-retriever) · [Reranker](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/text-similarity-reranker-retriever) · [Custom inference](https://www.elastic.co/docs/api/elasticsearch/operation/operation-inference-put-custom) · [Ranking evaluation](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/search-rank-eval) · [kNN](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-knn-query) · [Vector mapping](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/dense-vector) · [Disk usage](https://www.elastic.co/docs/api/doc/elasticsearch/operation/operation-indices-disk-usage) · [Nori](https://www.elastic.co/docs/reference/elasticsearch/plugins/analysis-nori) · [Ollama embeddings](https://docs.ollama.com/api/embed) · [Ollama generation](https://docs.ollama.com/api/generate)
