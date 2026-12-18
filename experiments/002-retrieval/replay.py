"""Independent deterministic check using archived ES BM25, exact cosine and full precision reranking."""
import json
import argparse
from pathlib import Path

import numpy as np
from tokenizers import Tokenizer

from build_vectors import OUT, SF, CACHE, ROOT, download, load_dense, model_session, predict, verify

def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def fuse(a,b):
    scores = {}
    for stream in (a,b):
        for rank,doc in enumerate(stream,1):
            scores[doc] = scores.get(doc,0) + 1/(60+rank)
    return sorted(scores,key=lambda doc:(-scores[doc],doc))[:50]


def cross_encoder():
    src = "https://huggingface.co/cross-encoder/ms-marco-MiniLM-L6-v2/resolve/233902d25c440f23af6f7d6e94d2946bac0bee0a/onnx/model.onnx"
    path = download(src, CACHE / "cross.onnx", "5d3e70fd0c9ff14b9b5169a51e957b7a9c74897afd0a35ce4bd318150c1d4d4a")
    tokenizer = Tokenizer.from_file(verify(ROOT/"docs/live/vendor/tokenizer.json","d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66"))
    tokenizer.enable_padding()
    tokenizer.enable_truncation(max_length=256)
    return tokenizer, model_session(path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--matrix-dir", type=Path, default=OUT)
    args = parser.parse_args()
    docs = read(SF / "corpus.json")
    topics = read(SF / "topics.json")
    historical = read(SF / "run.json")["results"]
    ids = read(args.matrix_dir / "ids.json")
    matrix = np.fromfile(args.matrix_dir / "vectors.f32",dtype="<f4").reshape(len(ids),384)
    assert ids == sorted(docs,key=int) and np.allclose(np.linalg.norm(matrix,axis=1),1)
    dense, cross = load_dense(), cross_encoder()
    result = {}
    for i,q in enumerate(sorted(topics,key=int),1):
        text = topics[q]["text"]
        cos = matrix @ predict(dense,[text])[0]
        a = historical[q]["pool"]
        b = [ids[j] for j in sorted(range(len(ids)),key=lambda j:(-cos[j],ids[j]))[:50]]
        h = fuse(a,b)
        logits = predict(cross,[(text," ".join(docs[key])) for key in h[:30]])
        r = sorted(h[:30], key=dict(zip(h,logits)).get,reverse=True)+h[30:]
        result[q] = dict(bm25=a,dense=b,hybrid=h,rerank=r,logits=logits)
        if i%20==0:
            print(i, flush=True)
    (CACHE/"rankings.json").write_text(json.dumps(result,separators=(",",":"),allow_nan=False)+"\n")

if __name__ == "__main__":
    main()
