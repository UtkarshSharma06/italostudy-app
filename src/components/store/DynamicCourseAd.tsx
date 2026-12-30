import { usePlanProfile } from '@/hooks/usePlanAccess';
import { APP_UI, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { isDesk } from '@/desk/on';
import { CourseShelf } from '@/desk/widgets';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { GraduationCap, ChevronLeft, ChevronRight, Bell, CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Strip } from '@/app-ui/widgets';
import { useCurrency } from '@/hooks/useCurrency';
import { useAuth } from '@/lib/auth';
import { usePricing } from '@/context/PricingContext';
import { getPlanCourseEntitlement } from '@/hooks/useCourseAccess';
import { toast } from 'sonner';

/** Same logic as CourseDetail.tsx — a course is "coming soon" if
 *  launch_date is the literal string "coming soon" OR is a future date. */
function isComingSoon(launchDate?: string | null): boolean {
    if (!launchDate) return false;
    if (launchDate.toLowerCase() === 'coming soon') return true;
    const parsed = Date.parse(launchDate);
    return !isNaN(parsed) && new Date(launchDate) > new Date();
}

export const DynamicCourseAd = ({
    placementId,
    onStatusChange,
}: {
    placementId: string;
    onStatusChange?: (isActive: boolean) => void;
}) => {
    if (!PURCHASES_ENABLED) return null;

    const { formatPrice } = useCurrency();
    const navigate = useNavigate();
    const { user, profile } = useAuth() as any;
    const planProfile = usePlanProfile();
    const { config } = usePricing();
    const [enrolledCourseIds, setEnrolledCourseIds] = useState<Set<string>>(new Set());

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

    // Track which courses the user has already pre-registered for (locally)
    const [preRegistered, setPreRegistered] = useState<Record<string, boolean>>({});
    const [preRegistering, setPreRegistering] = useState<Record<string, boolean>>({});

    const { data: adCourses, isLoading } = useQuery({
        queryKey: ['course_ads', placementId],
        queryFn: async () => {
            // 1. Fetch active campaign for this placement
            const { data: campaign } = await (supabase as any)
                .from('course_ad_campaigns')
                .select('course_ids')
                .eq('placement_id', placementId)
                .eq('is_active', true)
                .maybeSingle();

            if (!campaign || !campaign.course_ids || campaign.course_ids.length === 0) return [];

            // 2. Fetch the actual courses — include launch_date so we know if they're coming soon
            const { data: courses } = await (supabase as any)
                .from('courses')
                .select('id, title, slug, thumbnail_url, price_eur, discount_price_eur, exam_model_id, launch_date')
                .in('id', campaign.course_ids)
                .eq('is_active', true);

            // 3. Re-order to match the order saved in the campaign
            if (courses) {
                return courses.sort(
                    (a: any, b: any) =>
                        campaign.course_ids.indexOf(a.id) - campaign.course_ids.indexOf(b.id)
                );
            }

            return [];
        },
        staleTime: 1000 * 60 * 30, // 30 minutes caching
    });

    // After courses load, check which ones the logged-in user has already pre-registered for
    useEffect(() => {
        if (!user || !adCourses || adCourses.length === 0) return;

        const comingSoonIds = adCourses
            .filter((c: any) => isComingSoon(c.launch_date))
            .map((c: any) => c.id);

        if (comingSoonIds.length > 0) {
            (supabase as any)
                .from('course_pre_registrations')
                .select('course_id')
                .eq('user_id', user.id)
                .in('course_id', comingSoonIds)
                .then(({ data }: any) => {
                    if (data) {
                        const map: Record<string, boolean> = {};
                        data.forEach((row: any) => { map[row.course_id] = true; });
                        setPreRegistered(map);
                    }
                });
        }

        const allCourseIds = adCourses.map((c: any) => c.id);
        (supabase as any)
            .from('course_enrollments')
            .select('course_id')
            .eq('user_id', user.id)
            .in('course_id', allCourseIds)
            .eq('status', 'active')
            .gt('expires_at', new Date().toISOString())
            .then(({ data }: any) => {
                if (data) {
                    setEnrolledCourseIds(new Set(data.map((r: any) => r.course_id)));
                }
            });
    }, [user, adCourses]);

    const updateScrollButtons = useCallback(() => {
        const el = scrollRef.current;
        if (!el) return;
        setCanScrollLeft(el.scrollLeft > 4);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }, []);

    useEffect(() => {
        if (!isLoading && onStatusChange) {
            onStatusChange(!!adCourses && adCourses.length > 0);
        }
    }, [adCourses, isLoading, onStatusChange]);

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
    }, [adCourses, updateScrollButtons]);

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

    const handlePreRegister = async (e: React.MouseEvent, courseId: string) => {
        e.stopPropagation(); // Don't navigate to the course page

        if (!user) {
            toast.error('Please sign in to pre-register.');
            navigate('/auth');
            return;
        }

        setPreRegistering(prev => ({ ...prev, [courseId]: true }));
        try {
            const { error } = await (supabase as any)
                .from('course_pre_registrations')
                .insert({ user_id: user.id, course_id: courseId });

            if (error) throw error;

            setPreRegistered(prev => ({ ...prev, [courseId]: true }));
            toast.success("You're pre-registered! We'll notify you with a discount when it launches. 🎉");
        } catch (e: any) {
            // Ignore duplicate key (user already pre-registered)
            if (e?.code === '23505') {
                setPreRegistered(prev => ({ ...prev, [courseId]: true }));
            } else {
                toast.error(e.message || 'Failed to pre-register. Please try again.');
            }
        } finally {
            setPreRegistering(prev => ({ ...prev, [courseId]: false }));
        }
    };

    if (isLoading) return null;
    if (!adCourses || adCourses.length === 0) return null;

    if (APP_UI) {
        return (
            <Strip wide title="Recommended courses" onAll={() => navigate('/courses')} cards={adCourses.map((course: any) => {
                const owned = enrolledCourseIds.has(course.id) || getPlanCourseEntitlement(planProfile, config, course.id).covered;
                const price = course.discount_price_eur > 0 && course.discount_price_eur < course.price_eur ? course.discount_price_eur : course.price_eur;
                return {
                    key: course.id, img: course.thumbnail_url, title: course.title, onClick: () => navigate(`/courses/${course.id}`),
                    sub: owned ? 'Yours' : isComingSoon(course.launch_date)
                        ? (preRegistered[course.id] ? 'You’re on the list' : <button type="button" className="au-link" disabled={preRegistering[course.id]} onClick={(e) => handlePreRegister(e, course.id)}>Tell me when it opens</button>)
                        : price != null ? formatPrice(price) : 'Free',
                };
            })} />
        );
    }

    if (!APP_UI && isDesk()) {
        return (
            <CourseShelf onAll={() => navigate('/courses')} items={adCourses.map((course: any) => {
                const owned = enrolledCourseIds.has(course.id) || getPlanCourseEntitlement(planProfile, config, course.id).covered;
                const soon = isComingSoon(course.launch_date);
                const price = course.discount_price_eur > 0 && course.discount_price_eur < course.price_eur ? course.discount_price_eur : course.price_eur;
                const open = () => navigate(`/courses/${course.id}`);
                return {
                    id: course.id, img: course.thumbnail_url, title: course.title, onOpen: open,
                    note: soon ? 'Coming soon' : owned ? 'Yours' : price != null ? formatPrice(price).replace(/[.,]00(?!\d)/, '') : 'Free',
                    act: owned ? 'Open' : soon ? (preRegistered[course.id] ? 'You’re on the list' : 'Tell me when it opens') : 'See the course',
                    onAct: !owned && soon ? (e: any) => handlePreRegister(e, course.id) : open,
                    busy: preRegistering[course.id], done: !owned && soon && preRegistered[course.id],
                };
            })} />
        );
    }

    const hasOverflow = canScrollLeft || canScrollRight;

    return (
        <div className="w-full min-w-0 mt-4 mb-4 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            {/* Section Header */}
            <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-6 h-6 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg flex items-center justify-center">
                        <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    </span>
                    Recommended Courses
                </h3>
                <div className="flex items-center gap-2">
                    {hasOverflow && (
                        <div className="hidden sm:flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => scrollByStep(-1)}
                                disabled={!canScrollLeft}
                                aria-label="Scroll courses left"
                                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors shadow-sm"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <button
                                type="button"
                                onClick={() => scrollByStep(1)}
                                disabled={!canScrollRight}
                                aria-label="Scroll courses right"
                                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700/60 flex items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors shadow-sm"
                            >
                                <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                    <button
                        onClick={() => navigate('/courses')}
                        className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest flex items-center gap-0.5 hover:opacity-70 transition-opacity"
                    >
                        View All <ChevronRight className="w-3 h-3" />
                    </button>
                </div>
            </div>

            {/* Card Strip */}
            <div className="bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl p-4 md:p-5 border-2 border-emerald-100/60 dark:border-emerald-800/30 relative">
                {canScrollLeft && (
                    <button
                        type="button"
                        onClick={() => scrollByStep(-1)}
                        aria-label="Scroll recommended courses left"
                        className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-800/95 border border-emerald-200 dark:border-emerald-700 shadow-lg items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-all"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </button>
                )}
                {canScrollRight && (
                    <button
                        type="button"
                        onClick={() => scrollByStep(1)}
                        aria-label="Scroll recommended courses right"
                        className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-800/95 border border-emerald-200 dark:border-emerald-700 shadow-lg items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white transition-all"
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
                    {adCourses.map((course: any) => {
                        const comingSoon = isComingSoon(course.launch_date);
                        const isOwned = enrolledCourseIds.has(course.id) || getPlanCourseEntitlement(planProfile, config, course.id).covered;
                        const alreadyPreRegistered = preRegistered[course.id];
                        const isRegistering = preRegistering[course.id];

                        // base price = price_eur (shown struck-through)
                        // discounted price = discount_price_eur (shown prominent)
                        const basePrice = course.price_eur;
                        const discountedPrice = course.discount_price_eur;
                        const hasDiscount = discountedPrice && discountedPrice < basePrice && discountedPrice > 0;
                        const displayPrice = hasDiscount ? discountedPrice : basePrice; // prominent price
                        const discountPct = hasDiscount ? Math.round(((basePrice - discountedPrice) / basePrice) * 100) : 0;

                        return (
                            <div
                                key={course.id}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        navigate(`/courses/${course.id}`);
                                    }
                                }}
                                onClick={() => navigate(`/courses/${course.id}`)}
                                className="min-w-[160px] w-[160px] snap-center bg-white dark:bg-slate-800 rounded-xl p-3 border-2 border-transparent hover:border-emerald-500 dark:hover:border-emerald-400 shadow-sm hover:shadow-xl transition-all group text-left shrink-0 flex flex-col cursor-pointer"
                            >
                                {/* Thumbnail */}
                                <div className="aspect-video rounded-lg bg-emerald-50 dark:bg-slate-700 mb-3 overflow-hidden relative">
                                    {course.thumbnail_url ? (
                                        <img
                                            src={course.thumbnail_url}
                                            alt={course.title}
                                            draggable={false}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            <GraduationCap className="w-8 h-8 text-emerald-300 dark:text-emerald-600" />
                                        </div>
                                    )}

                                    {/* Coming Soon badge overlaid on thumbnail */}
                                    {comingSoon && (
                                        <div className="absolute top-1.5 left-1.5">
                                            <span className="text-[9px] font-black bg-amber-400 text-amber-900 px-1.5 py-0.5 rounded-md uppercase tracking-wide leading-none">
                                                Coming Soon
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Title */}
                                <h4 className="font-bold text-slate-900 dark:text-slate-100 text-xs line-clamp-2 mb-2 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                    {course.title}
                                </h4>

                                {/* Bottom area — owned badge, price OR pre-register button */}
                                <div className="mt-auto">
                                    {isOwned ? (
                                        <div className="flex flex-col gap-1">
                                            <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                                Purchased
                                            </span>
                                            <span className="w-full inline-flex items-center justify-center gap-1 bg-[#5a4bda] text-white font-bold text-[10px] px-2 py-1.5 rounded-lg">
                                                Continue Learning
                                            </span>
                                        </div>
                                    ) : comingSoon ? (
                                        /* Pre-Register Button */
                                        alreadyPreRegistered ? (
                                            <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                                <span className="text-[10px] font-black">Pre-Registered!</span>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={(e) => handlePreRegister(e, course.id)}
                                                disabled={isRegistering}
                                                className="w-full flex items-center justify-center gap-1 bg-amber-400 hover:bg-amber-500 disabled:opacity-60 text-amber-900 font-black text-[10px] uppercase tracking-wide px-2 py-1.5 rounded-lg transition-all hover:scale-[1.03] active:scale-95"
                                            >
                                                {isRegistering ? (
                                                    <span className="w-3 h-3 border-2 border-amber-900/40 border-t-amber-900 rounded-full animate-spin" />
                                                ) : (
                                                    <Bell className="w-3 h-3 shrink-0" />
                                                )}
                                                {isRegistering ? 'Saving...' : 'Pre-Register'}
                                            </button>
                                        )
                                    ) : (
                                        /* Normal price display — discounted price prominent, base price struck through */
                                        <div className="flex flex-col gap-0.5">
                                            {displayPrice != null ? (
                                                <>
                                                    {/* Main (prominent) price */}
                                                    <div className="flex items-baseline gap-1.5 flex-wrap">
                                                        <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                                                            {formatPrice(displayPrice)}
                                                        </span>
                                                        {hasDiscount && (
                                                            <span className="text-[11px] font-bold text-slate-400 line-through">
                                                                {formatPrice(basePrice)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {/* Discount badge */}
                                                    {hasDiscount && (
                                                        <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 px-1.5 py-0.5 rounded-md self-start">
                                                            -{discountPct}% OFF
                                                        </span>
                                                    )}
                                                </>
                                            ) : (
                                                <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                                                    Free
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};
