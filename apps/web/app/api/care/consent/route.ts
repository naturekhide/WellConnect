import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var consent = await prisma.careConsent.findUnique({ where: { userId } });
    return NextResponse.json(consent || {
        allowPatternScan: false,
        allowJournalScan: false,
        allowFeedScan: false,
    });
}

export async function PUT(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    var body = await request.json();
    var { allowPatternScan, allowJournalScan, allowFeedScan } = body;

    var updated = await prisma.careConsent.upsert({
        where: { userId },
        update: {
            allowPatternScan: !!allowPatternScan,
            allowJournalScan: !!allowJournalScan,
            allowFeedScan: !!allowFeedScan,
        },
        create: {
            userId,
            allowPatternScan: !!allowPatternScan,
            allowJournalScan: !!allowJournalScan,
            allowFeedScan: !!allowFeedScan,
        },
    });

    return NextResponse.json(updated);
}