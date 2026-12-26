import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    var entries = await prisma.journalEntry.findMany({
        where: {
            userId: userId,
            createdAt: { gte: since },
            dominantEmotion: { not: null },
        },
        select: { dominantEmotion: true },
    });

    if (entries.length < 2) {
        // Not enough data for a meaningful insight
        return NextResponse.json({ hasInsight: false });
    }

    var counts: Record<string, number> = {};
    entries.forEach(function (e) {
        var emo = e.dominantEmotion || "neutral";
        counts[emo] = (counts[emo] || 0) + 1;
    });

    var total = entries.length;
    var sorted = Object.entries(counts).sort(function (a, b) { return b[1] - a[1]; });
    var topEmotion = sorted[0][0];
    var topShare = sorted[0][1] / total;

    // Human-friendly phrasing + support note for negative emotions
    var friendly: Record<string, string> = {
        joy: "Mostly joyful",
        gratitude: "Grateful",
        love: "Full of love",
        optimism: "Hopeful",
        admiration: "Inspired",
        approval: "Encouraged",
        relief: "Relieved",
        pride: "Proud",
        excitement: "Excited",
        amusement: "Amused",
        caring: "Caring",
        sadness: "A little heavy",
        fear: "A bit anxious",
        anger: "Frustrated",
        disappointment: "Disappointed",
        nervousness: "Nervous",
        remorse: "Reflective",
        embarrassment: "Embarrassed",
        confusion: "Uncertain",
        annoyance: "Annoyed",
        disgust: "Uncomfortable",
        neutral: "Balanced",
        surprise: "Surprised",
    };

    var supportive: Record<string, string> = {
        sadness: "It's okay to have heavy days. Be gentle with yourself.",
        fear: "You've been carrying some worry. Try to find a small calm moment today.",
        anger: "There's been frustration in your words. A short pause might help.",
        nervousness: "Sounds like a lot is on your mind. One breath at a time.",
        disappointment: "Things didn't land how you hoped. That's hard — and human.",
        remorse: "You're reflecting deeply. Growth often feels like this.",
        annoyance: "Little things have been adding up. It's okay to step back.",
        disgust: "Something's been sitting wrong with you. Worth noting.",
    };

    var message = friendly[topEmotion] || "Balanced";
    var support = supportive[topEmotion] || null;
    var confidence = Math.round(topShare * 100);

    return NextResponse.json({
        hasInsight: true,
        dominant: topEmotion,
        share: confidence,
        message: message,
        support: support,
        breakdown: sorted.map(function (pair) {
            return { emotion: pair[0], count: pair[1] };
        }),
    });
}