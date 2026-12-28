import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var url = new URL(request.url);
    var type = url.searchParams.get("type"); // professional | emergency | campus

    var resources = await prisma.careResource.findMany({
        where: {
            isVerified: true,
            ...(type ? { type } : {}),
        },
        orderBy: { name: "asc" },
    });

    return NextResponse.json({ resources });
}

export async function POST(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { type, name, description, phone, email, url, location } = body;
    if (!type || !name) return NextResponse.json({ error: "Type and name required" }, { status: 400 });

    var resource = await prisma.careResource.create({
        data: {
            type,
            name,
            description: description || null,
            phone: phone || null,
            email: email || null,
            url: url || null,
            location: location || null,
            isVerified: false, // Admin approves later
        },
    });

    return NextResponse.json(resource, { status: 201 });
}