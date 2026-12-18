# Sources and redistribution

## BEIR / SciFact

[David Wadden, Shanchuan Lin, Kyle Lo, Lucy Lu Wang, Madeleine van Zuylen, Arman Cohan and Hannaneh Hajishirzi, *Fact or Fiction: Verifying Scientific Claims*, EMNLP 2020](https://aclanthology.org/2020.emnlp-main.609/). Adapted for retrieval by [Nandan Thakur et al., BEIR, 2021](https://github.com/beir-cellar/beir).

- [BEIR dataset archive](https://public.ukp.informatik.tu-darmstadt.de/thakur/BEIR/datasets/scifact.zip) · [Corpus and query card](https://huggingface.co/datasets/BeIR/scifact) · [Test labels](https://huggingface.co/datasets/BeIR/scifact-qrels)
- The dataset cards specify [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The SciFact data and adaptations in `docs/scifact/` are shared under that license. Retain attribution, indicate changes and apply the same license when sharing adaptations.
- We reformatted the title and abstract pairs as ID-keyed arrays, joined test query text and positive passage IDs, removed unused metadata and added retrieval results, scores, timings and statistical summaries. The underlying research belongs to its authors. No endorsement is implied.
- Claims in the test collection include contradicted statements. Relevance indicates an evidence link, not scientific agreement. These examples are for retrieval research.

## Local inference dependencies

The browser assets in [docs/live/vendor](docs/live/vendor/) are distributed with a [SHA-256 manifest](docs/live/vendor/SHA256SUMS).

- [cross-encoder/ms-marco-MiniLM-L6-v2](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2/tree/233902d25c440f23af6f7d6e94d2946bac0bee0a), [Apache 2.0](docs/live/vendor/Apache-2.0.txt). We include the unmodified tokenizer and the upstream ONNX file `onnx/model_quint8_avx2.onnx`, renamed `q8.onnx`. The recorded benchmark separately downloads the full precision ONNX file from this revision.
- [Hugging Face tokenizers.js](https://github.com/huggingface/tokenizers.js), npm `@huggingface/tokenizers@0.1.0`, [Apache 2.0](docs/live/vendor/Apache-2.0.txt). Unmodified distribution file `tokenizers.min.mjs`.
- [ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime/tree/v1.22.0), Microsoft Corporation. Unmodified WASM module, JavaScript loader and runtime from npm `onnxruntime-web@1.22.0`. [MIT license](docs/live/vendor/ORT-LICENSE.txt) · [third-party notices](docs/live/vendor/ORT-NOTICES.txt).
- Inter by the Inter Project Authors, [SIL Open Font License](docs/assets/OFL.txt).

Elasticsearch is an external benchmark dependency. This site is an independent project.
