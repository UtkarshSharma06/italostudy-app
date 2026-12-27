import { APP_UI, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Strip } from '@/app-ui/widgets';
import { useCurrency } from '@/hooks/useCurrency';

export const DynamicStoreAd = ({ placementId, onStatusChange }: { placementId: string, onStatusChange?: (isActive: boolean) => void }) => {
    if (!PURCHASES_ENABLED) return null;

    const { formatPrice } = useCurrency();
    const scrollRef = useRef<HTMLDivElement>(null);
    const dragStateRef = useRef<{ isDown: boolean; startX: number; scrollLeft: number; dragged: boolean }>({
        isDown: false,
        startX: 0,
        scrollLeft: 0,
        dragged: false,
    });
    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);
    const [isDragging, setIsDragging] = useState(false);

    const { data: adProducts, isLoading } = useQuery({
        queryKey: ['store_ads', placementId],
        queryFn: async () => {
            // 1. Fetch active campaign for this placement
            const { data: campaign } = await (supabase as any)
                .from('store_ad_campaigns')
                .select('product_ids')
                .eq('placement_id', placementId)
                .eq('is_active', true)
                .maybeSingle();

            if (!campaign || !campaign.product_ids || campaign.product_ids.length === 0) return [];

            // 2. Fetch the actual products
            const { data: products } = await (supabase as any)
                .from('store_products')
                .select('id, title, slug, price, discount_price, images')
                .in('id', campaign.product_ids);

            // 3. Re-order products to match the array order in the campaign
            if (products) {
                return products.sort((a: any, b: any) => 
                    campaign.product_ids.indexOf(a.id) - campaign.product_ids.indexOf(b.id)
                );
            }

            return [];
        },
        staleTime: 1000 * 60 * 30, // 30 minutes caching (zero performance impact)
    });

    const updateScrollButtons = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 4);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }, []);

    useEffect(() => {
        if (!isLoading && onStatusChange) {
            onStatusChange(!!adProducts && adProducts.length > 0);
        }
    }, [adProducts, isLoading, onStatusChange]);

    useEffect(() => {
        const el = scrollRef.current;
        if (!el) return;
        updateScrollButtons();
        const ro = new ResizeObserver(updateScrollButtons);
        ro.observe(el);
        window.addEventListener('resize', updateScrollButtons);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', updateScrollButtons);
        };
    }, [adProducts, updateScrollButtons]);

    const scrollByStep = (direction: -1 | 1) => {
        const el = scrollRef.current;
        if (!el) return;
        const step = Math.max(320, Math.round(el.clientWidth * 0.72));
        el.scrollBy({ left: direction * step, behavior: 'smooth' });
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.button !== 0 || !scrollRef.current) return;
        dragStateRef.current = {
            isDown: true,
            startX: e.pageX - scrollRef.current.offsetLeft,
            scrollLeft: scrollRef.current.scrollLeft,
            dragged: false,
        };
        setIsDragging(true);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const st = dragStateRef.current;
        if (!st.isDown || !scrollRef.current) return;
        const x = e.pageX - scrollRef.current.offsetLeft;
        const delta = x - st.startX;
        if (Math.abs(delta) > 5) {
            st.dragged = true;
            e.preventDefault();
        }
        scrollRef.current.scrollLeft = st.scrollLeft - delta * 1.15;
    };

    const stopDragging = () => {
        dragStateRef.current.isDown = false;
        setIsDragging(false);
        setTimeout(() => {
            dragStateRef.current.dragged = false;
        }, 50);
    };

    if (isLoading) return null; // Or a subtle skeleton if preferred, but invisible is cleaner
    if (!adProducts || adProducts.length === 0) return null;

    if (APP_UI) {
        return (
            <Strip title="Recommended for you" onAll={() => window.open('https://store.italostudy.com', '_blank', 'noopener,noreferrer')}
                cards={adProducts.map((p: any) => ({ key: p.id, img: p.images?.[0], title: p.title, sub: formatPrice(p.price), href: `https://store.italostudy.com/${p.slug}` }))} />
        );
    }

    const hasOverflow = canScrollLeft || canScrollRight;

    return (
        <div className="w-full min-w-0 mt-4 mb-4 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            <div className="bg-indigo-50/50 dark:bg-indigo-950/30 rounded-2xl p-4 md:p-5 border-2 border-indigo-100/50 dark:border-indigo-800/30 relative">
                <div className="flex items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg font-black text-indigo-900 dark:text-indigo-300 flex items-center gap-2">
                        <ShoppingBag className="w-5 h-5 text-indigo-500" /> Recommended For You
                    </h3>
                    {hasOverflow && (
                        <div className="hidden sm:flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => scrollByStep(-1)}
                                disabled={!canScrollLeft}
                                aria-label="Scroll left"
                                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-700/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 disabled:opacity-35 disabled:pointer-events-none transition-colors shadow-sm"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                onClick={() => scrollByStep(1)}
                                disabled={!canScrollRight}
                                aria-label="Scroll right"
                                className="w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-700/60 flex items-center justify-center text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 disabled:opacity-35 disabled:pointer-events-none transition-colors shadow-sm"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    )}
                </div>

                {/* Horizontal scrolling slider with desktop nav buttons & drag-to-scroll */}
                <div className="relative group/strip">
                    {canScrollLeft && (
                        <button
                            type="button"
                            onClick={() => scrollByStep(-1)}
                            aria-label="Scroll recommendations left"
                            className="hidden md:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-800/95 border border-indigo-200 dark:border-indigo-700 shadow-lg items-center justify-center text-indigo-700 dark:text-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>
                    )}

                    {canScrollRight && (
                        <button
                            type="button"
                            onClick={() => scrollByStep(1)}
                            aria-label="Scroll recommendations right"
                            className="hidden md:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-800/95 border border-indigo-200 dark:border-indigo-700 shadow-lg items-center justify-center text-indigo-700 dark:text-indigo-200 hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                    )}

                    <div
                        ref={scrollRef}
                        onScroll={updateScrollButtons}
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={stopDragging}
                        onMouseLeave={stopDragging}
                        onClickCapture={(e) => {
                            if (dragStateRef.current.dragged) {
                                e.preventDefault();
                                e.stopPropagation();
                            }
                        }}
                        className={`flex overflow-x-auto gap-3 pb-2 no-scrollbar select-none ${
                            isDragging ? 'cursor-grabbing snap-none' : hasOverflow ? 'cursor-grab snap-x' : ''
                        }`}
                    >
                        {adProducts.map(p => (
                            <a 
                                key={p.id}
                                href={`https://store.italostudy.com/${p.slug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                draggable={false}
                                className="min-w-[160px] w-[160px] snap-start bg-white dark:bg-slate-800 rounded-xl p-3 border-2 border-transparent hover:border-indigo-500 dark:hover:border-indigo-400 shadow-sm hover:shadow-xl transition-all group flex flex-col shrink-0"
                            >
                                <div className="aspect-square rounded-lg bg-slate-50 dark:bg-slate-700 mb-3 overflow-hidden relative">
                                    {p.images?.[0] && (
                                        <img
                                            src={p.images[0]}
                                            alt={p.title}
                                            draggable={false}
                                            className="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-500"
                                        />
                                    )}
                                </div>
                                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs line-clamp-2 mb-2 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{p.title}</h4>
                                <div className="flex flex-wrap items-baseline gap-1.5 mt-auto">
                                    <span className="text-base font-black text-indigo-600 dark:text-indigo-400">{formatPrice(p.price)}</span>
                                    {p.discount_price && p.discount_price > p.price && (
                                        <>
                                            <span className="text-xs font-bold text-slate-400 line-through">{formatPrice(p.discount_price)}</span>
                                            <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-1.5 py-0.5 rounded-md ml-auto">
                                                -{Math.round(((p.discount_price - p.price) / p.discount_price) * 100)}%
                                            </span>
                                        </>
                                    )}
                                </div>
                            </a>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};
