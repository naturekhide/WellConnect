import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import Sentiment from "sentiment";

export const dynamic = "force-dynamic";
var sentiment = new Sentiment();

// 👇 FUTURE AI INTEGRATION
// When your FastAPI service is live, uncomment this and use it instead of 'sentiment.analyze'
/*
async function analyzeWithAI(text: string) {
    try {
        const res = await fetch(`${process.env.AI_SERVICE_URL}/analyze/emotion`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
        });
        return await res.json();
    } catch (e) {
        return { dominant: "neutral", sentiment: "neutral" };
    }
}
*/

export async function GET(request: NextRequest) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var entries = await prisma.journalEntry.findMany({
        where: { userId: userId },
        orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(entries);
}

export async function POST(request: NextRequest) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var body = await request.json();
    var { content } = body;

    if (!content || content.trim().length === 0) {
        return NextResponse.json({ error: "Content required" }, { status: 400 });
    }

    // ─── 1. RUN SENTIMENT ANALYSIS ───
    var analysis = sentiment.analyze(content);

    // Map the sentiment score to a string for the mobile app
    var sentimentLabel = "neutral";
    if (analysis.score > 0) sentimentLabel = "positive";
    else if (analysis.score < 0) sentimentLabel = "low";

    // 👇 When AI is ready, use this instead:
    // var aiData = await analyzeWithAI(content);
    // sentimentLabel = aiData.sentiment; // "positive", "low", or "neutral"

    // ─── 2. SAVE ENTRY ───
    var journal = await prisma.journalEntry.create({
        data: {
            content: content.trim(),
            userId: userId,
            sentiment: sentimentLabel, // 👈 Save to database
        },
    });

    // ─── 3. GENTLE CHECK-IN (if negative) ───
    if (analysis.score <= -1) {
        var recentNotif = await prisma.notification.findFirst({
            where: {
                userId: userId,
                type: "system_support",
                createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
            },
        });

        if (!recentNotif) {
            await prisma.notification.create({
                data: {
                    userId: userId,
                    type: "system_support",
                    title: "A gentle check-in 🫂",
                    body: "We noticed your journal entry sounded a bit heavy today. Remember that it's okay to not be okay. Be gentle with yourself.",
                    isRead: false,
                }
            });
        }
    }

    return NextResponse.json(journal);
}