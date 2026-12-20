from transformers import pipeline

# Download and cache the model during build
pipeline(
    "text-classification",
    model="j-hartmann/emotion-english-distilroberta-base",
    top_k=None,
    max_length=512,
    truncation=True,
)
print("Model cached successfully")