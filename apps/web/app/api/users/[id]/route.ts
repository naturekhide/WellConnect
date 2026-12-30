import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { isOnline } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;
    var targetId = params.id;

    var user = await prisma.user.findUnique({
        where: { id: targetId },
        select: {
            id: true,
            name: true,
            username: true,
            image: true,
            createdAt: true,
            lastActiveAt: true,
            links: { orderBy: { createdAt: "asc" } },
            _count: { select: { feedPosts: true, followers: true, following: true } },
        },
    });

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    var posts = await prisma.feedPost.findMany({
        where: {
            authorId: targetId,
            deletedAt: null,
            circleId: null,
            anonymous: false,
        },
        take: 20,
        orderBy: { createdAt: "desc" },
        include: {
            author: { select: { id: true, name: true, username: true, image: true } },
            _count: { select: { replies: true, reactions: true } },
        },
    });

    var formattedPosts = posts.map(function (p: any) {
        var parsedImages: string[] = [];
        if (p.imageUrls) {
            try {
                var parsed = JSON.parse(p.imageUrls);
                parsedImages = Array.isArray(parsed) ? parsed : [parsed];
            } catch (e) {
                parsedImages = [p.imageUrls];
            }
        }
        return {
            id: p.id,
            content: p.content,
            imageUrls: parsedImages,
            createdAt: p.createdAt,
            author: p.author,
            replyCount: p._count.replies,
            reactionCount: p._count.reactions,
            isMine: p.authorId === userId,
        };
    });

    var follow = await prisma.follow.findUnique({
        where: { followerId_followingId: { followerId: userId, followingId: targetId } },
    });

    var block = await prisma.block.findUnique({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: targetId } },
    });

    return NextResponse.json({
        id: user.id,
        name: user.name,
        username: user.username,
        image: user.image,
        createdAt: user.createdAt,
        isOnline: isOnline(user.lastActiveAt),
        links: user.links,
        posts: formattedPosts,
        isMe: userId === targetId,
        isFollowing: !!follow,
        isBlocked: !!block,
        stats: {
            posts: user._count.feedPosts,
            followers: user._count.followers,
            following: user._count.following,
        },
    });
}