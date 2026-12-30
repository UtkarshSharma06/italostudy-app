import { APP_UI } from '@/lib/nativeApp';
import { NoConnection } from '@/app-ui/speak';
import { Alone, AloneBtn } from '@/desk/alone';
import { isDesk } from '@/desk/on';
import { useEffect, useState } from 'react';

const SLOW_AFTER = 7000;

// The screen can be replaced by another copy of itself while the app moves from the login check to a page.
// The wait is counted across those copies.
let waitingSince = 0;
let lastSeen = 0;

/** Full-screen wait for data the page can't open without. Looks like the app's start screen. */
export function ConnectingScreen() {
    const [isSlow, setIsSlow] = useState(false);

    useEffect(() => {
        if (Date.now() - lastSeen > 1000) waitingSince = Date.now();
        const timer = setTimeout(() => setIsSlow(true), Math.max(0, waitingSince + SLOW_AFTER - Date.now()));
        return () => {
            clearTimeout(timer);
            lastSeen = Date.now();
        };
    }, []);

    if (isSlow && APP_UI) return <NoConnection />;
    if (isSlow && isDesk()) return <Alone title="We can’t connect" actions={<AloneBtn onClick={() => window.location.reload()}>Try again</AloneBtn>}>Check your internet, then try again.</Alone>;
    if (isSlow) {
        return (
            <div className="flex min-h-screen flex-col items-center justify-center bg-background px-8 text-center">
                <h1 className="text-xl font-bold text-foreground">Can't connect right now</h1>
                <p className="mt-2 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
                    Check your internet connection, then try again.
                </p>
                <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="mt-6 h-12 rounded-2xl bg-[#6b2fe0] px-8 text-[15px] font-semibold text-white active:opacity-90"
                >
                    Try again
                </button>
            </div>
        );
    }

    return (
        <div data-app-loading role="status" aria-label="Loading" className={`flex min-h-screen flex-col items-center justify-center bg-white ${APP_UI ? 'dark:bg-[#0e0b18]' : 'dark:bg-[#020617]'}`}>
            <img src="/app-logo.webp" alt="" width={150} height={106} className="dark:hidden" />
            <img src="/app-logo-dark.webp" alt="" width={150} height={106} className="hidden dark:block" />
            <span className="mt-8 h-1 w-24 overflow-hidden rounded-full bg-[#6b2fe0]/15">
                <span className="block h-full w-1/2 rounded-full bg-[#7a63ff] animate-app-loading motion-reduce:animate-none" />
            </span>
        </div>
    );
}
