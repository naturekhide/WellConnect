import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; messageId: string }> }
) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const { id, messageId } = await params;

        await prisma.circleMessage.update({
            where: { id: messageId },
            data: { deletedAt: new Date() },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to delete circle message:", error);
        return NextResponse.json({ error: "Failed to delete circle message" }, { status: 500 });
    }
}