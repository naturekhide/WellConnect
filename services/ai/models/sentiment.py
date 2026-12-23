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

POSITIVE = ["joy", "love", "gratitude", "approval", "admiration", "optimism", "relief", "pride", "excitement", "amusement", "caring"]
LOW = ["sadness", "grief", "fear", "anger", "disappointment", "disapproval", "nervousness", "remorse", "embarrassment", "confusion", "annoyance", "disgust"]

def _load():
    global _session, _tokenizer, _id2label
    if _session is None:
        _session = ort.InferenceSession(ONNX_PATH, providers=["CPUExecutionProvider"])
        _tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_DIR, local_files_only=True)
        # try to read label mapping from config.json
        cfg_path = os.path.join(TOKENIZER_DIR, "config.json")
        if os.path.exists(cfg_path):
            with open(cfg_path) as f:
                cfg = json.load(f)
                _id2label = cfg.get("id2label")
        if not _id2label:
            _id2label = {str(i): f"label_{i}" for i in range(7)}

def analyze_sentiment(text: str) -> dict:
    _load()
    if not text or len(text.strip()) < 3:
        return {"sentiment": "neutral", "label": "neutral", "confidence": 0.5}

    inputs = _tokenizer(text[:500], return_tensors="np", truncation=True, max_length=512)
    feed = {k: v.astype(np.int64) for k, v in inputs.items() if k in [i.name for i in _session.get_inputs()]}
    logits = _session.run(None, feed)[0][0]

    exp = np.exp(logits - np.max(logits))
    probs = exp / exp.sum()

    positive_score = 0.0
    low_score = 0.0
    for idx, prob in enumerate(probs):
        label = str(_id2label.get(str(idx), "")).lower()
        if label in POSITIVE:
            positive_score += float(prob)
        elif label in LOW:
            low_score += float(prob)

    if low_score > positive_score:
        return {"sentiment": "low", "label": "struggling", "confidence": round(min(low_score, 1.0), 4)}
    elif positive_score > low_score:
        return {"sentiment": "positive", "label": "thriving", "confidence": round(min(positive_score, 1.0), 4)}
    else:
        return {"sentiment": "neutral", "label": "neutral", "confidence": 0.5}