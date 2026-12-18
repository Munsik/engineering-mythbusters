# Engineering Mythbusters

[English](https://munsik.github.io/engineering-mythbusters/?lang=en) · [한국어](https://munsik.github.io/engineering-mythbusters/?lang=ko) · [Roadmap / 다음 실험](ROADMAP.md)

| Demo | English | 한국어 |
| --- | --- | --- |
| Airline workshop | [Guitar example](https://munsik.github.io/engineering-mythbusters/pilot.html?lang=en&q=12&window=30) | [기타 기내 반입](https://munsik.github.io/engineering-mythbusters/pilot.html?lang=ko&q=12&window=30) |
| 001 · Reranking | [Benchmark](https://munsik.github.io/engineering-mythbusters/?lang=en) · [Live](https://munsik.github.io/engineering-mythbusters/?mode=live&lang=en) | [후보 수 비교](https://munsik.github.io/engineering-mythbusters/?lang=ko) · [실시간 검색](https://munsik.github.io/engineering-mythbusters/?mode=live&lang=ko) |
| 002 · Retrieval | [Time budget](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&ms=10&k=5#scenario) · [Live](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live&lang=en) | [시간 내 근거 검색](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=ko&ms=10&k=5#scenario) · [실시간 검색](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live&lang=ko) |

The language switch preserves benchmark settings. Both live interfaces accept English queries. Switching languages carries the input in the URL fragment and requires running the search again. The airline pilot includes Korean translations of all 15 questions and 80 articles. SciFact includes Korean reading aids for the 36 original misses and three featured examples. Scientific papers, labels, model inputs and recorded ranks retain the English benchmark.

한국어 화면에서 항공사 데모의 질문과 안내 문서 전체를 읽을 수 있습니다. SciFact는 BM25가 놓친 질문 36개와 주요 사례 3개에 한국어 번역을 덧붙였습니다. 논문과 검색 입력은 영어 원문을 사용합니다. 실시간 검색 도중 언어를 변경하면 검색어가 주소의 # 뒤에 유지되며 검색은 다시 실행해야 합니다.

## Experiment 002 · What did BM25 miss?

[Explore the 36 misses](https://munsik.github.io/engineering-mythbusters/retrieval/) · [Live Playground](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live) · [Results and reproduction](experiments/002-retrieval/) · [Recovery CSV](docs/retrieval/recovery.csv) · [1,200 measured runs](docs/retrieval/run.json) · [Per-query metrics](docs/retrieval/summary.json)

**Dense recovered 23 of 36 misses. Hybrid recovered 21 and kept 263 of the original 264 hits.** On the same 300 SciFact queries, hybrid had the highest mean nDCG@10 (0.6894). Reranking the first 30 hybrid results put evidence in the top ten for three more of the original misses, while the full-set hit count at ten fell from 253 to 246.

[![Compare recovery at 10 and 50, retrieval quality and latency](docs/assets/recovery.png)](https://munsik.github.io/engineering-mythbusters/retrieval/)

Try [query 800](https://munsik.github.io/engineering-mythbusters/retrieval/?id=800#explorer). Open **View evidence** to see the paper move from a BM25 miss to dense rank 2, hybrid rank 20 and reranked rank 1. Then try [query 834](https://munsik.github.io/engineering-mythbusters/retrieval/?id=834#explorer), the one previous hit that hybrid lost. Choose **Run live** or type an English question to compare four rankings in your browser. Only exact benchmark questions have relevance judgments.

## Experiment 001 · Reranking

**Does reranking more documents help?** Inspect the public benchmark, then type your own question and see how the rankings change.

[Benchmark](https://munsik.github.io/engineering-mythbusters/) · [Live Playground](https://munsik.github.io/engineering-mythbusters/?mode=live) · [Protocol and reproduction](experiments/001-reranking/scifact/) · [Airline pilot](https://munsik.github.io/engineering-mythbusters/pilot.html)

[![SciFact comparison with query-level results and 95% paired intervals](docs/assets/scifact.png)](https://munsik.github.io/engineering-mythbusters/)

## Experiment 001B · BEIR SciFact

We ran 300 test queries against 5,183 abstracts, using all 339 published positive query–document pairs. Each of the 1,200 requests used Elasticsearch 9.6.0 for BM25 retrieval. A local FP32 MiniLM L6 model rescored the selected prefix.

| Rerank window | nDCG@10 | MRR@10 | Recall@10 | Client p95 |
| --- | ---: | ---: | ---: | ---: |
| BM25 only | 0.6606 | 0.6283 | 0.7843 | 4.2 ms |
| 10 | 0.6669 | 0.6390 | 0.7843 | 300.5 ms |
| 30 | 0.6748 | 0.6480 | 0.7859 | 780.5 ms |
| 50 | 0.6670 | 0.6413 | 0.7736 | 1,428.7 ms |

**Moving from 30 to 50** helped 3 queries, tied 279 and hurt 18 on nDCG@10. The paired mean change was −0.00775 with a 95% bootstrap interval of [−0.01621, +0.00025]. It includes zero. The observed p95 increased by 648.3 ms on this machine. The best observed mean was at 30, but this small difference does not establish a general winner.

- [Query 715](https://munsik.github.io/engineering-mythbusters/?mode=benchmark&id=715&base=30&window=50) shows a paper rising from BM25 rank 46 to second place.
- [Query 742](https://munsik.github.io/engineering-mythbusters/?mode=benchmark&id=742&base=30&window=50) shows a labeled paper slipping from first to fourth.
- For 36 queries no labeled paper entered the first 50. Widening the reranking window inside that pool could never recover these misses.

All scores were checked against TREC evaluation bindings. [Download the run](https://munsik.github.io/engineering-mythbusters/scifact/run.json) or [review per-query metrics and intervals](https://munsik.github.io/engineering-mythbusters/scifact/summary.json). These are measurements on a single machine, domain and model. Claims in SciFact may be contradicted by the retrieved papers.

### Live Playground for Experiment 001

1. Enter an English question or choose an example. BM25 runs locally in a Web Worker.
2. Compare the original list with the first 10, 30 or 50 documents rescored by quantized MiniLM. With a larger window you can compare a smaller prefix of the same scores. Open a paper to inspect its abstract and ranks.
3. Share a link to prefill the query and settings, or export the results as JSON. Query text stays in the browser unless you share the link or file.

No account or API key is required. The first search downloads the corpus and, when reranking is on, about 33 MB of model and runtime assets. Choosing **Off** uses keyword retrieval only. Browser tokenization, quantization and timing differ from the recorded run. Arbitrary queries do not have ground-truth relevance labels.

## Experiment 001A · Original airline pilot

The fictional workshop dataset remains available for demonstrations. The results below are specific to the shorter airline articles. Keep them separate from the public benchmark above.

### Three questions to try

1. [Can I take a guitar on the flight with me?](https://munsik.github.io/engineering-mythbusters/?q=12&base=0&window=30&budget=150&rows=5) The keyword match *Guitar events* ranks first. Open it. Now open *Instruments in the cabin*, which moved from tenth to first. Which would you send to a passenger?
2. [How do I prove my flight was delayed?](https://munsik.github.io/engineering-mythbusters/?q=20&base=30&window=50&budget=150&rows=5) One answer started at rank 33. A window of 30 cannot promote it. A window of 50 puts it second.
3. [Can I use points to upgrade?](https://munsik.github.io/engineering-mythbusters/?q=16&base=30&window=50&budget=150&rows=10) Compare the last row. Three newly promoted distractions push *Reward upgrades* out of the top ten. Quality falls from 0.439 to 0.278.

Change the latency budget to **100 ms**, then **150 ms**, then **250 ms**. The recommendation selects the highest mean score among the measured configurations whose p95 fits. Use **Share view** to pass the exact question, baseline, window, budget and row count to someone else.

### Airline measurements

Each request fetched 50 BM25 candidates from Elasticsearch 9.6.0. A local MiniLM cross-encoder rescored a prefix of the same ordered pool. The browser replays recorded runs and can be used without credentials, model downloads or a server-side application.

| Window | Mean nDCG@10 ↑ | Median | p95 ↓ | Requests above 150 ms | Improved / tied / worse vs BM25 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 only | 0.449 | 2.4 ms | 3.5 ms | 0 / 75 | — |
| 10 | 0.539 | 30.4 ms | 48.2 ms | 0 / 75 | 8 / 6 / 1 |
| 30 | 0.632 | 81.7 ms | 139.6 ms | 2 / 75 | 12 / 2 / 1 |
| 50 | 0.666 | 136.8 ms | 238.7 ms | 7 / 75 | 13 / 1 / 1 |

**For a 150 ms p95 budget, 30 won this run.** Two of those requests still exceeded 150 ms. The next 20 candidates added 0.034 mean nDCG@10 and 99.1 ms at p95. A strict per-request deadline would require a different decision.

This is a teaching pilot on one Apple M4 Pro, 80 fictional airline help articles and 15 held-out English questions. The labels were defined alongside deliberately confusing passages. Five timing rounds produced 300 observations across four conditions. They do not turn 15 questions into 300 independent relevance tests. See the [frozen protocol](experiments/001-reranking/PROTOCOL.md) and [limitations](experiments/001-reranking/#what-this-run-cannot-tell-you) before applying the result elsewhere.

### Run the airline pilot offline

[Download Architecture-Playground-001.html](https://github.com/Munsik/engineering-mythbusters/releases/download/v0.1.0/Architecture-Playground-001.html) from the first release and open it in a modern browser. This self-contained copy works offline, including the ranking explorer, methodology and raw JSON download. Share view copies a link to the public version. No benchmark runs on the participant's device.

Build the current bilingual portable file from source with `python3 scripts/offline.py`. It writes to `dist/`. For an optional browser check with Playwright and Chrome installed, run `node tests/browser.cjs` after building. The test accepts a deployed playground URL as its first argument.

## Run the experiments locally

From the repository root, with Python 3 installed, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Visit [reranking](http://127.0.0.1:8000/) or [retrieval](http://127.0.0.1:8000/retrieval/). Opening the HTML directly from disk can block the data request. All fonts, logic and data are bundled. Once cloned, the demo works without internet access.

## Verification

Check the 36 search scenarios with `node tests/budget.mjs`. With the local server running, use `node tests/languages.cjs http://127.0.0.1:8000/` for the language switch, overrun inspection, CSV and both Korean live interfaces. Run the standard-library tests with `python3 -m unittest discover -s tests -v`. They validate the published rankings and the local inference asset checksums. With Playwright and Chrome installed, run `node tests/playground.cjs http://127.0.0.1:8000/` and `node tests/retrieval.cjs http://127.0.0.1:8000/retrieval/` for the live and benchmark flows. Run `python3 scripts/offline.py` and `node tests/browser.cjs` for the original offline pilot.

An independent project by [Munsik Kim](https://github.com/Munsik). See [data attribution, model, runtime and font licenses](NOTICE.md). Related projects include [Engineering Notes](https://munsik.github.io/engineering-notes/) and [Hybrid Search Lab](https://github.com/Munsik/es-hybrid-search-lab).
