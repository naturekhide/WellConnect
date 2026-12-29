import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { classifySentiment } from "@/lib/ai";
import { sendPushNotification } from "@/lib/push";
import { runCareMonitor, isUrgentContent } from "@/lib/care-monitor";

export const dynamic = "force-dynamic";

function parseImages(imgStr: string | null) {
    if (!imgStr || imgStr === "[]" || imgStr === "") return [];
    try {
        var parsed = JSON.parse(imgStr);
        if (Array.isArray(parsed)) {
            return parsed.map((u: any) => typeof u === "string" ? u.replace(/^["\\]+|["\\]+$/g, "").trim() : u);
        }
        return [parsed];
    } catch (e) {
        var cleaned = imgStr.replace(/[\[\]"\\]/g, "").split(",");
        return cleaned.map((u) => u.trim()).filter((u) => u.startsWith("http"));
    }
}

export async function GET(request: NextRequest) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var url = new URL(request.url);
    var tab = url.searchParams.get("tab") || "for-you";
    var cursor = url.searchParams.get("cursor");
    var take = 20;

    var myCircleIds = await prisma.circleMember.findMany({
        where: { userId: userId, status: "approved" },
        select: { circleId: true },
    });
    var myCircleList = myCircleIds.map(function (m) { return m.circleId; });

    var whereClause: any = { deletedAt: null };

    if (tab === "following") {
        var following = await prisma.follow.findMany({
            where: { followerId: userId },
            select: { followingId: true },
        });
        var followingIds = following.map(function (f) { return f.followingId; });
        whereClause.circleId = null;
        whereClause.anonymous = false;
        whereClause.authorId = { in: followingIds };
    } else if (tab === "circles") {
        whereClause.circleId = { in: myCircleList };
    } else {
        whereClause.OR = [
            { circleId: null },
            { circleId: { in: myCircleList } },
        ];
    }

    var posts = await prisma.feedPost.findMany({
        where: whereClause,
        take: take + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        orderBy: { createdAt: "desc" },
        include: {
            author: { select: { id: true, name: true, username: true, image: true } },
            originalPost: {
                include: { author: { select: { id: true, name: true, username: true, image: true } } }
            },
            _count: { select: { replies: true, reactions: true } },
            replies: {
                take: 2,
                orderBy: { createdAt: "desc" },
                include: { author: { select: { id: true, name: true, image: true } } },
            },
            reactions: { where: { userId: userId } },
        },
    });

    var hasMore = posts.length > take;
    if (hasMore) posts.pop();

    var result = posts.map(function (p: any) {
        return {
            id: p.id,
            content: p.content,
            imageUrls: parseImages(p.imageUrls),
            anonymous: p.anonymous,
            createdAt: p.createdAt,
            sentiment: p.sentiment,
            author: p.anonymous ? { id: "anonymous", name: "Anonymous", username: "anonymous", image: null } : p.author,
            circleId: p.circleId,
            replyCount: p._count.replies,
            reactionCount: p._count.reactions,
            myReaction: p.reactions[0]?.type || null,
            isMine: p.authorId === userId,
            originalPost: p.originalPost ? {
                id: p.originalPost.id,
                content: p.originalPost.content,
                imageUrls: parseImages(p.originalPost.imageUrls),
                createdAt: p.originalPost.createdAt,
                author: p.originalPost.author,
            } : null,
            recentReplies: p.replies.map(function (r: any) {
                return { id: r.id, content: r.content, author: r.anonymous ? { name: "Anonymous", image: null } : r.author };
            }),
        };
    });

    return NextResponse.json({
        posts: result,
        nextCursor: hasMore ? posts[posts.length - 1].id : null,
        hasMore: hasMore,
    });
}

export async function POST(request: NextRequest) {
    var userIdOrNull = await getCurrentUserId(request);
    if (!userIdOrNull) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    var userId: string = userIdOrNull;

    var body = await request.json();
    var { content, imageUrls, anonymous, circleId, originalPostId } = body;

    if ((!content || content.trim().length === 0) && (!imageUrls || imageUrls.length === 0) && !originalPostId) {
        return NextResponse.json({ error: "Content, image, or original post required" }, { status: 400 });
    }

    if (content && content.length > 1000) {
        return NextResponse.json({ error: "Post too long" }, { status: 400 });
    }

    var imageUrlsString = "[]";
    if (Array.isArray(imageUrls) && imageUrls.length > 0) {
        var cleanedUrls = imageUrls.map(function (u: string) {
            return u.replace(/^["\\]+|["\\]+$/g, "").trim();
        }).filter(function (u: string) { return u.length > 0; });
        imageUrlsString = JSON.stringify(cleanedUrls);
    }

    var sentimentLabel = "neutral";
    if (content && content.trim().length > 0) {
        var ai = await classifySentiment(content);
        sentimentLabel = ai.sentiment;
    }

    var post = await prisma.feedPost.create({
        data: {
            content: content ? content.trim() : "",
            imageUrls: imageUrlsString,
            anonymous: anonymous || false,
            circleId: circleId || null,
            authorId: userId,
            originalPostId: originalPostId || null,
            sentiment: sentimentLabel,
        },
    });

    var urgent = content ? isUrgentContent(content) : false;

    if (sentimentLabel === "low" && !urgent) {
        var since = new Date(Date.now() - 24 * 60 * 60 * 1000);

        var count = await prisma.notification.count({
            where: {
                userId: userId,
                type: "system_support_feed",
                createdAt: { gte: since },
            },
        });

        if (count < 2) {
            var title = "We hear you 🫂";
            var notifBody = "We noticed your recent post sounded a little heavy. We just want to remind you that you're not alone. Take a deep breath today.";

            await prisma.notification.create({
                data: {
                    userId: userId,
                    type: "system_support_feed",
                    title: title,
                    body: notifBody,
                    isRead: false,
                },
            });

            await sendPushNotification(userId, title, notifBody, { link: "/notifications" });
        }
    }

    if (content && content.trim().length > 0) {
        // 👇 Await so the urgent push isn't lost on Vercel cold start
        try {
            await runCareMonitor(userId, content, anonymous ? "feed_anonymous" : "feed");
        } catch (e) {
            console.error("Care monitor error:", e);
        }
    }

    return NextResponse.json(post);
}