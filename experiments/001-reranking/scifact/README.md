# Experiment 001B · Reranking on BEIR SciFact

[Explore the benchmark](https://munsik.github.io/engineering-mythbusters/) · [Try a custom question](https://munsik.github.io/engineering-mythbusters/?mode=live) · [Frozen protocol](PROTOCOL.md) · [Sources and rights](../../../NOTICE.md)

## Question and observed result

Would increasing the reranking window from 30 to 50 improve nDCG@10? The point estimate decreased by **0.00775**, with a paired percentile 95% interval of **[−0.01621, +0.00025]**. It includes zero. The test does not establish a consistent gain or loss. The local p95 increased from 780.5 to 1,428.7 ms. Those timing estimates are specific to this machine and workload.

| Candidate window | nDCG@10 | MRR@10 | Recall@10 | p50 (ms) | p95 (ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 | 0.6606 | 0.6283 | 0.7843 | 3.1 | 4.2 |
| 10 | 0.6669 | 0.6390 | 0.7843 | 173.2 | 300.5 |
| 30 | 0.6748 | 0.6480 | 0.7859 | 532.1 | 780.5 |
| 50 | 0.6670 | 0.6413 | 0.7736 | 913.1 | 1,428.7 |

All 300 test IDs are included. The archive contains 5,183 scientific abstracts and 339 positive query–document pairs. Relevance in this task means a paper contains evidence for assessing a claim, including contradictory evidence. Unjudged documents receive zero gain. The human labels are sparse.

**Why the first stage matters.** Recall@50 averaged 0.8687. For 36 queries, none of the known relevant documents reached the candidate pool. Reranking could not recover them. Reordering exactly ten hits also cannot change Recall@10. At 30 vs 50, three scores rose, 279 tied and 18 fell. A tie on nDCG@10 does not imply an unchanged list.

## Reproduce

Start a disposable local Elasticsearch 9.6.0 node bound to loopback as described in the [parent setup](../README.md#reproduce-from-the-repository-root). The recorded run used a Darwin arm64 archive, 768 MiB heap, one primary, no replicas and no concurrent clients in the benchmark. The benchmark creates a randomly named index and deletes only that index on exit. Use Python 3.12 and curl. Run from a fresh clone because the script replaces the four data files in the working tree.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r experiments/001-reranking/scifact/requirements.txt
python experiments/001-reranking/scifact/run.py
python -m unittest discover -s tests -v
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

The loader checks the [BEIR archive](https://public.ukp.informatik.tu-darmstadt.de/thakur/BEIR/datasets/scifact.zip) SHA-256 against `536e14446a0ba56ed1398ab1055f39fe852686ecad24a6306c80c490fa8e0165`. It also verifies model and tokenizer hashes in [benchmark.py](../benchmark.py). Set `MODEL_CACHE` to use an existing directory. To recompute metrics and intervals from the saved rankings without Elasticsearch or new inference, install the same requirements and run `python experiments/001-reranking/scifact/report.py`.

## Pipeline and validity

1. Concatenate each title and abstract. Send an Elasticsearch [match query](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-match-query) to one standard-analyzed [BM25 field](https://www.elastic.co/docs/reference/elasticsearch/index-settings/similarity). Use no text manipulation, stemming plugin or relevance feedback. Sort BM25 ties by document ID as a string. Verify identical ordered candidate IDs across requests.
2. Score the selected prefix with a CPU ONNX client using [MiniLM L6](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2/tree/233902d25c440f23af6f7d6e94d2946bac0bee0a), FP32, four intra-op threads and one padded batch per query. Truncate the pair to 256 tokens including special tokens. Preserve BM25 order on logit ties. The full abstract remains visible in the UI even when only a prefix was scored. The native [Elastic text similarity reranker](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/text-similarity-reranker-retriever) is an alternative implementation that was not timed here.
3. Use five training queries to warm up all conditions. Randomize 1,200 requests with seed 317. Time one observation per test query per setting, from HTTP request construction through final sorting. Exclude startup and evaluation. Report nearest-rank p50 and p95 across 300 observations per condition. The machine was shared with development tasks. No load test, throughput estimate or timing significance claim is intended.
4. Divide DCG by ideal DCG using binary gains and log2(rank + 1) discount at 10. Compute reciprocal rank at 10 and recall at 10 per ID and macro-average. Cross-check all three metrics against the pytrec_eval bindings, including missing hits as zero. The standard-library tests independently reconstruct each top ten from logits. See also [Elasticsearch ranking evaluation](https://www.elastic.co/docs/api/elasticsearch/v9/operation/operation-rank-eval).
5. Subtract scores within each query before resampling. Generate 10,000 samples of 300 query indices with replacement using NumPy seed 317. Report the 2.5th and 97.5th percentiles of mean changes. Only 30 → 50 was the primary comparison. The other five are exploratory with no multiplicity adjustment. Related claims can share abstracts. The interval accounts for query variation, not corpus, model, label or machine variation.

## Inspect the evidence

- [corpus.json](../../../docs/scifact/corpus.json) contains title and abstract by ID. [topics.json](../../../docs/scifact/topics.json) contains query text and labeled IDs.
- [run.json](../../../docs/scifact/run.json) stores the measurement environment and, for every query, ordered BM25 pool, top tens, logits in candidate order, total milliseconds and retrieval milliseconds.
- [summary.json](../../../docs/scifact/summary.json) stores per-query metrics, means, percentile timings, win/tie/loss counts, first-stage misses and six paired intervals.
- [Live mode](../../../docs/live/worker.mjs) computes BM25 locally over Unicode word and number tokens with k1 = 1.2 and b = 0.75. Its quantized model runs on WebAssembly in batches of up to four. Switching the comparison baseline reuses the selected window’s logits. It does not retime a smaller inference call. No grades are inferred for custom queries. These device-specific scores and timings are excluded from the benchmark.

The scientific domain, short relevance pools, truncation, single reranker and first-stage settings limit generalization. This is an independent run on the BEIR data, not an official leaderboard submission.
