import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const now = new Date();

        // ─── 1. DAU / WAU / MAU (based on lastActiveAt) ───
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const [dau, wau, mau, totalUsers] = await Promise.all([
            prisma.user.count({ where: { lastActiveAt: { gte: oneDayAgo } } }),
            prisma.user.count({ where: { lastActiveAt: { gte: sevenDaysAgo } } }),
            prisma.user.count({ where: { lastActiveAt: { gte: thirtyDaysAgo } } }),
            prisma.user.count(),
        ]);

        // ─── 2. User growth — 30 days signups ───
        const recentUsers = await prisma.user.findMany({
            where: { createdAt: { gte: thirtyDaysAgo } },
            select: { createdAt: true },
        });

        const signupsByDay: Record<string, number> = {};
        for (let i = 29; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            signupsByDay[d.toISOString().slice(0, 10)] = 0;
        }
        recentUsers.forEach(u => {
            const key = new Date(u.createdAt).toISOString().slice(0, 10);
            if (key in signupsByDay) signupsByDay[key]++;
        });
        const signupSeries = Object.entries(signupsByDay).map(([date, count]) => ({ date, count }));

        // ─── 3. Post volume — 14 days ───
        const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        const recentPosts = await prisma.feedPost.findMany({
            where: { createdAt: { gte: fourteenDaysAgo }, deletedAt: null },
            select: { createdAt: true },
        });

        const postsByDay: Record<string, number> = {};
        for (let i = 13; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            postsByDay[d.toISOString().slice(0, 10)] = 0;
        }
        recentPosts.forEach(p => {
            const key = new Date(p.createdAt).toISOString().slice(0, 10);
            if (key in postsByDay) postsByDay[key]++;
        });
        const postSeries = Object.entries(postsByDay).map(([date, count]) => ({ date, count }));

        // ─── 4. Top circles by members and by posts ───
        const topCirclesByMembers = await prisma.circle.findMany({
            orderBy: { members: { _count: "desc" } },
            take: 5,
            select: {
                id: true,
                name: true,
                emoji: true,
                _count: { select: { members: true, posts: true, messages: true } },
            },
        });

        // ─── 5. Engagement ratios ───
        const [totalPosts, totalMessages] = await Promise.all([
            prisma.feedPost.count({ where: { deletedAt: null } }),
            prisma.directMessage.count().then(async (dmCount: number) => {
                const cm = await prisma.circleMessage.count();
                return dmCount + cm;
            }),
        ]);

        const postsPerUser = totalUsers > 0 ? +(totalPosts / totalUsers).toFixed(2) : 0;
        const messagesPerUser = totalUsers > 0 ? +(totalMessages / totalUsers).toFixed(2) : 0;

        // ─── 6. Retention proxy: % of users who posted in last 7 days ───
        const activePosters = await prisma.feedPost.findMany({
            where: { createdAt: { gte: sevenDaysAgo }, deletedAt: null },
            select: { authorId: true },
            distinct: ["authorId"],
        });
        const retentionProxy = totalUsers > 0
            ? +((activePosters.length / totalUsers) * 100).toFixed(1)
            : 0;

        return NextResponse.json({
            dau, wau, mau, totalUsers,
            signupSeries,
            postSeries,
            topCirclesByMembers,
            postsPerUser,
            messagesPerUser,
            retentionProxy,
        });
    } catch (error) {
        console.error("Failed to fetch analytics:", error);
        return NextResponse.json({ error: "Failed to fetch analytics" }, { status: 500 });
    }
}