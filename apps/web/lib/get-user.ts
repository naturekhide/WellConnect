import { auth } from "./auth";
import { getUserIdFromRequest } from "./mobile-auth";
import { prisma } from "@/lib/prisma";

export async function getCurrentUserId(request: Request): Promise<string | null> {
    // Try mobile Bearer token
    var mobileId = await getUserIdFromRequest(request);
    if (mobileId) {
        touchPresence(mobileId);
        return mobileId;
    }

    // Fall back to NextAuth session
    var session = await auth();
    if (session?.user) {
        var userId = (session.user as any).id;
        if (userId) touchPresence(userId);
        return userId;
    }

    return null;
}

// 👇 Fire-and-forget presence update
function touchPresence(userId: string) {
    prisma.user.update({
        where: { id: userId },
        data: { lastActiveAt: new Date() },
    }).catch(() => {
        // ignore errors so auth never fails because of presence
    });
}