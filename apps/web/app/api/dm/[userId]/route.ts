import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { isOnline } from "@/lib/presence";

export const dynamic = "force-dynamic";

function getFriendlyMessageText(content: string) {
    if (!content) return "New message";
    var lower = content.toLowerCase();
    if (lower.startsWith("🎤 ")) return "🎤 Voice note";
    if (lower.startsWith("http")) {
        if (lower.match(/\.(jpeg|jpg|gif|png|webp)$/)) return "📷 Image";
        if (lower.match(/\.(mp4|mov|webm)$/)) return "🎥 Video";
        if (lower.match(/\.(pdf|doc|docx)$/)) return "📄 Document";
        if (lower.includes("blob.vercel-storage.com")) return "📎 Attachment";
        return "🔗 Link";
    }
    if (content.length > 50) return content.substring(0, 47) + "...";
    return content;
}

async function sendPushNotification(expoPushToken: string, title: string, body: string, link?: string) {
    if (!expoPushToken) return;
    var payload = {
        to: expoPushToken,
        sound: "default",
        title,
        body,
        data: { link: link || "/" },
        priority: "high",
        channelId: "default_v3",
    };

    for (var attempt = 0; attempt < 2; attempt++) {
        try {
            var controller = new AbortController();
            var timeout = setTimeout(function () { controller.abort(); }, 4000);
            var res = await fetch("https://exp.host/--/api/v2/push/send", {
                method: "POST",
                headers: { Accept: "application/json", "Content-Type": "application/json" },
                body: JSON.stringify(payload),
                signal: controller.signal,
            });
            clearTimeout(timeout);
            if (res.ok) return;
        } catch (e) {
            console.error("Push attempt " + attempt + " failed:", e);
        }
    }
}

export async function GET(request: NextRequest, { params }: { params: { userId: string } }) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;
    var otherId = params.userId;

    var block = await prisma.block.findFirst({
        where: {
            OR: [
                { blockerId: userId, blockedId: otherId },
                { blockerId: otherId, blockedId: userId }
            ]
        }
    });

    if (block) return NextResponse.json({ error: "You cannot interact with this user." }, { status: 403 });

    await prisma.directMessage.updateMany({
        where: { senderId: otherId, receiverId: userId, readAt: null },
        data: { readAt: new Date() },
    });

    var url = new URL(request.url);
    var since = url.searchParams.get("since");

    var messages = await prisma.directMessage.findMany({
        where: {
            OR: [
                { senderId: userId, receiverId: otherId },
                { senderId: otherId, receiverId: userId },
            ],
            deletedAt: null,
            ...(since ? { createdAt: { gt: new Date(since) } } : {}),
        },
        orderBy: { createdAt: "asc" },
        include: {
            sender: { select: { id: true, name: true, username: true, image: true } },
            replyTo: { include: { sender: { select: { name: true } } } },
            reactions: true,
        },
    });

    var formatted = messages.map(function (m) {
        var reactionCounts: any = {};
        var msgReactions = (m.reactions || []) as any[];

        msgReactions.forEach((r: any) => {
            reactionCounts[r.emoji] = (reactionCounts[r.emoji] || 0) + 1;
        });

        var groupedReactions = Object.keys(reactionCounts).map(emoji => ({
            emoji,
            count: reactionCounts[emoji]
        }));

        return {
            id: m.id,
            content: m.content,
            createdAt: m.createdAt,
            readAt: m.readAt,
            isMine: m.senderId === userId,
            sender: m.sender,
            replyTo: m.replyTo ? {
                id: m.replyTo.id,
                content: m.replyTo.content,
                senderName: m.replyTo.sender.name,
            } : null,
            reactions: groupedReactions,
        };
    });

    var other = await prisma.user.findUnique({
        where: { id: otherId },
        select: { id: true, name: true, username: true, image: true, lastActiveAt: true },
    });

    return NextResponse.json({
        messages: formatted,
        otherIsOnline: isOnline(other?.lastActiveAt),
        otherUser: other ? {
            id: other.id,
            name: other.name,
            username: other.username,
            image: other.image,
        } : null,
    });
}

export async function POST(request: NextRequest, { params }: { params: { userId: string } }) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;
    var otherId = params.userId;

    if (otherId === userId) {
        return NextResponse.json({ error: "Cannot message yourself" }, { status: 400 });
    }

    var block = await prisma.block.findFirst({
        where: {
            OR: [
                { blockerId: userId, blockedId: otherId },
                { blockerId: otherId, blockedId: userId }
            ]
        }
    });

    if (block) return NextResponse.json({ error: "You cannot message this user." }, { status: 403 });

    var body = await request.json();
    var { content, replyToId } = body;

    if (!content || content.trim().length === 0) {
        return NextResponse.json({ error: "Content required" }, { status: 400 });
    }

    var msg = await prisma.directMessage.create({
        data: {
            senderId: userId,
            receiverId: otherId,
            content: content.trim(),
            replyToId: replyToId || null,
        },
        include: {
            sender: { select: { id: true, name: true, username: true, image: true } },
        },
    });

    if (otherId !== userId) {
        prisma.user.findUnique({
            where: { id: otherId },
            select: { expoPushToken: true },
        }).then(function (receiver) {
            if (receiver?.expoPushToken) {
                var cleanBody = getFriendlyMessageText(content);
                sendPushNotification(
                    receiver.expoPushToken,
                    `New message from ${msg.sender.name}`,
                    cleanBody,
                    `/messages/${userId}`
                ).catch(function () { });
            }
        }).catch(function () { });
    }

    return NextResponse.json({
        id: msg.id,
        content: msg.content,
        createdAt: msg.createdAt,
        readAt: null,
        isMine: true,
        sender: msg.sender,
        replyTo: null,
        reactions: [],
    });
}

export async function PATCH(request: NextRequest, { params }: { params: { userId: string } }) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var url = new URL(request.url);
    var messageId = url.searchParams.get("messageId");
    if (!messageId) return NextResponse.json({ error: "Message ID required" }, { status: 400 });

    var body = await request.json();
    var { content } = body;

    if (!content || content.trim().length === 0) return NextResponse.json({ error: "Content required" }, { status: 400 });

    var msg = await prisma.directMessage.findUnique({ where: { id: messageId } });
    if (!msg || msg.senderId !== userId) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

    var elapsed = Date.now() - new Date(msg.createdAt).getTime();
    if (elapsed > 15 * 60 * 1000) return NextResponse.json({ error: "Edit window expired (15 minutes)" }, { status: 400 });

    var updated = await prisma.directMessage.update({
        where: { id: messageId },
        data: { content: content.trim() },
    });

    return NextResponse.json({ id: updated.id, content: updated.content });
}

export async function DELETE(request: NextRequest, { params }: { params: { userId: string } }) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var url = new URL(request.url);
    var messageId = url.searchParams.get("messageId");
    if (!messageId) return NextResponse.json({ error: "Message ID required" }, { status: 400 });

    var msg = await prisma.directMessage.findUnique({ where: { id: messageId } });
    if (!msg || msg.senderId !== userId) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

    await prisma.directMessage.update({
        where: { id: messageId },
        data: { deletedAt: new Date() },
    });

    return NextResponse.json({ success: true });
}