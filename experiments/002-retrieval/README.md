# Experiment 002 · What did BM25 miss?

[Inspect the recovery matrix](https://munsik.github.io/engineering-mythbusters/retrieval/) · [Live Playground](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live) · [Download the 36 cases](https://munsik.github.io/engineering-mythbusters/retrieval/recovery.csv) · [Protocol](PROTOCOL.md)

**Dense recovered the most original misses. Hybrid retained more of the original hits.** A method can do well on a failure subset and still underperform on the full collection. The 36 queries were selected precisely because BM25 missed them. They should not stand in for the whole test set.

## What happened to the 36?

A hit means at least one labeled document appeared at or above the cutoff. These are counts of queries, not counts of papers. Blank cells in the [CSV](../../docs/retrieval/recovery.csv) mean no match in the first 50.

| Method | Hit in 10 of 36 | Hit in 50 of 36 | Lost from original 264 at 50 | Net change at 50 | Full-set hits at 50 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 | 0 | 0 | 0 | 0 | 264 |
| Dense vector | 15 | 23 | 17 | +6 | 270 |
| Hybrid | 6 | 21 | 1 | +20 | 284 |
| Hybrid + reranker | 9 | 21 | 1 | +20 | 284 |

All 300 historical BM25 lists matched the ordered output of Experiment 001B. Combining the two top-50 lists before applying a final cutoff gives 287 questions with a hit. Taking only the first 50 fused documents leaves 284. The cut drops evidence on two of the original misses and one previous BM25 hit, [query 834](https://munsik.github.io/engineering-mythbusters/retrieval/?id=834#explorer).

- [Query 800](https://munsik.github.io/engineering-mythbusters/retrieval/?id=800#explorer) moves from outside the BM25 pool to dense rank 2, fused rank 20 and reranked rank 1.
- [Query 716](https://munsik.github.io/engineering-mythbusters/retrieval/?id=716#explorer) has evidence at dense rank 38. It falls outside the fused 50 and never reaches the reranker.
- [Query 1191](https://munsik.github.io/engineering-mythbusters/retrieval/?id=1191#explorer) drops from hybrid rank 7 to rank 11 after reranking. The paper stays in the candidate pool but leaves the top ten.

## All 300 questions

| Method | nDCG@10 | MRR@10 | Recall@10 | Recall@50 | Hit queries @10 | p50 ms | p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| BM25 | 0.6606 | 0.6283 | 0.7843 | 0.8687 | 241 | 2.2 | 3.6 |
| Dense vector | 0.6451 | 0.6047 | 0.7833 | 0.8920 | 238 | 5.7 | 7.6 |
| Hybrid | 0.6894 | 0.6490 | 0.8296 | 0.9403 | 253 | 8.0 | 10.9 |
| Hybrid + reranker | 0.6807 | 0.6485 | 0.8064 | 0.9403 | 246 | 517.8 | 538.3 |

Hybrid minus BM25 produced **+0.02884 mean nDCG@10** with a paired percentile 95% interval of **[+0.00592, +0.05071]**. The primary contrast improved 70 questions, tied 197 and regressed on 33. On this corpus, hybrid had the highest observed mean. Hybrid plus reranking versus hybrid alone produced −0.00873 [−0.03552, +0.01831]. That exploratory interval includes zero. Reranking helped the top-ten count for the 36 while reducing the full-set count from 253 to 246.

Recall averages the fraction of each query’s positive passages retrieved. MRR rewards the first relevant hit. nDCG rewards earlier positions for all positives. Labels can include evidence contradicting a claim. Unjudged items receive zero credit. The public labels are incomplete. Query-level bootstrap intervals use 10,000 draws with replacement, sorted numeric IDs and seed 317. They omit model and dataset uncertainty. Related claims can share evidence.

## Measurement design

1. Use [the same 5,183 documents](../../docs/scifact/corpus.json), [300 topics and 339 positive pairs](../../docs/scifact/topics.json) and [archived BM25 lists](../../docs/scifact/run.json) from 001B. Concatenate title and abstract with a space. Use a fresh single-shard index with no replicas and a keyword ID for tie-breaking.
2. BM25 uses Elasticsearch 9.6.0 [match](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-match-query) with the default standard analyzer. Dense uses [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/tree/1110a243fdf4706b3f48f1d95db1a4f5529b4d41) in FP32 with attention-mask mean pooling, 256-token truncation and L2 normalization. Search all 5,183 unindexed [dense_vector](https://www.elastic.co/docs/reference/elasticsearch/mapping-reference/dense-vector) values via [script_score](https://www.elastic.co/docs/reference/query-languages/query-dsl/query-dsl-script-score-query) using cosine plus one. This is exact retrieval with no approximation or ANN tuning.
3. Both branches retrieve 50 results. The client implements [reciprocal rank fusion](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/reciprocal-rank-fusion) with equal weights. Each document contributes 1 / (60 + one-based rank) per list in which it appears. Sort ties by ascending string ID. Truncate the union to 50. This timing includes both sequential retrieval calls and client fusion.
4. For the fourth path run the same FP32 [MiniLM cross-encoder](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2/tree/233902d25c440f23af6f7d6e94d2946bac0bee0a) as in 001B on the first 30 pairs in a padded batch, 256 tokens per pair. Break ties by prior rank. Preserve the last 20 documents. The depth choice used prior results on this same test split and is exploratory. See [Elastic’s native alternative](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/text-similarity-reranker-retriever).
5. Warm up on five non-test strings. Shuffle 1,200 independent pipeline executions with seed 317. Time each query and method once on the same Apple M4 Pro with four ONNX intra-op threads. Include query encoding, local HTTP, retrieval, fusion and inference where applicable. Exclude document encoding, setup and evaluation. p95 is observation 285 of 300 per method. These sequential, shared-machine timings do not predict cluster throughput or production latency.

## Inspect the original measurements

The benchmark interface reads the original Mac trace. Select a query to compare end-to-end times next to nDCG@10. Each time is one pipeline execution for that query. The table above reports percentiles across 300 queries per method.

| Download | Contents |
| --- | --- |
| [Raw run](../../docs/retrieval/run.json) | Environment, model revisions, matrix SHA-256, the 36 original IDs and 300 result records. Each record contains the four top-50 lists, 30 logits in hybrid candidate order and four elapsed times in milliseconds. |
| [Per-query results](../../docs/retrieval/summary.json) | First relevant ranks, quality metrics, totals and all six paired comparisons. A null first rank indicates no labeled paper in the top 50. |
| [Aggregate results](../../docs/retrieval/metrics.json) | Compact table and bootstrap intervals for the interface. |
| [Recovery CSV](../../docs/retrieval/recovery.csv) | The first labeled rank for each of the 36 original misses by method. |
| [Linux replay](../../docs/retrieval/rankings.json) | Separate FP32 replay using archived BM25 lists, exhaustive matrix products and a cross-encoder. |

We compared the original Elasticsearch trace with the independent Linux replay. All **1,200 ordered lists** matched, covering 60,000 rank positions. The largest absolute difference between corresponding components of the original and [Linux document matrices](https://github.com/Munsik/engineering-mythbusters/blob/d83bea72965420b64c4f8d9b3051b711c086d133/docs/retrieval/vectors.f32) was 1.64 × 10⁻⁷. The site uses the original matrix identified in the trace. Only the Mac run contributes latency data.

## Reproduce

Run these commands from the repository root with Python 3.12. The first check needs only the standard library. The second recalculates the quality metrics, nearest-rank timing percentiles and six paired intervals using NumPy.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m unittest discover -s tests -v
python -m pip install -r experiments/001-reranking/requirements.txt
python experiments/002-retrieval/report.py
```

To rebuild the document matrix and replay the lists, run the following commands. New vectors and ranked lists go into the ignored experiment cache, preserving both published snapshots. The models are downloaded with curl and verified by SHA-256. The matrix contains 384 little-endian float32 values per row in [ID order](../../docs/retrieval/ids.json).

```sh
python -u experiments/002-retrieval/build_vectors.py
python -u experiments/002-retrieval/replay.py --matrix-dir experiments/002-retrieval/.cache
python experiments/002-retrieval/report.py experiments/002-retrieval/.cache/rankings.json
```

To measure all four pipelines again, start a [disposable Elasticsearch 9.6.0 node](../001-reranking/README.md#reproduce-from-the-repository-root) on loopback port 19237. This reproduction script creates a unique temporary index and removes it afterwards. It writes a new trace to a local cache without replacing the published data. Expect timings to vary.

```sh
python -u experiments/002-retrieval/measure.py
python experiments/002-retrieval/report.py experiments/002-retrieval/.cache/measured.json
```

## Live mode

Type an English question, choose an original miss, or use Run live in the benchmark. The Web Worker builds BM25 locally, embeds your text with a quantized sentence encoder, scans the saved FP32 matrix, and applies RRF. Select **Rerank top 30** to run quantized MiniLM on the saved hybrid candidates. Browser tokenization, quantization and batching can change the ranking. The interface labels exact test texts with official judgments and displays their recorded first-hit ranks for comparison. Other searches are ungraded.

Cards show incremental stage costs excluding setup. The search status includes setup. The first search loads about 50 MB of assets and optional reranking adds about 23 MB before transfer compression. No account or external inference service is needed. The app does not send query text to a backend. Shared links include text in the fragment and exported JSON includes the query. [Dataset and model credits](../../NOTICE.md).
