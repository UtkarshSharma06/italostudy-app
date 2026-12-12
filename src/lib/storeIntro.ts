export function openStoreIntro(options?: {
    target?: string | HTMLElement | null;
    onceKey?: string | null;
    onVisit?: () => void;
}) {
    if (typeof window === 'undefined') return;

    const intro = (window as any).StoreIntro;
    if (intro && typeof intro.open === 'function') {
        intro.open({
            target: options?.target ?? '#store-sidebar-btn',
            storeUrl: 'https://store.italostudy.com',
            onceKey: options?.onceKey ?? null,
            onVisit: options?.onVisit,
        });
    } else {
        if (options?.onVisit) options.onVisit();
        else window.open('https://store.italostudy.com', '_blank', 'noopener,noreferrer');
    }
}
