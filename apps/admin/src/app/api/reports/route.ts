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
                post: { select: { content: true, imageUrls: true } },
                circle: { select: { name: true } },
                message: { select: { content: true } }
            }
        });

        return NextResponse.json({ reports });
    } catch (error) {
        return NextResponse.json({ error: "Failed to fetch reports" }, { status: 500 });
    }
}