import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { reason } = body;

    var checkIn = await prisma.supportCheckIn.create({
        data: {
            userId,
            status: "pending",
            reason: reason || "self_requested",
        },
    });

    return NextResponse.json(checkIn, { status: 201 });
}

export async function PATCH(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { id, status } = body;
    if (!id || !status) return NextResponse.json({ error: "ID and status required" }, { status: 400 });

    var updated = await prisma.supportCheckIn.updateMany({
        where: { id, userId },
        data: { status },
    });

    return NextResponse.json({ success: true, count: updated.count });
}