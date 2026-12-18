"""Prepare the document matrix from checksum-pinned public model files."""
import hashlib
import json
import subprocess
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parents[2]
SF = ROOT / "docs/scifact"
OUT = ROOT / "docs/retrieval"
CACHE = Path(__file__).parent / ".cache"
REV = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
MODEL = "sentence-transformers/all-MiniLM-L6-v2"
URL = "https://huggingface.co/" + MODEL + "/resolve/" + REV + "/"


def verify(path, digest):
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected SHA-256 for {path}")
    return str(path)


def download(url, path, digest):
    if not path.exists():
        path.parent.mkdir(exist_ok=True, parents=True)
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", str(path)], check=True)
    return verify(path, digest)


def model_session(path):
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return ort.InferenceSession(path, sess_options=opts, providers=["CPUExecutionProvider"])


def load_dense():
    tok = download(URL + "tokenizer.json", OUT / "tokenizer.json",
                   "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037")
    weights = download(URL + "onnx/model.onnx", CACHE / "dense.onnx",
                       "6fd5d72fe4589f189f8ebc006442dbb529bb7ce38f8082112682524616046452")
    tokenizer = Tokenizer.from_file(tok)
    tokenizer.enable_padding()
    tokenizer.enable_truncation(max_length=256)
    return tokenizer, model_session(weights)


def predict(pair, texts):
    tokenizer, session = pair
    batch = tokenizer.encode_batch(texts)
    inputs = {k: np.asarray([getattr(e, v) for e in batch], dtype=np.int64)
              for k, v in [("input_ids","ids"),("attention_mask","attention_mask"),
                           ("token_type_ids","type_ids")]}
    hidden = session.run(None, inputs)[0]
    if hidden.ndim == 2:
        return hidden.ravel().tolist()
    mask = inputs["attention_mask"][:, :, None].astype(np.float32)
    mean = (hidden * mask).sum(axis=1) / mask.sum(axis=1)
    return mean / np.linalg.norm(mean, axis=1, keepdims=True)


def build():
    verify(SF / "corpus.json", "924206602907277137257b7656f433b85adb2f1a50508afdb12ce4c1a028388e")
    download(URL + "onnx/model_quint8_avx2.onnx", OUT / "encoder.onnx",
             "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21")
    docs = json.loads((SF / "corpus.json").read_text(encoding="utf8"))
    ids = sorted(docs, key=int)
    assert len(ids) == 5183
    pair = load_dense()
    matrix = np.empty((len(ids),384), dtype="<f4")
    for i in range(0,len(ids),32):
        matrix[i:i+32] = predict(pair, [" ".join(docs[d]) for d in ids[i:i+32]])
        if i % 320 == 0:
            print("Encoded", i)
    assert np.allclose(np.linalg.norm(matrix, axis=1),1)
    # Rebuild in isolation. CPU implementations can differ slightly in FP32.
    CACHE.mkdir(parents=True, exist_ok=True)
    matrix.tofile(CACHE / "vectors.f32")
    (CACHE / "ids.json").write_text(json.dumps(ids,separators=(",",":"))+"\n")
    print("Matrix ready", hashlib.sha256((CACHE/"vectors.f32").read_bytes()).hexdigest())


if __name__ == "__main__":
    build()
