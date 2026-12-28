import { prisma } from "./prisma";
import { sendPushNotification } from "./push";

const URGENT_KEYWORDS = [
    "kill myself", "suicide", "end my life", "want to die",
    "self harm", "hurt myself", "no reason to live",
];

export async function runCareMonitor(userId: string, content: string, source: "journal" | "feed" | "feed_anonymous") {
    var lower = content.toLowerCase();
    var isUrgent = URGENT_KEYWORDS.some((k) => lower.includes(k));

    if (isUrgent) {
        // Urgent path: no consent needed, immediate supportive push with emergency link
        await prisma.supportCheckIn.create({
            data: { userId, status: "pending", reason: "urgent" },
        });
        await sendPushNotification(
            userId,
            "We're here for you 🫂",
            "If you are in immediate danger or thinking of harming yourself, please open WellConnect Care now for emergency support.",
            { link: "/care?urgent=1" }
        );
        return;
    }

    // Pattern scan only if consented
    var consent = await prisma.careConsent.findUnique({ where: { userId } });
    if (!consent || !consent.allowPatternScan) return;

    if (source === "journal" && !consent.allowJournalScan) return;
    if ((source === "feed" || source === "feed_anonymous") && !consent.allowFeedScan) return;

    // Check 7-day low sentiment count
    var since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    var lowCount = await prisma.journalEntry.count({
        where: { userId, sentiment: "low", createdAt: { gte: since } },
    });

    if (lowCount >= 3) {
        var recentCheckIn = await prisma.supportCheckIn.findFirst({
            where: { userId, reason: "pattern_detected", createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
        });
        if (!recentCheckIn) {
            await prisma.supportCheckIn.create({
                data: { userId, status: "pending", reason: "pattern_detected" },
            });
            await sendPushNotification(
                userId,
                "Checking in on you 💚",
                "We've noticed a few heavy moments this week. Would you like some extra support?",
                { link: "/care" }
            );
        }
    }
}