import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { isOnline } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    var userId: string = userIdOrNull;

    var sent = await prisma.directMessage.findMany({
        where: { senderId: userId, deletedAt: null },
        select: { receiverId: true },
        distinct: ["receiverId"],
    });

    var received = await prisma.directMessage.findMany({
        where: { receiverId: userId, deletedAt: null },
        select: { senderId: true },
        distinct: ["senderId"],
    });

    var userIds = new Set<string>();
    sent.forEach(function (s) { userIds.add(s.receiverId); });
    received.forEach(function (r) { userIds.add(r.senderId); });

    if (userIds.size === 0) {
        return NextResponse.json({ conversations: [] });
    }

    var ids = Array.from(userIds);

    var conversations = await Promise.all(
        ids.map(async function (otherId) {
            var lastMessage = await prisma.directMessage.findFirst({
                where: {
                    OR: [
                        { senderId: userId, receiverId: otherId },
                        { senderId: otherId, receiverId: userId },
                    ],
                    deletedAt: null,
                },
                orderBy: { createdAt: "desc" },
                include: {
                    sender: { select: { id: true, name: true, username: true, image: true } },
                },
            });

            var unread = await prisma.directMessage.count({
                where: { senderId: otherId, receiverId: userId, readAt: null, deletedAt: null },
            });

            var other = await prisma.user.findUnique({
                where: { id: otherId },
                select: { id: true, name: true, username: true, image: true, lastActiveAt: true },
            });

            var previewContent = lastMessage?.content || "";
            if (previewContent.startsWith("🎤 ")) {
                previewContent = "🎤 Voice Note";
            } else if (previewContent.startsWith("🖼️ ")) {
                previewContent = "🖼️ Photo";
            } else if (previewContent.startsWith("📎 ")) {
                previewContent = "📎 Document";
            }

            return {
                user: other ? {
                    id: other.id,
                    name: other.name,
                    username: other.username,
                    image: other.image, // 👈 Added image here
                } : null,
                isOnline: isOnline(other?.lastActiveAt),
                lastMessage: lastMessage
                    ? {
                        id: lastMessage.id,
                        content: previewContent,
                        createdAt: lastMessage.createdAt,
                        isMine: lastMessage.senderId === userId,
                    }
                    : null,
                unreadCount: unread,
            };
        })
    );

    var validConversations = conversations.filter(function (c) { return c.lastMessage !== null && c.user !== null; });

    validConversations.sort(function (a, b) {
        var aTime = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
        var bTime = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
        return bTime - aTime;
    });

    return NextResponse.json({ conversations: validConversations });
}