**English** · [한국어](README.ko.md)

# Engineering Mythbusters

[Open the lab](https://munsik.github.io/engineering-mythbusters/?lang=en) · [Myth check](https://munsik.github.io/engineering-mythbusters/myths/?lang=en) · [Security decisions](https://munsik.github.io/engineering-mythbusters/security/?lang=en) · [Search design](https://munsik.github.io/engineering-notes/en/search/06-retrieval-layer/) · [All experiments](https://munsik.github.io/engineering-notes/en/experiments/) · [Roadmap](ROADMAP.md)

**Can I bring a guitar on board?** A keyword search puts a page about guitar events first. The cabin rules sit in tenth place. Open the airline example and see which document reaches the passenger after reranking. Then try a question where a larger window makes the result worse.

## Where to start

**[Myth check](https://munsik.github.io/engineering-mythbusters/myths/?lang=en)** is the shortest way in. Pick one of 29 common claims about Elasticsearch search and operations, call it true, false or “it depends”, then compare your call with the recorded runs.

- Choose your environment (what you run, data language, license, response-time budget, ingest rate) and the claims that fit move to the front. Each one says whether it was measured under your conditions.
- Where a claim was measured at several values, enter yours to see the closest measured result.
- Each claim lists requests you can run on your own cluster. Paste the responses and the page compares them with the published run in the browser. Nothing is stored or sent.
- Labels separate measured results from Elastic documentation and estimates. Where a measurement differs from the documentation, the claim quotes the documentation and states the test conditions.

**[Security decisions](https://munsik.github.io/engineering-mythbusters/security/?lang=en)** has 34 exercises in detection, identity, data loss, AI agents, architecture and control assessment. Read the policy, decide a case, then see how each rule judged the same record and how often it disagrees with the policy. Thirteen exercises have a follow-up test with new records, scored separately. Three interactive labs cover export approvals, transfer alerts and the incidents a stricter rule misses. The cases are simulated and do not measure a product.

**[The lab](https://munsik.github.io/engineering-mythbusters/?lang=en)** replays recorded search results in three paths of about ten minutes each.

- **Search quality** compares candidate lists. **Elasticsearch in practice** covers license and index choices. **Korean support & RAG** follows a ticket from search to routing. **Environment** shows where each measurement ran.
- Switch between **Guided lab** and **Playground** at any time. **Resume** and **Clear progress** apply to the current path. **Present** hides the sidebar until you press Esc.
- Experiments 001 and 002 also accept your own English queries. BM25 and quantized ONNX models run in the browser, with no account. The first rerank in 001 downloads about 33 MB plus the corpus. Choose **Off** for keyword search alone. New queries have no relevance labels.
- Switching language keeps your settings, but live search has to be run again. Saved progress leaves out query text. Shared links and JSON exports may include it.
- Korean translations cover the airline dataset and all 300 SciFact claims, some of which are false. Papers, model inputs and labels stay in English.

| Experiment | Open |
|---|---|
| Myth check | [29 claims, called then checked](https://munsik.github.io/engineering-mythbusters/myths/?lang=en) |
| Security decisions | [34 exercises with simulated cases and 3 interactive labs](https://munsik.github.io/engineering-mythbusters/security/?lang=en) |
| Airline workshop | [Guitar example](https://munsik.github.io/engineering-mythbusters/pilot.html?lang=en&q=12&window=10) |
| 001 · Reranking | [Benchmark](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=en) · [Live](https://munsik.github.io/engineering-mythbusters/reranking.html?mode=live&lang=en) |
| 002 · Retrieval | [Time budget](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&ms=10&k=5#scenario) · [Live](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live&lang=en) |
| Elasticsearch lab | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lang=en) |
| 003 · Korean search | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=003&lang=en) |
| 004 · RRF settings | [Explore](https://munsik.github.io/engineering-mythbusters/retrieval/?top=5&rrf=5&lang=en#fusion) |
| 005 · Vector quantization | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=005&lang=en) |
| 006 · Filter timing | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=006&lang=en) |
| 007 · Embedding models | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=007&lang=en) |
| 008 · RAG routing accuracy | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=008&lang=en) |
| 009 · Retry on abstention | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=009&lang=en) |
| 010 · Selective reranking | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=010&lang=en) |
| 011 · Hybrid on Basic | [Basic vs Trial](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=en) |

## 001 · How many documents should be reranked?

The [SciFact run](experiments/001-reranking/scifact/) used 300 queries, 5,183 abstracts and 339 positive pairs. Elasticsearch 9.6.0 retrieved BM25 candidates for 1,200 requests. A local FP32 MiniLM L6 model rescored the first 10, 30 or 50. The browser uses different tokenization and precision.

| Rerank window | nDCG@10 | MRR@10 | Recall@10 | Client p95 |
| --- | ---: | ---: | ---: | ---: |
| BM25 only | 0.6606 | 0.6283 | 0.7843 | 4.2 ms |
| 10 | 0.6669 | 0.6390 | 0.7843 | 300.5 ms |
| 30 | 0.6748 | 0.6480 | 0.7859 | 780.5 ms |
| 50 | 0.6670 | 0.6413 | 0.7736 | 1,428.7 ms |

Going from 30 to 50 helped 3 queries, tied 279 and hurt 18. Mean nDCG@10 changed by −0.00775 (paired bootstrap 95% interval −0.01621 to +0.00025). The interval includes zero. The observed p95 rose by 648.3 ms. Compare [715](https://munsik.github.io/engineering-mythbusters/?lang=en&mode=benchmark&id=715&base=30&window=50) (46th to second) with [742](https://munsik.github.io/engineering-mythbusters/?lang=en&mode=benchmark&id=742&base=30&window=50) (first to fourth). The best mean here does not establish a universal window.

[Rank comparison](docs/assets/scifact.png) · [Raw run](docs/scifact/run.json) · [TREC-checked scores and intervals](docs/scifact/summary.json)

### Airline pilot

Try [the guitar](https://munsik.github.io/engineering-mythbusters/?lang=en&q=12&base=0&window=30&budget=150&rows=5), [a delay certificate](https://munsik.github.io/engineering-mythbusters/?lang=en&q=20&base=30&window=50&budget=150&rows=5) (33rd to second) and [an upgrade with points](https://munsik.github.io/engineering-mythbusters/?lang=en&q=16&base=30&window=50&budget=150&rows=10) (0.439 to 0.278). Change the p95 budget from 100 to 150 to 250 ms. The lab selects the highest measured mean within budget.

| Window | Mean nDCG@10 ↑ | Median | p95 ↓ | Requests above 150 ms | Improved / tied / worse vs BM25 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 only | 0.449 | 2.4 ms | 3.5 ms | 0 / 75 | — |
| 10 | 0.539 | 30.4 ms | 48.2 ms | 0 / 75 | 8 / 6 / 1 |
| 30 | 0.632 | 81.7 ms | 139.6 ms | 2 / 75 | 12 / 2 / 1 |
| 50 | 0.666 | 136.8 ms | 238.7 ms | 7 / 75 | 13 / 1 / 1 |

At 150 ms, 30 won but two requests exceeded the budget. Another 20 candidates added 0.034 mean nDCG@10 and 99.1 ms at p95. Five passes over 15 English questions and 80 fictional articles on one M4 Pro yielded 300 timings across four conditions, only 15 independent questions. See the [protocol](experiments/001-reranking/PROTOCOL.md) and [limits](experiments/001-reranking/).

## 002 · When the right paper is missing

For [question 800](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=en&window=30&id=800), BM25 missed the paper even at 50. In [retrieval](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&id=800#explorer), dense ranked it second, hybrid 20th and reranking first. [834](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&id=834#explorer) was the one BM25 hit lost by hybrid.

- At 50, dense recovered 23 of 36 misses. Hybrid recovered 21, retained 263 of 264 hits and reached 0.6894 nDCG@10. Reranking 30 recovered three more misses at ten while overall hits at ten fell from 253 to 246.
- At five, hybrid found evidence for 232 of 300 queries but none of those 36. Dense found 11 of the 36. Try changing the RRF constant in 004. These settings were explored on the test split. Tune on separate data.

[Method](experiments/002-retrieval/) · [Rank changes](docs/assets/recovery.png) · [Recovery CSV](docs/retrieval/recovery.csv) · [1,200 runs](docs/retrieval/run.json) · [Scores](docs/retrieval/summary.json)

## 003–011 · Elasticsearch and Korean support

The [native lab](experiments/native/) on a local Trial node measured Linear at 0.7146 and RRF at 0.6887 nDCG@10. Both found evidence in the first five for 233 questions. Timing excludes query encoding. Browser BM25 matched the exact Elasticsearch top ten order for 81 of 300 queries. For Korean routing, score the 30 answerable and six unanswerable synthetic tickets separately.

[Raw ranks](docs/native/scifact.json) · [Paired intervals](docs/native/analysis.json) · [Five extra passes](docs/retrieval/recheck.csv)

In [011](experiments/011-hybrid/), Elasticsearch 9.6.0 Basic accepted `query + knn` and `_msearch` with client-side fusion in Python. Built-in RRF and Linear returned license errors there and ran on Trial. Both Linear implementations scored 0.7146. On the same Trial node native Linear reduced HTTP body bytes by 46%. Latency varied. Try [507](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=en&q=507#detail) to inspect tie breaking.

[60 measurement blocks](docs/hybrid/metrics.csv) · [Paired comparisons](docs/hybrid/summary.json) · [Elastic hybrid search guide](https://www.elastic.co/docs/solutions/search/hybrid-search)

## Where the myth check and security numbers come from

Fifteen of the 29 claims use runs in this repository, copied by [`scripts/myth_facts.py`](scripts/myth_facts.py). The other fourteen use raw results published with [Engineering Notes](https://munsik.github.io/engineering-notes/en/), read by [`scripts/notes_facts.py`](scripts/notes_facts.py). [`scripts/security_facts.py`](scripts/security_facts.py) reads the plans, recorded runs and case tables behind the 34 security exercises. Both Notes scripts read one pinned commit and record a SHA-256 for every file, and CI compares them again on each change.

The board uses the [December 28 Notes revision](https://github.com/Munsik/engineering-notes/tree/fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc). The 34 decision exercises use the published case names and preserve the recorded answers. Three more interactive labs use the same modules as Notes.

- **Synonym changes**. The hosted 9.5.5 test and [two local 9.6.0 runs](https://github.com/Munsik/engineering-notes/tree/fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc/labs/editorial-103/synonym-cache) used different data. In both local runs, bypassing the request cache returned one match while the warmed query still returned zero. See [reloading search analyzers](https://www.elastic.co/docs/api/elasticsearch/operation/operation-indices-reload-search-analyzers) and [shard request caching](https://www.elastic.co/docs/deploy-manage/distributed-architecture/shard-request-cache).
- **UDP receive buffers**. A larger buffer prevented loss in paired [4-byte](https://github.com/Munsik/engineering-notes/tree/fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc/labs/editorial-103/udp) and [512-byte](https://github.com/Munsik/engineering-notes/tree/fb43a25ec74713e1c8d5ec22bca9ce63e7c725cc/labs/editorial-103/udp-and-cutover) bursts while reads were paused. The direction reversed between runs in the full ingestion path. Check for missing IDs under your own load before changing the [Filebeat UDP input](https://www.elastic.co/docs/reference/beats/filebeat/filebeat-input-udp).

The author of Notes wrote the security cases, the policy, the rules and the reference decisions, so agreement there shows internal consistency only.

## Run and verify locally

Serve the bundled files over HTTP so the browser can read the datasets. Open <http://127.0.0.1:8000/?lang=en>. No public cluster or API key is needed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Run the checks from another terminal. Python checks ranks and asset checksums. Node checks 36 scenarios, fusion and the numbers and charts behind the 29 claims.

```sh
python3 -m unittest discover -s tests -v
python3 scripts/myth_facts.py --check
python3 scripts/notes_facts.py --check   # add --notes PATH to compare with an engineering-notes checkout
python3 scripts/security_facts.py --check   # same, for the security exercises
node tests/myths.mjs
node tests/budget.mjs
node tests/fusion.mjs
```

The browser suites need Chrome and Playwright. They cover both languages, all 14 steps, quizzes, shared links and live search.

```sh
npm install --no-save --no-package-lock playwright@1.66.1
for suite in views learn guide languages playground myths security native hybrid; do
  node "tests/$suite.cjs" http://127.0.0.1:8000/ || break
done
node tests/retrieval.cjs http://127.0.0.1:8000/retrieval/
python3 scripts/offline.py
node tests/browser.cjs
```

The last two commands build and test the portable airline replay in `dist/`. The [original offline file](https://github.com/Munsik/engineering-mythbusters/releases/download/v0.1.0/Architecture-Playground-001.html) includes the recorded results and JSON export. Shared views link to the public site.

Independent work by [Munsik Kim](https://github.com/Munsik) · [Data, model and font licenses](NOTICE.md) · [Hybrid Search Lab](https://github.com/Munsik/es-hybrid-search-lab)
