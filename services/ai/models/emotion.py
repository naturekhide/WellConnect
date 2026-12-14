from transformers import pipeline

emotion_analyzer = None


def analyze_emotion(text: str) -> dict:
    global emotion_analyzer

    # 👇 Lazy load the model
    if emotion_analyzer is None:
        emotion_analyzer = pipeline(
            "text-classification",
            model="j-hartmann/emotion-english-distilroberta-base",
            top_k=None,
            max_length=512,
            truncation=True,
        )

    if not text or len(text.strip()) < 3:
        return {"dominant": "neutral", "scores": {}}

    results = emotion_analyzer(text[:500])[0]

    scores = {}
    for item in results:
        scores[item["label"]] = round(item["score"], 4)

    dominant = max(scores, key=scores.get) if scores else "neutral"

    return {"dominant": dominant, "scores": scores}