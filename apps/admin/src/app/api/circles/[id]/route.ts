import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { logAdminAction } from "@/lib/admin-logger";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const { id } = await params;

        const circle = await prisma.circle.findUnique({
            where: { id },
            include: {
                creator: { select: { id: true, name: true, username: true } },
                _count: { select: { members: true, posts: true, messages: true } },
            },
        });

        if (!circle) {
            return NextResponse.json({ error: "Circle not found" }, { status: 404 });
        }

        return NextResponse.json(circle);
    } catch (error) {
        console.error("Failed to fetch circle:", error);
        return NextResponse.json({ error: "Failed to fetch circle" }, { status: 500 });
    }
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    try {
        const { id } = await params;
        const body = await request.json();
        const { name, emoji, description, isPrivate } = body;

        const existing = await prisma.circle.findUnique({
            where: { id },
            select: { name: true, emoji: true, description: true, isPrivate: true },
        });

        if (!existing) {
            return NextResponse.json({ error: "Circle not found" }, { status: 404 });
        }

        const updated = await prisma.circle.update({
            where: { id },
            data: {
                ...(name !== undefined && { name: name.trim() }),
                ...(emoji !== undefined && { emoji }),
                ...(description !== undefined && { description: description?.trim() || null }),
                ...(isPrivate !== undefined && { isPrivate }),
            },
        });

        const changes: string[] = [];
        if (name !== undefined && name.trim() !== existing.name)
            changes.push(`name: "${existing.name}" → "${name.trim()}"`);
        if (emoji !== undefined && emoji !== existing.emoji)
            changes.push(`emoji: "${existing.emoji}" → "${emoji}"`);
        if (isPrivate !== undefined && isPrivate !== existing.isPrivate)
            changes.push(`visibility: ${isPrivate ? "private" : "public"}`);
        if (description !== undefined && (description?.trim() || null) !== existing.description)
            changes.push(`description updated`);

        if (changes.length > 0) {
            await logAdminAction({
                action: "UPDATE_CIRCLE",
                targetId: id,
                details: `Edited circle "${updated.name}": ${changes.join(", ")}`,
            });
        }

        return NextResponse.json({ success: true, circle: updated });
    } catch (error) {
        console.error("Failed to update circle:", error);
        return NextResponse.json({ error: "Failed to update circle" }, { status: 500 });
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await requireAdmin(request);
    if (!auth.ok) return auth.response;

    // Only ADMIN or SUPER_ADMIN can delete circles
    if (auth.role !== "ADMIN" && auth.role !== "SUPER_ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const { id } = await params;

        const circle = await prisma.circle.findUnique({
            where: { id },
            select: { name: true },
        });

        if (!circle) {
            return NextResponse.json({ error: "Circle not found" }, { status: 404 });
        }

        await prisma.circle.delete({ where: { id } });

        await logAdminAction({
            action: "DELETE_CIRCLE",
            targetId: id,
            details: `Deleted circle: ${circle.name}`,
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Failed to delete circle:", error);
        return NextResponse.json({ error: "Failed to delete circle" }, { status: 500 });
    }
}