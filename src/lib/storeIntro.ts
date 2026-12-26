import { PURCHASES_ENABLED } from '@/lib/nativeApp';

export const STORE_INTRO_SESSION_KEY = 'store_intro_seen_session_v1';

export interface StoreIntroOptions {
    target?: string | HTMLElement | null;
    onceKey?: string | null;
    storage?: 'local' | 'session';
    auto?: boolean;
    onVisit?: () => void;
}

export function clearStoreIntroSession() {
    if (typeof window === 'undefined') return;
    try {
        window.sessionStorage.removeItem(STORE_INTRO_SESSION_KEY);
    } catch {
        // Ignore storage access errors in restricted environments.
    }
}

export function openStoreIntro(options?: StoreIntroOptions): boolean {
    if (!PURCHASES_ENABLED) return false;
    if (typeof window === 'undefined') return false;

    const intro = (window as any).StoreIntro;
    if (intro && typeof intro.open === 'function') {
        intro.open({
            target: options?.target !== undefined ? options.target : '#store-sidebar-btn',
            storeUrl: 'https://store.italostudy.com',
            onceKey: options?.onceKey ?? null,
            storage: options?.storage ?? 'local',
            auto: options?.auto ?? false,
            onVisit: options?.onVisit,
        });
        return true;
    }

    // Never redirect/open a background popup tab on automatic triggers while the deferred script loads.
    if (options?.auto) return false;

    if (options?.onVisit) options.onVisit();
    else window.open('https://store.italostudy.com', '_blank', 'noopener,noreferrer');
    return false;
}

export function scheduleAutoStoreIntro(options: {
    enabled: boolean;
    target?: string | HTMLElement | null;
    delayMs?: number;
    onVisit?: () => void;
}): () => void {
    if (!PURCHASES_ENABLED || !options.enabled || typeof window === 'undefined') {
        return () => {};
    }

    try {
        if (window.sessionStorage.getItem(STORE_INTRO_SESSION_KEY)) {
            return () => {};
        }
    } catch {
        return () => {};
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const maxAttempts = 12;

    const tryOpen = () => {
        try {
            if (window.sessionStorage.getItem(STORE_INTRO_SESSION_KEY)) return;
        } catch {
            return;
        }

        const ready = openStoreIntro({
            target: options.target,
            onceKey: STORE_INTRO_SESSION_KEY,
            storage: 'session',
            auto: true,
            onVisit: options.onVisit,
        });

        if (!ready && attempts < maxAttempts) {
            attempts += 1;
            timer = setTimeout(tryOpen, 250);
        }
    };

    timer = setTimeout(tryOpen, options.delayMs ?? 900);

    return () => {
        if (timer) clearTimeout(timer);
    };
}
