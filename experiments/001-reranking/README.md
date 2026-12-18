# 001 · Does reranking more documents help?

[Playground](https://munsik.github.io/engineering-mythbusters/) · [Protocol](PROTOCOL.md) · [English questions](queries.tsv) · [Fictional passages](passages.tsv) · [Recorded run](../../docs/results.json)

## Reproduce from the repository root

To review the stored run, only Python 3 is needed. The tests reconstruct every top ten from its model logits and verify each nDCG score.

```sh
python3 -m unittest discover -s tests -v
```

To collect new measurements, use Python 3.12, curl, a disposable local Elasticsearch 9.6.0 node and enough memory for both the node and the model. The recorded run used the official Darwin arm64 archive on an Apple M4 Pro. The Docker alternative below may produce different timings. The local single-node configuration has authentication disabled. Keep it isolated, bind only to loopback and never reuse it for sensitive data.

Start a temporary node in one terminal. Stop it with Ctrl+C after testing.

```sh
docker run --rm --name mb001-es -p 127.0.0.1:19237:9200 \
  -e discovery.type=single-node -e xpack.security.enabled=false \
  -e xpack.ml.enabled=false -e ingest.geoip.downloader.enabled=false \
  -e 'ES_JAVA_OPTS=-Xms768m -Xmx768m' \
  docker.elastic.co/elasticsearch/elasticsearch:9.6.0
```

For an archive installation, the equivalent command from the extracted directory is

```sh
ES_JAVA_OPTS='-Xms768m -Xmx768m' bin/elasticsearch \
  -Ediscovery.type=single-node -Ehttp.port=19237 -Etransport.port=19337 \
  -Enetwork.host=127.0.0.1 -Expack.security.enabled=false \
  -Expack.ml.enabled=false -Eingest.geoip.downloader.enabled=false
```

In another terminal, confirm the version, then run the experiment from the repository root. This replaces the working copy of `docs/results.json`. Run in a fresh clone to keep your previous results intact.

```sh
curl -fsS http://127.0.0.1:19237/
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r experiments/001-reranking/requirements.txt
python experiments/001-reranking/benchmark.py
python -m unittest discover -s tests -v
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open [the local playground](http://127.0.0.1:8000). The first benchmark run fetches the tokenizer and ONNX weights from a pinned Hugging Face revision and verifies SHA-256 hashes. Set `MODEL_CACHE` to reuse a directory containing `tokenizer.json` and `model.onnx`. A different loopback port can be set via `ES_PORT`. The script creates a random index named `mb001-<uuid>` and deletes only that index in its cleanup step.

## How the measurement works

1. Index 80 passages in one shard with no replicas. Use BM25 over the shared category, title and passage. Break BM25 ties by the keyword ID. Each article contains the same category in the indexed text so all queries have at least 50 matches. This is a deliberate simplification.
2. Use topics 01–05 for warm-up. For each test question 06–20, fetch 50 hits on every request and assert that their IDs and order never change. The model never sees the IDs or the common category.
3. Keep the BM25 ordering or pass the first 10, 30 or 50 query/passage pairs through MiniLM in one padded CPU batch with four ONNX intra-op threads. Sort by descending raw logit. Equal scores preserve BM25 order. Require identical top tens across rounds.
4. Compute nDCG@10 locally. For each rank from 1 through 10, add `(2^grade - 1) / log2(rank + 1)`. Divide by the ideal list's sum using grades 2, 2, 1. Every other article scores zero. Average the 15 per-query values. Missing answers still count in the ideal denominator.
5. Shuffle all 60 question/condition pairs within each of five rounds with seed 317. Measure client time with a monotonic clock and one outstanding request. Timing starts before building the search request and ends after sorting. Exclude model loading, indexing, warm-up, validation and metric calculations. Report the 72nd ordered time of 75 as p95 for each condition.

The measured pipeline uses Elasticsearch for retrieval and ONNX Runtime in the client for reranking. All four configurations request 50 hits with source, including BM25 only. Elasticsearch's native text similarity retriever and rank evaluation API are related ways to implement these concepts, but neither endpoint was timed here.

## Read the JSON

| Field | Meaning |
| --- | --- |
| `meta` | UTC date, runtime, device and model revision |
| `passages` | Original synthetic text and stable IDs |
| `queries[].labels` | Nonzero authored grades for this question |
| `queries[].pool` | Frozen ordered list of 50 BM25 document IDs |
| `runs[window].logits` | First trial's uncalibrated model scores in original pool order, empty for BM25 |
| `runs[window].top` | Ten document IDs in final order |
| `runs[window].ms` | Five client elapsed times in milliseconds |
| `runs[window].searchMs` | Corresponding retrieval portion of each elapsed time |
| `runs[window].ndcg` | Per-question nDCG@10 |

## What this run cannot tell you

The benchmark covers one model, one machine, one field, a tiny corpus, short English passages and no concurrent load. The author-defined labels have no independent relevance review. The most convincing comparisons are paired examples, including regressions. The timing tail is sensitive to other workloads, and five repeats do not increase the number of independent questions. Do not extrapolate throughput, hosted inference costs or optimal production settings from this run.

To extend it, freeze a representative question set before tuning. Have reviewers grade a shuffled pool blind to the producing system. Record the fraction of relevant answers missed by first-stage retrieval. Include concurrent requests and repeat the test on the actual deployment. If publishing a new run, update the findings, links and screenshot alongside the snapshot.

## References

- [Elastic · BM25 similarity](https://www.elastic.co/docs/reference/elasticsearch/index-settings/similarity)
- [Elastic · Text similarity re-ranker and rank window](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/retrievers/text-similarity-reranker-retriever)
- [Elastic · Ranking evaluation API for Elasticsearch v9](https://www.elastic.co/docs/api/elasticsearch/v9/operation/operation-rank-eval)
- [Elastic · Install Elasticsearch with Docker](https://www.elastic.co/docs/deploy-manage/deploy/self-managed/install-elasticsearch-docker-basic)
- [MiniLM L6 model and ONNX files at the pinned revision](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2/tree/233902d25c440f23af6f7d6e94d2946bac0bee0a)

