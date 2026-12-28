import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { classifySentiment, analyzeEmotion } from "@/lib/ai";
import { sendPushNotification } from "@/lib/push";
import { runCareMonitor } from "@/lib/care-monitor";

export const dynamic = "force-dynamic";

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

    // ─── 1. RUN AI SENTIMENT + EMOTION ANALYSIS ───
    var ai = await classifySentiment(content);
    var sentimentLabel = ai.sentiment;

    var emotion = await analyzeEmotion(content).catch(() => ({
        dominant: "neutral",
        scores: {},
    }));

    // ─── 2. SAVE ENTRY ───
    var journal = await prisma.journalEntry.create({
        data: {
            content: content.trim(),
            userId: userId,
            sentiment: sentimentLabel,
            dominantEmotion: emotion.dominant,
        },
    });

    // ─── 3. GENTLE CHECK-IN (existing) ───
    if (sentimentLabel === "low") {
        var since = new Date(Date.now() - 24 * 60 * 60 * 1000);

        var count = await prisma.notification.count({
            where: {
                userId: userId,
                type: "system_support_journal",
                createdAt: { gte: since },
            },
        });

        if (count < 2) {
            var title = "A gentle check-in 🫂";
            var notifBody = "We noticed your journal entry sounded a bit heavy today. Remember that it's okay to not be okay. Be gentle with yourself.";

            await prisma.notification.create({
                data: {
                    userId: userId,
                    type: "system_support_journal",
                    title: title,
                    body: notifBody,
                    isRead: false,
                },
            });

            await sendPushNotification(userId, title, notifBody, { link: "/notifications" });
        }
    }

    // ─── 4. WELLCONNECT CARE MONITOR (urgent bypass + consented pattern scan) ───
    runCareMonitor(userId, content, "journal").catch(function () { });

    return NextResponse.json(journal);
}