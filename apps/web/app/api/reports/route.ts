import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export async function POST(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { postId, circleId, messageId, directMessageId, reason } = body;

    if (!reason) return NextResponse.json({ error: "Reason required" }, { status: 400 });

    var report = await prisma.report.create({
        data: {
            reporterId: userId,
            postId: postId || null,
            circleId: circleId || null,
            messageId: messageId || null,
            directMessageId: directMessageId || null,
            reason: reason,
        },
    });

    return NextResponse.json({ success: true, report });
}