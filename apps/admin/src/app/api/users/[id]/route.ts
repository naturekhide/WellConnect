import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAdminAction } from "@/lib/admin-logger";
import { cookies } from "next/headers";

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // 👇 1. Check the requester's role
        const cookieStore = await cookies();
        const adminId = cookieStore.get("admin_session")?.value;
        if (!adminId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });


        const requester = await prisma.user.findUnique({ where: { id: adminId } });

        // 👇 2. If they are not an ADMIN or SUPER_ADMIN, block the request
        if (!requester || (requester.role !== "ADMIN" && requester.role !== "SUPER_ADMIN")) {
            return NextResponse.json({ error: "Forbidden: Only Admins can manage users." }, { status: 403 });
        }

        const body = await request.json();
        const { role, suspended } = body;

        // Update the user in the database
        const updatedUser = await prisma.user.update({
            where: { id },
            data: {
                ...(role !== undefined && { role }),
                ...(suspended !== undefined && { suspended }),
            },
        });

        // Log the actions
        if (role !== undefined) {
            await logAdminAction({
                action: "CHANGE_ROLE",
                targetId: id,
                details: `Changed role to ${role}`
            });
        }

        if (suspended !== undefined) {
            await logAdminAction({
                action: suspended ? "BAN_USER" : "UNBAN_USER",
                targetId: id,
                details: suspended ? "Suspended user account" : "Reactivated user account"
            });
        }

        return NextResponse.json({ success: true, user: updatedUser });
    } catch (error) {
        console.error("Failed to update user:", error);
        return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
    }
}