import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const reports = await prisma.report.findMany({
            where: { status: "PENDING" },
            orderBy: { createdAt: "desc" },
            include: {
                reporter: { select: { name: true, username: true } },
                post: { select: { id: true, content: true, imageUrls: true } },
                circle: { select: { id: true, name: true } },
                message: { select: { id: true, content: true } },
                directMessage: { select: { id: true, content: true } }, // 👈 now a sibling
            }
        });
        return NextResponse.json({ reports });
    } catch (error) {
        console.error("Failed to fetch reports:", error); // 👈 helps in Vercel logs
        return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
    }
}

// 👇 For resolving reports (Delete post or Dismiss)
export async function PATCH(request: Request) {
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