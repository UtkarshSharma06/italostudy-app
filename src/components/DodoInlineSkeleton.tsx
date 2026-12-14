export function DodoInlineSkeleton() {
    return (
        <div
            className="absolute inset-0 z-10 flex flex-col justify-between bg-white rounded-2xl p-4 sm:p-5 select-none overflow-hidden"
            aria-busy="true"
            aria-label="Loading payment form"
        >
            <style>{`
                @keyframes dodoShimmerSweep {
                    0% { background-position: 200% 0; }
                    100% { background-position: -200% 0; }
                }
                .dodo-shimmer {
                    background: linear-gradient(90deg, #F1F5F9 25%, #F8FAFC 50%, #F1F5F9 75%);
                    background-size: 200% 100%;
                    animation: dodoShimmerSweep 1.5s infinite linear;
                }
                .dodo-shimmer-dark {
                    background: linear-gradient(90deg, #E2E8F0 25%, #F1F5F9 50%, #E2E8F0 75%);
                    background-size: 200% 100%;
                    animation: dodoShimmerSweep 1.5s infinite linear;
                }
            `}</style>

            <div className="space-y-4">
                {/* Express Wallet / GPay bar skeleton */}
                <div className="h-11 w-full rounded-xl dodo-shimmer-dark" />

                {/* Divider */}
                <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-slate-100" />
                    <div className="h-2.5 w-6 rounded-full dodo-shimmer" />
                    <div className="h-px flex-1 bg-slate-100" />
                </div>

                {/* Method tabs (Card / Wallets) */}
                <div className="grid grid-cols-2 gap-2.5">
                    <div className="h-11 rounded-xl border border-slate-200/80 p-2.5 flex items-center gap-2.5">
                        <div className="w-4 h-3 rounded-sm dodo-shimmer-dark shrink-0" />
                        <div className="h-3 w-12 rounded-full dodo-shimmer-dark" />
                    </div>
                    <div className="h-11 rounded-xl border border-slate-100 p-2.5 flex items-center gap-2.5">
                        <div className="w-4 h-3 rounded-sm dodo-shimmer shrink-0" />
                        <div className="h-3 w-14 rounded-full dodo-shimmer" />
                    </div>
                </div>

                {/* Card details group */}
                <div className="space-y-2 pt-1">
                    <div className="h-3 w-24 rounded-full dodo-shimmer" />
                    <div className="rounded-xl border border-slate-200/80 overflow-hidden divide-y divide-slate-100">
                        <div className="h-10 px-3 flex items-center justify-between">
                            <div className="h-3 w-36 rounded-full dodo-shimmer-dark" />
                            <div className="flex items-center gap-1.5">
                                <div className="h-3.5 w-6 rounded dodo-shimmer" />
                                <div className="h-3.5 w-6 rounded dodo-shimmer" />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 divide-x divide-slate-100">
                            <div className="h-10 px-3 flex items-center">
                                <div className="h-3 w-14 rounded-full dodo-shimmer" />
                            </div>
                            <div className="h-10 px-3 flex items-center">
                                <div className="h-3 w-10 rounded-full dodo-shimmer" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Pay CTA + encrypted footer skeleton */}
            <div className="space-y-2.5 pt-4">
                <div className="h-10 w-full rounded-xl dodo-shimmer-dark" />
                <div className="flex justify-center">
                    <div className="h-2.5 w-40 rounded-full dodo-shimmer" />
                </div>
            </div>
        </div>
    );
}
