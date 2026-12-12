import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export async function POST(request: NextRequest, { params }: { params: { id: string, messageId: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { emoji } = body;

    var existing = await prisma.messageReaction.findFirst({
        where: { userId: userId, circleMessageId: params.messageId }
    });

    if (existing) {
        if (existing.emoji === emoji) {
            await prisma.messageReaction.delete({ where: { id: existing.id } });
        } else {
            await prisma.messageReaction.update({
                where: { id: existing.id },
                data: { emoji }
            });
        }
    } else {
        await prisma.messageReaction.create({
            data: { userId, circleMessageId: params.messageId, emoji }
        });
    }

    return NextResponse.json({ success: true });
}