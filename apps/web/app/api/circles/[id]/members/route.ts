import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";
import { isOnline } from "@/lib/presence";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var membership = await prisma.circleMember.findUnique({
        where: { circleId_userId: { circleId: params.id, userId: userId } }
    });

    if (!membership || membership.status !== "approved") {
        return NextResponse.json({ error: "Not authorized to view members" }, { status: 403 });
    }

    var circle = await prisma.circle.findUnique({ where: { id: params.id } });
    var isCreator = circle?.creatorId === userId;

    var members = await prisma.circleMember.findMany({
        where: {
            circleId: params.id,
            ...(isCreator ? {} : { status: "approved" })
        },
        include: {
            user: { select: { id: true, name: true, username: true, image:true,  lastActiveAt: true } },
        },
        orderBy: { joinedAt: "desc" }
    });

    // 👇 Map presence onto each member
    return NextResponse.json(
        members.map(function (m) {
            return {
                ...m,
                isOnline: isOnline(m.user?.lastActiveAt),
            };
        })
    );
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var circle = await prisma.circle.findUnique({ where: { id: params.id } });
    if (!circle || circle.creatorId !== userId) {
        return NextResponse.json({ error: "Not authorized to manage members" }, { status: 403 });
    }

    var body = await request.json();
    var { targetUserId, action } = body;

    if (action === "approve") {
        await prisma.circleMember.update({
            where: { circleId_userId: { circleId: params.id, userId: targetUserId } },
            data: { status: "approved" }
        });
    } else if (action === "kick") {
        await prisma.circleMember.delete({
            where: { circleId_userId: { circleId: params.id, userId: targetUserId } }
        });
    }

    return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var circle = await prisma.circle.findUnique({ where: { id: params.id } });
    if (!circle || circle.creatorId !== userId) {
        return NextResponse.json({ error: "Not authorized to manage members" }, { status: 403 });
    }

    var url = new URL(request.url);
    var memberId = url.searchParams.get("memberId");

    if (!memberId) {
        return NextResponse.json({ error: "Missing memberId" }, { status: 400 });
    }

    try {
        await prisma.circleMember.delete({
            where: { circleId_userId: { circleId: params.id, userId: memberId } }
        });
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json({ error: "Failed to remove member" }, { status: 500 });
    }
}