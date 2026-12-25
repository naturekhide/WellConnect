import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const circles = await prisma.circle.findMany({
            orderBy: { createdAt: "desc" },
            include: {
                creator: { select: { name: true, email: true } },
                _count: { select: { members: true, posts: true } },
            },
        });

        return NextResponse.json({ circles });
    } catch (error) {
        console.error("Error fetching circles:", error);
        return NextResponse.json({ error: "Failed to fetch circles" }, { status: 500 });
    }
}