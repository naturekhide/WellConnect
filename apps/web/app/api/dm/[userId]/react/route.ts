import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export async function POST(request: NextRequest, { params }: { params: { userId: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { messageId, emoji } = body;

    // Check if a reaction already exists for this user and message
    var existing = await prisma.messageReaction.findFirst({
        where: { userId: userId, directMessageId: messageId }
    });

    if (existing) {
        if (existing.emoji === emoji) {
            // If they clicked the same emoji, remove it (toggle off)
            await prisma.messageReaction.delete({ where: { id: existing.id } });
        } else {
            // If they clicked a different emoji, update it
            await prisma.messageReaction.update({
                where: { id: existing.id },
                data: { emoji }
            });
        }
    } else {
        // Create new reaction
        await prisma.messageReaction.create({
            data: { userId, directMessageId: messageId, emoji }
        });
    }

    return NextResponse.json({ success: true });
}