import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { classifySentiment } from "@/lib/ai";
import { sendPushNotification } from "@/lib/push";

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

    // ─── 1. RUN AI SENTIMENT ANALYSIS ───
    var ai = await classifySentiment(content);
    var sentimentLabel = ai.sentiment;

    // ─── 2. SAVE ENTRY ───
    var journal = await prisma.journalEntry.create({
        data: {
            content: content.trim(),
            userId: userId,
            sentiment: sentimentLabel,
        },
    });

    // ─── 3. GENTLE CHECK-IN (if low, once per 24h) ───
    if (sentimentLabel === "low") {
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
                },
            });

            // 👇 Also send push notification to the phone
            var user = await prisma.user.findUnique({
                where: { id: userId },
                select: { expoPushToken: true },
            });

            if (user?.expoPushToken) {
                await sendPushNotification(
                    user.expoPushToken,
                    "A gentle check-in 🫂",
                    "We noticed your journal entry sounded a bit heavy today. Remember that it's okay to not be okay. Be gentle with yourself.",
                    "/notifications"
                );
            }
        }
    }

    return NextResponse.json(journal);
}