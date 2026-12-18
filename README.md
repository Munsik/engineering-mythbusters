# Engineering Mythbusters

**Does reranking more documents help?** In this small experiment, moving from 30 to 50 candidates helped three questions, left eleven unchanged and hurt one. The average score went up. So did the wait.

[Open the Architecture Playground](https://munsik.github.io/engineering-mythbusters/) · [Reproduce the run](experiments/001-reranking/) · [Download the results](https://munsik.github.io/engineering-mythbusters/results.json)

[![Interactive view of a guitar question. An answer moves from rank 10 to rank 1 when MiniLM rescores 30 candidates.](docs/assets/preview.png)](https://munsik.github.io/engineering-mythbusters/)

## Try three questions in two minutes

1. [Can I take a guitar on the flight with me?](https://munsik.github.io/engineering-mythbusters/?q=12&base=0&window=30&budget=150&rows=5) The keyword match *Guitar events* ranks first. Open it. Now open *Instruments in the cabin*, which moved from tenth to first. Which would you send to a passenger?
2. [How do I prove my flight was delayed?](https://munsik.github.io/engineering-mythbusters/?q=20&base=30&window=50&budget=150&rows=5) One answer started at rank 33. A window of 30 cannot promote it. A window of 50 puts it second.
3. [Can I use points to upgrade?](https://munsik.github.io/engineering-mythbusters/?q=16&base=30&window=50&budget=150&rows=10) Compare the last row. Three newly promoted distractions push *Reward upgrades* out of the top ten. Quality falls from 0.439 to 0.278.

Change the latency budget to **100 ms**, then **150 ms**, then **250 ms**. The recommendation selects the highest mean score among the measured configurations whose p95 fits. Use **Share view** to pass the exact question, baseline, window, budget and row count to someone else.

## Experiment 001 · Reranking depth

Each request fetched 50 BM25 candidates from Elasticsearch 9.6.0. A local MiniLM cross-encoder rescored a prefix of the same ordered pool. The browser replays recorded runs and can be used without credentials, model downloads or a server-side application.

| Window | Mean nDCG@10 ↑ | Median | p95 ↓ | Requests above 150 ms | Improved / tied / worse vs BM25 |
| --- | ---: | ---: | ---: | ---: | ---: |
| BM25 only | 0.449 | 2.4 ms | 3.5 ms | 0 / 75 | — |
| 10 | 0.539 | 30.4 ms | 48.2 ms | 0 / 75 | 8 / 6 / 1 |
| 30 | 0.632 | 81.7 ms | 139.6 ms | 2 / 75 | 12 / 2 / 1 |
| 50 | 0.666 | 136.8 ms | 238.7 ms | 7 / 75 | 13 / 1 / 1 |

**For a 150 ms p95 budget, 30 won this run.** Two of those requests still exceeded 150 ms. The next 20 candidates added 0.034 mean nDCG@10 and 99.1 ms at p95. A strict per-request deadline would require a different decision.

This is a teaching pilot on one Apple M4 Pro, 80 fictional airline help articles and 15 held-out English questions. The labels were defined alongside deliberately confusing passages. Five timing rounds produced 300 observations across four conditions. They do not turn 15 questions into 300 independent relevance tests. See the [frozen protocol](experiments/001-reranking/PROTOCOL.md) and [limitations](experiments/001-reranking/#what-this-run-cannot-tell-you) before applying the result elsewhere.

## Use it in a workshop

[Download Architecture-Playground-001.html](https://github.com/Munsik/engineering-mythbusters/releases/download/v0.1.0/Architecture-Playground-001.html) from the first release and open it in a modern browser. This self-contained copy works offline, including the ranking explorer, methodology and raw JSON download. Share view copies a link to the public version. No benchmark runs on the participant's device.

Build the same portable file from source with `python3 scripts/offline.py`. It writes to `dist/`. For an optional browser check with Playwright and Chrome installed, run `node tests/browser.cjs` after building. The test accepts a deployed playground URL as its first argument.

## Run the playground locally

From the repository root, with Python 3 installed, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Visit [the local demo](http://127.0.0.1:8000/). Opening the HTML directly from disk can block the data request. All fonts, logic and data are bundled. Once cloned, the demo works without internet access.

## Project structure

- **Engineering Mythbusters** contains the questions, datasets, measurement code and evidence in [experiments/](experiments/).
- **Architecture Playground** makes those trade-offs interactive in [docs/](docs/). GitHub Pages publishes this folder from main.
- [Tests](tests/) verify every displayed ranking from raw logits, recompute relevance metrics and validate timing records. Run `python3 -m unittest discover -s tests -v` and `node --check docs/app.js` without Elasticsearch or ML dependencies.

For a future experiment, open an issue with a testable claim, a counterexample you expect to find, a measurement plan and a shareable dataset. Please leave private data and credentials out of examples.

An independent project by [Munsik Kim](https://github.com/Munsik). Related work includes [Engineering Notes](https://munsik.github.io/engineering-notes/) and [Elasticsearch Hybrid Search Lab](https://github.com/Munsik/es-hybrid-search-lab). Inter is bundled under the [SIL Open Font License](docs/assets/OFL.txt). The model and Elasticsearch are downloaded separately under their respective terms.
