const AI_URL = process.env.AI_SERVICE_URL; // e.g., https://your-ai-service.onrender.com

export async function analyzeText(text: string) {
    try {
        const res = await fetch(`${AI_URL}/analyze/emotion`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
        });
        return await res.json();
    } catch (e) {
        console.error("AI Service failed:", e);
        return { dominant: "neutral", sentiment: "neutral" };
    }
}