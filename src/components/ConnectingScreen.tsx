import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

/** Shown while the first data loads. Offers a retry when it takes too long, e.g. with no internet. */
export function ConnectingScreen() {
    const [isSlow, setIsSlow] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => setIsSlow(true), 7000);
        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-background px-8 text-center">
            {isSlow ? (
                <>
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
                </>
            ) : (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
            )}
        </div>
    );
}
