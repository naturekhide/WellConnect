import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ userId: string }> }
) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const { userId } = await params;
        const { searchParams } = new URL(request.url);
        const messageId = searchParams.get("messageId");

        if (!messageId) {
            return NextResponse.json({ error: "Missing messageId" }, { status: 400 });
        }

        await prisma.directMessage.update({
            where: { id: messageId },
            data: { deletedAt: new Date() },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to delete DM:", error);
        return NextResponse.json({ error: "Failed to delete DM" }, { status: 500 });
    }
}