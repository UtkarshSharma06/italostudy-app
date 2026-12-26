const key = (userId: string) => `italostudy_blocked_users_${userId}`;

/** People this student has blocked in the community chat, kept on the device. */
export function getBlockedUsers(userId?: string): string[] {
    if (!userId) return [];
    try {
        const ids = JSON.parse(localStorage.getItem(key(userId)) || '[]');
        return Array.isArray(ids) ? ids : [];
    } catch {
        return [];
    }
}

export function blockUser(userId: string, blockedId: string): string[] {
    const ids = [...new Set([...getBlockedUsers(userId), blockedId])];
    localStorage.setItem(key(userId), JSON.stringify(ids));
    return ids;
}

export function clearBlockedUsers(userId: string) {
    localStorage.removeItem(key(userId));
}
