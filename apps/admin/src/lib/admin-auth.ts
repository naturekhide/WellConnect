import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export async function requireAdmin(request: NextRequest): Promise<
    | { ok: true; userId: string; role: string }
    | { ok: false; response: NextResponse }
> {
    // 1. Get the admin session cookie
    const cookieStore = await cookies();
    const adminId = cookieStore.get("admin_session")?.value;

    if (!adminId) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    // 2. Confirm the user exists and has an admin role
    const user = await prisma.user.findUnique({
        where: { id: adminId },
        select: { id: true, role: true },
    });

    if (!user || (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN" && user.role !== "MODERATOR")) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Forbidden: Admin only" }, { status: 403 }),
        };
    }

    return { ok: true, userId: user.id, role: user.role };
}