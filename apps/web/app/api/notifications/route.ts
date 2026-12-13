import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    // This function checks BOTH cookies and Bearer tokens
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // 1. Fetch the notifications
    var notifications = await prisma.notification.findMany({
        where: { userId: userId },
        orderBy: { createdAt: "desc" },
        take: 50,
    });

    // 2. Count unread notifications for the badge
    var unreadCount = await prisma.notification.count({
        where: { userId: userId, isRead: false }
    });

    // 3. Return in the shape the mobile app expects
    return NextResponse.json({
        notifications: notifications,
        unreadCount: unreadCount
    });
}

export async function PUT(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        var body = await request.json();
        var { notificationId, markAll } = body;

        if (markAll) {
            // Mark ALL notifications as read for this user
            await prisma.notification.updateMany({
                where: { userId: userId, isRead: false },
                data: { isRead: true },
            });
        } else if (notificationId) {
            // Mark a SINGLE notification as read
            // We add userId to the where clause so users can't mark other people's notifications
            await prisma.notification.updateMany({
                where: { id: notificationId, userId: userId },
                data: { isRead: true },
            });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to update notification:", error);
        return NextResponse.json({ error: "Failed to update" }, { status: 500 });
    }
}