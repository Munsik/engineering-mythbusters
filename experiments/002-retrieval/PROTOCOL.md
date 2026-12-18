# Experiment 002 · Measurement protocol

This is the protocol used for the comparison, documented here with the results. It is an exploratory follow-up to [Experiment 001B](../001-reranking/scifact/). The test split has been seen before.

- **Question** — Does combining keyword and dense retrieval increase mean nDCG@10 over BM25 on all 300 SciFact test queries?
- **Constant inputs** — 5,183 title and abstract pairs, 339 binary relevance labels and the exact ordered top-50 BM25 lists from 001B as a reproducibility check. Keep test questions with zero hits in every denominator.
- **Methods** — BM25, exact all-MiniLM-L6-v2 cosine search, equally weighted reciprocal rank fusion with constant 60 and depth 50, and the same fusion followed by ms-marco-MiniLM-L6-v2 over the first 30 results. Keep positions 31–50 fixed. Both models use FP32 ONNX CPU inference and a 256-token maximum.
- **Primary analysis** — Subtract BM25 nDCG@10 from hybrid nDCG@10 within each query. Resample 300 paired differences 10,000 times with replacement using NumPy seed 317 and numeric query order. Report the mean and percentile 95% interval. Additional contrasts are exploratory and unadjusted.
- **Recovery** — Freeze the 36 original IDs with no labeled evidence in the first 50. Count each ID once if any positive appears at 50 and separately at 10. Also report losses from the 264 previous hits and macro recall on the entire set.
- **Timing** — Warm five queries, shuffle 1,200 method and query pairs with seed 317 and record one complete elapsed time per pair. Report nearest-rank p50 and p95 by method. No parallel requests or index build time. Browser timings remain separate.
