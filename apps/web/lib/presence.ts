const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

export function isOnline(lastActiveAt: Date | null | undefined): boolean {
    if (!lastActiveAt) return false;
    return Date.now() - new Date(lastActiveAt).getTime() < ONLINE_THRESHOLD_MS;
}