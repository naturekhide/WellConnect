import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUserId } from "@/lib/get-user";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    var user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, username: true, email: true, image: true, createdAt: true },
    });

    if (!user) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    var checkIns = await prisma.moodEntry.count({ where: { userId } });
    var journalEntries = await prisma.journalEntry.count({ where: { userId } });
    var goals = await prisma.goal.count({ where: { userId } });

    return NextResponse.json({
        ...user,
        stats: { checkIns, journalEntries, goals },
    });
}

export async function PUT(request: NextRequest) {
    var userId = await getCurrentUserId(request);
    if (!userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    var body = await request.json();
    var { name, username, image } = body;

    if (username) {
        var existing = await prisma.user.findFirst({
            where: { username: username.trim(), NOT: { id: userId } },
        });
        if (existing) {
            return NextResponse.json({ error: "Username already taken" }, { status: 400 });
        }
    }

    var updated = await prisma.user.update({
        where: { id: userId },
        data: {
            name: name?.trim(),
            username: username?.trim(),
            ...(image !== undefined ? { image } : {}),
        },
        select: { id: true, name: true, username: true, email: true, image: true, createdAt: true },
    });

    var checkIns = await prisma.moodEntry.count({ where: { userId } });
    var journalEntries = await prisma.journalEntry.count({ where: { userId } });
    var goals = await prisma.goal.count({ where: { userId } });

    return NextResponse.json({
        ...updated,
        stats: { checkIns, journalEntries, goals },
    });
}