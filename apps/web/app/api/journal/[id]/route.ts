import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var entry = await prisma.journalEntry.findUnique({ where: { id: params.id } });
    if (!entry || entry.userId !== userId) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

    await prisma.journalEntry.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var entry = await prisma.journalEntry.findUnique({ where: { id: params.id } });
    if (!entry || entry.userId !== userId) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

    var body = await request.json();
    var { content } = body;

    var updated = await prisma.journalEntry.update({
        where: { id: params.id },
        data: { content: content.trim() }
    });

    return NextResponse.json(updated);
}