# Engineering Mythbusters

[Engineering Notes · Search design](https://munsik.github.io/engineering-notes/en/search/06-retrieval-layer/) · [검색 설계](https://munsik.github.io/engineering-notes/search/06-retrieval-layer/) · [All experiments](https://munsik.github.io/engineering-notes/en/experiments/) · [전체 실험](https://munsik.github.io/engineering-notes/experiments/)

[English](https://munsik.github.io/engineering-mythbusters/?lang=en) · [한국어](https://munsik.github.io/engineering-mythbusters/?lang=ko) · [Roadmap / 다음 실험](ROADMAP.md)

**First visit?** [Try the guitar question](https://munsik.github.io/engineering-mythbusters/?lang=en) and follow **Search quality**. To inspect the stack, open **Environment** in any lab. Choose **Elasticsearch in practice** to compare Basic and Trial, or **Korean support & RAG** to follow one ticket from lookup to routing.

**처음이라면** [첫 화면](https://munsik.github.io/engineering-mythbusters/?lang=ko)에서 기타 반입 안내가 10위에서 1위로 올라오는 과정을 확인하세요. **검색 품질 개선**에서는 같은 방법이 다른 질문에서도 통하는지 살펴봅니다. **Elasticsearch 구성**에서는 라이선스와 벡터 설정을, **한국어 상담과 RAG**에서는 안내문 검색부터 문의 분류까지 실습합니다. 각 단계의 **실험 환경**에서 데이터와 실행 위치, 재현 방법을 확인할 수 있습니다.

**Guided lab** shows one example at a time. Switch to **Playground** to inspect the same example in detail. Both views use recorded results. For a new English query, choose **Try your own query** in 001 or 002. Live search runs in your browser. **Present** hides the sidebar and enlarges the text. Press Esc to exit.

**따라 해보기**에서는 예제 하나를 골라 결과를 살펴봅니다. **직접 실험하기**로 전환하면 같은 예제의 세부 설정과 지표를 볼 수 있습니다. 두 화면 모두 저장된 실측 결과를 사용합니다. 영어 검색어를 직접 입력하려면 001이나 002에서 **내 검색어로 검색**을 선택하세요. 검색은 브라우저에서 실행됩니다. **발표 모드**는 옆 메뉴를 숨기고 본문 글자를 키웁니다. Esc를 누르면 종료됩니다.

**Resume** opens the last recorded example you viewed in this browser. Following the next link at the bottom marks that step complete. **Clear progress** resets one path. The 10-minute estimates are approximate. Progress excludes live search text, but shared live URLs can contain it.

**이어서 하기**를 누르면 이 브라우저에서 마지막으로 본 실측 예제로 돌아갑니다. 화면 아래에서 다음 단계로 이동하면 현재 단계를 완료한 것으로 기록합니다. **진도 초기화**는 해당 과정에만 적용됩니다. 과정별 10분은 예상 시간입니다. 직접 입력한 검색어는 진도에 저장하지 않지만 공유 링크에 포함될 수 있습니다.

**Follow one question.** Start with [SciFact #800](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=en&id=800&window=30). Reranking cannot move a paper that never reached the model. Choose **Next** to see which search finds it, then change how the lists are combined. At the bottom of each step, open **Check your understanding** for a short question and explanation.

**한 질문을 끝까지 따라가 보세요.** [SciFact 800번](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=ko&id=800&window=30)은 후보를 50개까지 늘려도 계속 0점입니다. **다음**을 눌러 어떤 검색이 빠진 논문을 찾아오는지 확인하고, 두 목록을 합칠 때 순위가 어떻게 바뀌는지 살펴보세요. 각 단계 아래에서 **이해한 내용 확인하기**를 펼치면 짧은 문제와 해설을 볼 수 있습니다.

<details>
<summary>All experiments by ID · 실험 번호로 찾기</summary>

| Demo | English | 한국어 |
| --- | --- | --- |
| Airline workshop | [Guitar example](https://munsik.github.io/engineering-mythbusters/pilot.html?lang=en&q=12&window=10) | [기타 기내 반입](https://munsik.github.io/engineering-mythbusters/pilot.html?lang=ko&q=12&window=10) |
| 001 · Reranking | [Benchmark](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=en) · [Live](https://munsik.github.io/engineering-mythbusters/reranking.html?mode=live&lang=en) | [후보 수 비교](https://munsik.github.io/engineering-mythbusters/reranking.html?lang=ko) · [실시간 검색](https://munsik.github.io/engineering-mythbusters/reranking.html?mode=live&lang=ko) |
| 002 · Retrieval | [Time budget](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=en&ms=10&k=5#scenario) · [Live](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live&lang=en) | [시간 내 근거 검색](https://munsik.github.io/engineering-mythbusters/retrieval/?lang=ko&ms=10&k=5#scenario) · [실시간 검색](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live&lang=ko) |
| Elasticsearch lab | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lang=en) | [Elasticsearch 실험실](https://munsik.github.io/engineering-mythbusters/native/?lang=ko) |
| 003 · Korean search | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=003&lang=en) | [한국어 고객 문의](https://munsik.github.io/engineering-mythbusters/native/?lab=003&lang=ko) |
| 004 · RRF settings | [Explore](https://munsik.github.io/engineering-mythbusters/retrieval/?top=5&rrf=5&lang=en#fusion) | [순위 결합 상수](https://munsik.github.io/engineering-mythbusters/retrieval/?top=5&rrf=5&lang=ko#fusion) |
| 005 · Vector quantization | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=005&lang=en) | [벡터 양자화](https://munsik.github.io/engineering-mythbusters/native/?lab=005&lang=ko) |
| 006 · Filter timing | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=006&lang=en) | [필터 적용 시점](https://munsik.github.io/engineering-mythbusters/native/?lab=006&lang=ko) |
| 007 · Embedding models | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=007&lang=en) | [임베딩 모델 비교](https://munsik.github.io/engineering-mythbusters/native/?lab=007&lang=ko) |
| 008 · RAG routing accuracy | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=008&lang=en) | [검색 결과와 답변](https://munsik.github.io/engineering-mythbusters/native/?lab=008&lang=ko) |
| 009 · Retry on abstention | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=009&lang=en) | [답변 보류 후 재검색](https://munsik.github.io/engineering-mythbusters/native/?lab=009&lang=ko) |
| 010 · Selective reranking | [Explore](https://munsik.github.io/engineering-mythbusters/native/?lab=010&lang=en) | [조건부 재정렬](https://munsik.github.io/engineering-mythbusters/native/?lab=010&lang=ko) |
| 011 · Hybrid on Basic | [Basic vs Trial](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=en) | [Basic과 Trial 비교](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko) |

</details>

The language switch preserves benchmark settings. Both live interfaces accept English queries. Switching languages carries the input in the URL fragment and requires running the search again. The airline pilot includes Korean translations of all 15 questions and 80 articles. All 300 SciFact claims include Korean reading aids. The claims can be false. Scientific papers, labels, model inputs and recorded ranks retain the English benchmark.

한국어 화면에서 항공사 데모의 질문과 안내 문서 전체를 읽을 수 있습니다. SciFact의 평가용 주장 300개 모두에 한국어 번역을 덧붙였습니다. 여기에는 사실과 다른 주장도 있습니다. 논문과 검색 입력은 영어 원문을 사용합니다. 실시간 검색 도중 언어를 변경하면 검색어가 주소의 # 뒤에 유지되며 검색은 다시 실행해야 합니다.

## 011 · Can you run hybrid search on Basic?

**Yes.** Elasticsearch 9.6.0 Basic accepted `query + knn` and `_msearch`. We combined the two lists in Python for client RRF and Linear. Both built-in retrievers returned license errors on Basic and ran on Trial. Client and native Linear scored 0.7146 nDCG@10 on SciFact. Native Linear reduced HTTP body bytes by 46% on the same Trial node. Latency varied between runs.

**Basic에서 하이브리드 검색이 가능합니다.** 키워드와 벡터 점수는 `query + knn`으로 합칠 수 있습니다. 실험 002에서는 Python으로 순위를 합쳤고, Elasticsearch 실험실에서 내장 RRF와 Linear를 실행할 때는 Trial을 사용했습니다. 실험 011에서 두 방식을 같은 색인으로 비교했습니다. [507번 질문](https://munsik.github.io/engineering-mythbusters/hybrid/?lang=ko&q=507#detail)에서 동점 처리 기준에 따라 관련 논문이 1위와 2위로 갈리는 이유를 확인해 보세요.

[Method and reproduction / 실험 방법](experiments/011-hybrid/) · [60 measurement blocks / 측정 결과](docs/hybrid/metrics.csv) · [Paired comparisons / 질문별 점수 차이 분석](docs/hybrid/summary.json)

## Start with a decision

**Which five papers would you send to a model?** In 002, Hybrid found evidence for 232 of 300 queries in its first five results. Among the 36 queries missed by BM25 at 50, it found none in the first five. Dense found 11. Open 004 and change the fusion constant to see which questions change. These settings were examined on the test split. Tune on separate data before deploying.

**Where does the search run?** The benchmark pages replay measurements. The two live playgrounds use browser BM25 and quantized ONNX models. Elasticsearch 9.6.0 handled retrieval in the original benchmarks. Python combined the lists in 002. The [native lab](experiments/native/) uses a local Trial node to run HNSW, RRF, Linear, filters, ranking evaluation and a text similarity reranker through Elasticsearch. Use the local scripts to send your own query to a disposable node. No public cluster or API credentials are needed.

**What changed with native retrieval?** On the same 300 questions, Linear reached 0.7146 nDCG@10 and RRF reached 0.6887. Both returned a labeled paper in the first five results for 233 queries. The new timings exclude query encoding. See [raw ranks](docs/native/scifact.json), [paired intervals](docs/native/analysis.json) and [the original benchmark recheck](docs/retrieval/recheck.csv). The recheck preserves individual timings from five extra passes over BM25, Dense and Hybrid. Browser BM25 matched the Elasticsearch top ten in the exact same order for 81 of 300 queries.

### 한국어로 살펴보기

모델에 논문을 다섯 편만 전달한다면 어떤 방식이 좋을까요? 실험 002에서 하이브리드 검색은 300개 중 232개 질문에서 관련 논문을 상위 5개 안에 올렸습니다. 그런데 BM25가 상위 50개에서 놓친 36개만 보면 벡터 검색은 11개를 찾았고 하이브리드는 한 개도 찾지 못했습니다. 실험 004에서 순위 상수를 바꿔 어떤 질문의 결과가 달라지는지 확인해 보세요.

기존 벤치마크는 저장된 실측 결과를 읽습니다. 직접 검색 화면에서는 브라우저가 계산합니다. [Elasticsearch 실험실](experiments/native/#한국어)은 실제 Elasticsearch 9.6.0에서 검색과 순위 결합을 수행한 기록을 보여 줍니다. 같은 300개 질문에서 Linear의 nDCG@10은 0.7146, RRF는 0.6887이었지만 상위 5개에 관련 논문이 나온 질문은 둘 다 233개였습니다. 질문을 벡터로 변환하는 시간이 빠져 있어 기존 실험 002와 응답시간을 직접 비교할 수 없습니다.

한국어 실험은 주문, 결제, 배송 등 가상의 고객 문의 36건으로 진행했습니다. 답이 있는 30건과 답이 없는 6건을 따로 채점합니다. 새로운 모델이나 설정을 적용하려면 실제 서비스에 맞는 별도 평가 자료에서 확인하세요.

## Experiment 002 · What did BM25 miss?

[Explore the 36 misses](https://munsik.github.io/engineering-mythbusters/retrieval/) · [Live Playground](https://munsik.github.io/engineering-mythbusters/retrieval/?mode=live) · [Results and reproduction](experiments/002-retrieval/) · [Recovery CSV](docs/retrieval/recovery.csv) · [1,200 measured runs](docs/retrieval/run.json) · [Per-query metrics](docs/retrieval/summary.json)

**Dense recovered 23 of 36 misses. Hybrid recovered 21 and kept 263 of the original 264 hits.** On the same 300 SciFact queries, hybrid had the highest mean nDCG@10 (0.6894). Reranking the first 30 hybrid results put evidence in the top ten for three more of the original misses, while the full-set hit count at ten fell from 253 to 246.

[![Compare recovery at 10 and 50, retrieval quality and latency](docs/assets/recovery.png)](https://munsik.github.io/engineering-mythbusters/retrieval/)

Try [query 800](https://munsik.github.io/engineering-mythbusters/retrieval/?id=800#explorer). Open **View evidence** to see the paper move from a BM25 miss to dense rank 2, hybrid rank 20 and reranked rank 1. Then try [query 834](https://munsik.github.io/engineering-mythbusters/retrieval/?id=834#explorer), the one previous hit that hybrid lost. Choose **Run live** or enter an English question. After the first three lists arrive, select **Rerank top 30** for the fourth. Only exact benchmark questions have relevance judgments.

## Experiment 001 · Reranking

**Does reranking more documents help?** Inspect the public benchmark, then type your own question and see how the rankings change.

[Benchmark](https://munsik.github.io/engineering-mythbusters/reranking.html) · [Live Playground](https://munsik.github.io/engineering-mythbusters/?mode=live) · [Protocol and reproduction](experiments/001-reranking/scifact/) · [Airline pilot](https://munsik.github.io/engineering-mythbusters/pilot.html)

[![SciFact comparison with query-level results and 95% paired intervals](docs/assets/scifact.png)](https://munsik.github.io/engineering-mythbusters/reranking.html)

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

Switch to **Playground** and change the latency budget to **100 ms**, then **150 ms**, then **250 ms**. The recommendation selects the highest mean score among the measured configurations whose p95 fits. Use **Share view** to pass the exact question, baseline, window, budget and row count to someone else.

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

Visit [the guide](http://127.0.0.1:8000/), [reranking](http://127.0.0.1:8000/reranking.html) or [retrieval](http://127.0.0.1:8000/retrieval/). Opening the HTML directly from disk can block the data request. All fonts, logic and data are bundled. Once cloned, the demo works without internet access.

## Verification

Run `node tests/views.cjs http://127.0.0.1:8000/` to check both layouts, progress, keyboard controls, presentation mode and the license table. Run `node tests/learn.cjs http://127.0.0.1:8000/` with Chrome and Playwright to walk through all 14 steps in Korean and English, check both choices in every quiz and run both live searches.

With Chrome and Playwright, run `node tests/guide.cjs http://127.0.0.1:8000/` to check the guided flow and old shared links. Run `node tests/fusion.mjs` to verify the original fusion order and translation coverage. With Chrome, Playwright and the local server, run `node tests/native.cjs` for the new experiments. Check the 36 search scenarios with `node tests/budget.mjs`. With the local server running, use `node tests/languages.cjs http://127.0.0.1:8000/` for the language switch, overrun inspection, CSV and both Korean live interfaces. Run the standard-library tests with `python3 -m unittest discover -s tests -v`. They validate the published rankings and the local inference asset checksums. With Playwright and Chrome installed, run `node tests/playground.cjs http://127.0.0.1:8000/` and `node tests/retrieval.cjs http://127.0.0.1:8000/retrieval/` for the live and benchmark flows. Run `python3 scripts/offline.py` and `node tests/browser.cjs` for the original offline pilot.

An independent project by [Munsik Kim](https://github.com/Munsik). See [data attribution, model, runtime and font licenses](NOTICE.md). Related projects include [Engineering Notes](https://munsik.github.io/engineering-notes/) and [Hybrid Search Lab](https://github.com/Munsik/es-hybrid-search-lab).
