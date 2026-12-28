import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var contacts = await prisma.trustedContact.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ contacts });
}

export async function POST(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { name, phone, email, relation } = body;
    if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

    var contact = await prisma.trustedContact.create({
        data: { userId, name, phone: phone || null, email: email || null, relation: relation || null },
    });

    return NextResponse.json(contact, { status: 201 });
}

export async function DELETE(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var url = new URL(request.url);
    var contactId = url.searchParams.get("id");
    if (!contactId) return NextResponse.json({ error: "ID required" }, { status: 400 });

    await prisma.trustedContact.deleteMany({
        where: { id: contactId, userId },
    });

    return NextResponse.json({ success: true });
}