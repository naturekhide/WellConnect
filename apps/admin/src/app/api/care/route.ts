import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";
import { logAdminAction } from "@/lib/admin-logger";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    var url = new URL(request.url);
    var type = url.searchParams.get("type");

    var resources = await prisma.careResource.findMany({
        where: type ? { type } : {},
        orderBy: [{ isVerified: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({ resources });
}

export async function POST(request: NextRequest) {
    var auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    var body = await request.json();
    var { type, name, description, phone, email, url, location, isVerified } = body;

    if (!type || !name) {
        return NextResponse.json({ error: "Type and name required" }, { status: 400 });
    }

    var resource = await prisma.careResource.create({
        data: {
            type,
            name,
            description: description || null,
            phone: phone || null,
            email: email || null,
            url: url || null,
            location: location || null,
            isVerified: !!isVerified,
        },
    });

    await logAdminAction({
        action: "CREATE_CARE_RESOURCE",
        targetId: resource.id,
        details: "Created " + type + ": " + name,
    });

    return NextResponse.json(resource, { status: 201 });
}

export async function PATCH(request: NextRequest) {
    var auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    var body = await request.json();
    var { id, ...data } = body;
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    var updated = await prisma.careResource.update({
        where: { id },
        data,
    });

    await logAdminAction({
        action: "UPDATE_CARE_RESOURCE",
        targetId: id,
        details: "Updated care resource: " + updated.name,
    });

    return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest) {
    var auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    var url = new URL(request.url);
    var id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID required" }, { status: 400 });

    var deleted = await prisma.careResource.delete({ where: { id } });

    await logAdminAction({
        action: "DELETE_CARE_RESOURCE",
        targetId: id,
        details: "Deleted care resource: " + deleted.name,
    });

    return NextResponse.json({ success: true });
}