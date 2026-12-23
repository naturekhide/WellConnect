import os
import json
import numpy as np
import onnxruntime as ort
from transformers import AutoTokenizer

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ONNX_PATH = os.path.join(BASE_DIR, "onnx_model", "onnx", "model_quantized.onnx")
TOKENIZER_DIR = os.path.join(BASE_DIR, "onnx_model")

_session = None
_tokenizer = None
_id2label = None


def _load():
    global _session, _tokenizer, _id2label
    if _session is None:
        _session = ort.InferenceSession(ONNX_PATH, providers=["CPUExecutionProvider"])
        _tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_DIR, local_files_only=True)

        cfg_path = os.path.join(TOKENIZER_DIR, "config.json")
        if os.path.exists(cfg_path):
            with open(cfg_path) as f:
                cfg = json.load(f)
                _id2label = cfg.get("id2label")
        if not _id2label:
            _id2label = {str(i): f"label_{i}" for i in range(7)}


def analyze_emotion(text: str) -> dict:
    _load()
    if not text or len(text.strip()) < 3:
        return {"dominant": "neutral", "scores": {}}

    inputs = _tokenizer(text[:500], return_tensors="np", truncation=True, max_length=512)
    feed = {
        k: v.astype(np.int64)
        for k, v in inputs.items()
        if k in [i.name for i in _session.get_inputs()]
    }
    logits = _session.run(None, feed)[0][0]

    exp = np.exp(logits - np.max(logits))
    probs = exp / exp.sum()

    scores = {}
    for idx, prob in enumerate(probs):
        label = str(_id2label.get(str(idx), f"label_{idx}")).lower()
        scores[label] = round(float(prob), 4)

    dominant = max(scores, key=scores.get) if scores else "neutral"
    return {"dominant": dominant, "scores": scores}