import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import Sentiment from "sentiment";

export const dynamic = "force-dynamic";
var sentiment = new Sentiment();

export async function GET(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    // ... (Keep your existing GET function exactly as it is)
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var membership = await prisma.circleMember.findUnique({
        where: { circleId_userId: { circleId: params.id, userId: userId } },
    });

    if (!membership || membership.status !== "approved") {
        return NextResponse.json({ error: "Not a member" }, { status: 403 });
    }

    var url = new URL(request.url);
    var since = url.searchParams.get("since");

    var where: any = { circleId: params.id, deletedAt: null };
    if (since) where.createdAt = { gt: new Date(since) };

    var messages = await prisma.circleMessage.findMany({
        where: where,
        orderBy: { createdAt: "asc" },
        take: since ? 100 : 50,
        include: {
            user: { select: { id: true, name: true, username: true } },
            reactions: true,
            replyTo: {
                select: {
                    id: true,
                    content: true,
                    deletedAt: true,
                    user: { select: { name: true } }
                }
            }
        },
    });

    return NextResponse.json({
        messages: messages.map(function (m: any) {
            var reactionCounts: any = {};
            (m.reactions || []).forEach(function (r: any) {
                reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
            });
            var groupedReactions = Object.keys(reactionCounts).map(function (emoji: any) {
                return { emoji: emoji, count: reactionCounts[emoji] };
            });

            return {
                id: m.id,
                content: m.content,
                createdAt: m.createdAt,
                sentiment: m.sentiment, // 👈 Return sentiment
                user: m.user,
                isMine: m.userId === userId,
                replyTo: m.replyTo ? {
                    id: m.replyTo.id,
                    content: m.replyTo.deletedAt ? "This message was deleted" : m.replyTo.content,
                    senderName: m.replyTo.deletedAt ? "Deleted Message" : (m.replyTo.user?.name || "User")
                } : null,
                reactions: groupedReactions
            };
        }),
    });
}

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var membership = await prisma.circleMember.findUnique({
        where: { circleId_userId: { circleId: params.id, userId: userId } },
    });

    if (!membership || membership.status !== "approved") {
        return NextResponse.json({ error: "Not a member" }, { status: 403 });
    }

    var body = await request.json();
    var { content, replyToId } = body;

    if (!content || content.trim().length === 0) {
        return NextResponse.json({ error: "Content required" }, { status: 400 });
    }

    // ─── 1. RUN SENTIMENT ANALYSIS ───
    var analysis = sentiment.analyze(content);
    var sentimentLabel = "neutral";
    if (analysis.score > 0) sentimentLabel = "positive";
    else if (analysis.score < 0) sentimentLabel = "low";

    // ─── 2. SAVE MESSAGE ───
    var msg = await prisma.circleMessage.create({
        data: {
            circleId: params.id,
            userId: userId,
            content: content.trim(),
            replyToId: replyToId || null,
            sentiment: sentimentLabel, // 👈 Save the sentiment (Requires schema update)
        },
        include: {
            user: { select: { id: true, name: true, username: true } },
            replyTo: {
                select: {
                    id: true,
                    content: true,
                    deletedAt: true,
                    user: { select: { name: true } }
                }
            }
        },
    });

    return NextResponse.json({
        id: msg.id,
        content: msg.content,
        createdAt: msg.createdAt,
        sentiment: msg.sentiment, // 👈 Return sentiment
        user: msg.user,
        isMine: true,
        replyTo: msg.replyTo ? {
            id: msg.replyTo.id,
            content: msg.replyTo.deletedAt ? "This message was deleted" : msg.replyTo.content,
            senderName: msg.replyTo.deletedAt ? "Deleted Message" : (msg.replyTo.user?.name || "User")
        } : null
    }, { status: 201 });
}