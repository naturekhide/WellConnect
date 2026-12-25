import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const reports = await prisma.report.findMany({
            where: { status: "PENDING" },
            orderBy: { createdAt: "desc" },
            include: {
                reporter: { select: { name: true, username: true } },
                post: { select: { id: true, content: true, imageUrls: true, author: { select: { name: true, username: true } } } },
                circle: { select: { id: true, name: true } },
                message: {
                    select: {
                        id: true,
                        content: true,
                        circleId: true,
                        user: { select: { name: true, username: true } },
                    }
                },
                directMessage: {
                    select: {
                        id: true,
                        content: true,
                        senderId: true,
                        receiverId: true,
                        sender: { select: { name: true, username: true } },
                    }
                },
            }
        });
        return NextResponse.json({ reports });
    } catch (error) {
        console.error("Failed to fetch reports:", error);
        return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
    }
}

export async function PATCH(request: NextRequest) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const { reportId, action } = await request.json();

        if (action === "dismiss") {
            await prisma.report.update({
                where: { id: reportId },
                data: { status: "DISMISSED" }
            });
        } else if (action === "resolve") {
            await prisma.report.update({
                where: { id: reportId },
                data: { status: "RESOLVED" }
            });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to resolve report:", error);
        return NextResponse.json({ error: "Failed to resolve report" }, { status: 500 });
    }
}