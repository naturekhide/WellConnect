import { prisma } from "./prisma";
import { sendPushNotification } from "./push";
import { createNotification } from "./notifications";

const URGENT_KEYWORDS = [
    "kill myself",
    "suicide",
    "end my life",
    "want to die",
    "self harm",
    "self-harm",
    "hurt myself",
    "no reason to live",
    "don't want to live",
    "dont want to live",
];

function containsUrgent(text: string): boolean {
    var lower = text.toLowerCase();
    return URGENT_KEYWORDS.some(function (k) { return lower.includes(k); });
}

export function isUrgentContent(text: string): boolean {
    return containsUrgent(text);
}

export async function runCareMonitor(
    userId: string,
    content: string,
    source: "journal" | "feed" | "feed_anonymous"
) {
    if (!content || content.trim().length === 0) return;

    // ─── 1. URGENT PATH (no consent required) ───
    if (containsUrgent(content)) {
        var recentUrgent = await prisma.supportCheckIn.findFirst({
            where: {
                userId,
                reason: "urgent",
                createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
            },
        });

        if (recentUrgent) return;

        await prisma.supportCheckIn.create({
            data: {
                userId,
                status: "pending",
                reason: "urgent",
            },
        });

        var urgentTitle = "We're here for you 🫂";
        var urgentBody = "If you are in immediate danger or thinking of harming yourself, please open WellConnect Care now for emergency support.";

        await createNotification(userId, "system_support_urgent", urgentTitle, urgentBody, "/care?urgent=1");
        await sendPushNotification(userId, urgentTitle, urgentBody, { link: "/care?urgent=1" });
        return;
    }

    // ─── 2. PATTERN SCAN (consent required) ───
    var consent = await prisma.careConsent.findUnique({ where: { userId } });
    if (!consent || !consent.allowPatternScan) return;

    if (source === "journal" && !consent.allowJournalScan) return;
    if ((source === "feed" || source === "feed_anonymous") && !consent.allowFeedScan) return;

    var since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    var lowJournal = await prisma.journalEntry.count({
        where: { userId, sentiment: "low", createdAt: { gte: since } },
    });

    var lowFeed = await prisma.feedPost.count({
        where: { userId, sentiment: "low", createdAt: { gte: since }, deletedAt: null },
    });

    var lowTotal = lowJournal + lowFeed;

    if (lowTotal >= 3) {
        var recent = await prisma.supportCheckIn.findFirst({
            where: {
                userId,
                reason: "pattern_detected",
                createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
            },
        });

        if (!recent) {
            await prisma.supportCheckIn.create({
                data: {
                    userId,
                    status: "pending",
                    reason: "pattern_detected",
                },
            });

            var title = "Checking in on you 💚";
            var body = "We've noticed a few heavy moments this week. Would you like some extra support?";

            await createNotification(userId, "system_support_pattern", title, body, "/care");
            await sendPushNotification(userId, title, body, { link: "/care" });
        }
    }
}