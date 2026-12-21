**English** · [한국어](README.ko.md)

# Engineering Mythbusters

[Open the lab](https://munsik.github.io/engineering-mythbusters/?lang=en) · [Myth check](https://munsik.github.io/engineering-mythbusters/myths/?lang=en) · [Security decisions](https://munsik.github.io/engineering-mythbusters/security/?lang=en) · [Search design](https://munsik.github.io/engineering-notes/en/search/06-retrieval-layer/) · [All experiments](https://munsik.github.io/engineering-notes/en/experiments/) · [Roadmap](ROADMAP.md)

**Can I bring a guitar on board?** A keyword search puts a page about guitar events first. The cabin rules sit in tenth place. Open the airline example and see which document reaches the passenger after reranking. Then try a question where a larger window makes the result worse.

## Where to start

- Short on time? Open the **[myth check](https://munsik.github.io/engineering-mythbusters/myths/?lang=en)**. Pick one of 29 claims people repeat about Elasticsearch search and operations, call it true, false or “it depends”, then compare your call with the recorded runs. Start by picking your own environment (what you run, data language, license, response-time budget, ingest rate): claims that fit move to the front and each one says whether it was measured under your conditions. Where a claim was measured at several values, enter yours to see the closest measured result, never an estimate between them. Each claim also lists the requests to run on your own cluster; paste the responses and the page compares them with the published run in the browser, without storing or sending them. Each verdict has a chart you can switch, tags that separate measured results from Elastic documentation and estimates, and a link to the experiment that produced the numbers. Fifteen claims use this repository's runs, copied by [`scripts/myth_facts.py`](scripts/myth_facts.py). Fourteen use raw results published with [Engineering Notes](https://munsik.github.io/engineering-notes/), read by [`scripts/notes_facts.py`](scripts/notes_facts.py) from a pinned commit and checked file by file. On 2026-12-21 the same files were byte-identical on the head of engineering-notes #100 (dd9c851), the review that re-measures the Notes articles, and the board's verdicts and recommendations follow that review. Topics whose results #100 is still changing, such as access control, ML job counts, Query DSL and RAG evaluation, are left out for now. Where a measured result differs from Elastic's documentation, the claim quotes the documentation next to it, states the test conditions and does not present the measurement as a correction.
- Want to test a security call instead? Open **[security decisions](https://munsik.github.io/engineering-mythbusters/security/?lang=en)**. These are the 34 decision exercises from Engineering Notes: simulated cases in detection, identity, data loss, AI agents, architecture and control assessment. Read the policy, call a case, then see how each rule judged the same record and how many decisions each rule gets wrong against the policy. Thirteen exercises also have a follow-up test with new records and two rules; it is shown as its own set and never added to the basic cases. Three interactive labs from Notes sit at the start of their areas: where to recheck an export approval, which transfer alert to investigate first, and which incidents a stricter rule misses. Their modules are copied byte for byte into `docs/security/notes/`, and CI runs the Notes checks behind them (two identical sender and receiver runs, and 32 rule combinations against the Python results). They are not product measurements. The Notes author wrote the cases, the policy, the rules and the reference decision, so agreement shows internal consistency only. [`scripts/security_facts.py`](scripts/security_facts.py) reads the plans, both recorded runs (and both follow-up runs in labs/security/rechecks), the rule notes and the article tables from the same pinned commit, checks that both runs and both languages agree and records a SHA-256 for every file. The exercise data is identical on the latest head of engineering-notes #100 (3784253). The key takeaway is linked, not copied, because #100 is still revising that wording.
- Follow **Search quality** to compare candidate lists, **Elasticsearch in practice** for license and index choices, or **Korean support & RAG** to follow a ticket from search to routing. Open **Environment** to see where each measurement ran.
- Guided lab and Playground replay recorded results. Check each quiz, follow Next to mark a step complete and use Resume or Clear progress for the current path. Allow roughly ten minutes per path. Present hides the sidebar until you press Esc.
- Only 001 and 002 accept new English queries in the browser. Live BM25 and quantized ONNX models run locally without an account. The first rerank in 001 downloads about 33 MB of model and runtime files plus the corpus. Choose Off for keyword search alone. New questions have no relevance labels.
- Language switching keeps settings. Rerun live search after switching. Progress omits query text, but shared links and JSON exports may include it. Korean reading aids cover the airline dataset and all 300 SciFact claims. Some claims are false. Papers, model inputs and labels remain in English.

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

## Run and verify locally

Serve the bundled files over HTTP so the browser can read the datasets. Open <http://127.0.0.1:8000/?lang=en>. No public cluster or API key is needed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Run from another terminal. Python checks ranks and asset checksums. Node checks 36 scenarios, fusion and the numbers and charts behind the 29 myths. Browser checks require Chrome and Playwright and cover both languages, all 14 steps, quizzes, shared links and live search.

```sh
python3 -m unittest discover -s tests -v
python3 scripts/myth_facts.py --check
python3 scripts/notes_facts.py --check   # add --notes PATH to compare with an engineering-notes checkout
python3 scripts/security_facts.py --check   # same, for the security exercises
node tests/myths.mjs
node tests/budget.mjs
node tests/fusion.mjs
for suite in views learn guide languages playground myths security; do
  node "tests/$suite.cjs" http://127.0.0.1:8000/ || break
done
node tests/native.cjs
node tests/retrieval.cjs http://127.0.0.1:8000/retrieval/
python3 scripts/offline.py
node tests/browser.cjs
```

The last two commands build and test the portable airline replay in `dist/`. The [original offline file](https://github.com/Munsik/engineering-mythbusters/releases/download/v0.1.0/Architecture-Playground-001.html) includes the recorded results and JSON export. Shared views link to the public site.

Independent work by [Munsik Kim](https://github.com/Munsik) · [Data, model and font licenses](NOTICE.md) · [Hybrid Search Lab](https://github.com/Munsik/es-hybrid-search-lab)
