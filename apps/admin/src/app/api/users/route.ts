import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    // Moderators should not access the user table
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const searchParams = request.nextUrl.searchParams;
        const q = searchParams.get("q") || "";

        const users = await prisma.user.findMany({
            where: q ? {
                OR: [
                    { name: { contains: q, mode: "insensitive" } },
                    { email: { contains: q, mode: "insensitive" } },
                    { username: { contains: q, mode: "insensitive" } },
                ]
            } : {},
            orderBy: { createdAt: "desc" },
            take: 50,
            select: {
                id: true,
                name: true,
                email: true,
                username: true,
                role: true,
                suspended: true,
                createdAt: true,
            }
        });

        return NextResponse.json({ users });
    } catch (error) {
        console.error("Error fetching users:", error);
        return NextResponse.json({ error: "Failed to fetch users" }, { status: 500 });
    }
}