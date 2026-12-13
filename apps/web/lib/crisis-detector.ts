export function detectCrisis(emotionData: any) {
    // Check for self-harm signals (if your AI service returns them)
    // For now, we use the dominant emotion + confidence
    const { dominant, scores } = emotionData;

    if (dominant === "sadness" && scores["sadness"] > 0.8) {
        return { level: "high", message: "You're not alone. Resources are available." };
    }
    if (dominant === "fear" && scores["fear"] > 0.7) {
        return { level: "moderate", message: "We've noticed you may be going through a difficult time." };
    }
    return { level: "low", message: null };
}