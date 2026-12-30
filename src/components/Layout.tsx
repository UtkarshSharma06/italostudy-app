import { ReactNode, Suspense, lazy } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
// Heavy modules lazy-loaded
const DoubtsterChat = lazy(() => import('@/pages/Chat'));
import { useState, useEffect, useCallback, createContext, useContext } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
const AuthModal = lazy(() => import('@/components/auth/AuthModal').then(m => ({ default: m.AuthModal })));
import { usePlanAccess } from '@/hooks/usePlanAccess';
const PremiumSuccessAnimation = lazy(() => import('./PremiumSuccessAnimation').then(m => ({ default: m.PremiumSuccessAnimation })));
import { openDoubtsterIntro } from '@/lib/doubtster';
import { scheduleAutoStoreIntro } from '@/lib/storeIntro';
import { usePurchasedBooks } from '@/hooks/usePurchasedBooks';
import { useLiveEdit } from '@/contexts/LiveEditContext';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { useSystemSettings } from '@/context/SystemSettingsContext';
import { MaintenanceOverlay } from './MaintenanceOverlay';

const AnnouncementBar = lazy(() => import('./AnnouncementBar'));
const SeatTrackerModal = lazy(() => import('./SeatTrackerModal').then(m => ({ default: m.SeatTrackerModal })));
import { MobileHeaderSkeleton, MobileBottomBarSkeleton } from './SkeletonLoader';
import { getSkeletonForPath } from '@/lib/skeletons';
import { DeskLoading, DeskSkeleton } from '@/desk/Skeleton';
import { loadFrame } from '@/desk/on';
const Frame = lazy(() => loadFrame());
const SupportWidget = lazy(() => import('./SupportWidget'));

export const LayoutContext = createContext(false);

interface LayoutProps {
    children: ReactNode;
    showFooter?: boolean;
    showHeader?: boolean;
    subNavigation?: React.ReactNode;
    variant?: 'dashboard';
    isLoading?: boolean;
}

export default function Layout({
    children,
    showFooter = true,
    showHeader = true,
    subNavigation,
    variant = 'dashboard',
    isLoading = false
}: LayoutProps) {
    const isInsideLayout = useContext(LayoutContext);
    
    if (isInsideLayout) {
        return <>{children}</>;
    }

    const { user, signOut, profile, loading: authLoading } = useAuth() as any;
    const { isEditMode } = useLiveEdit();
    const { books: purchasedBooks } = usePurchasedBooks();
    const { activeExam, setActiveExam, allExams } = useExam();
    const isImat = activeExam?.id?.includes('imat');
    const navigate = useNavigate();
    const location = useLocation();
    const isAdminPath = location.pathname.startsWith('/admin') || location.pathname.startsWith('/store-admin');
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [isTrackerModalOpen, setIsTrackerModalOpen] = useState(false);
    const [isMobile, setIsMobile] = useState<boolean | null>(() => {
        // Initial detection based on user agent or window width as fallback
        if (typeof window !== 'undefined') {
            return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth <= 768;
        }
        return null;
    });
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('sidebar_collapsed');
            if (saved !== null) {
                return saved === 'true';
            }
            return false; // The menu starts open; the student's own choice is remembered
        }
        return false;
    });

    const handleToggleSidebar = (collapsed: boolean) => {
        setIsSidebarCollapsed(collapsed);
        try {
            localStorage.setItem('sidebar_collapsed', collapsed ? 'true' : 'false');
        } catch {}
    };
    const { shouldBlockAccess, isExplorer, plan, isSubscriptionExpired, hasPremiumAccess, isGlobal, isElite, isGlobalPlus } = usePlanAccess();
    const { openPricingModal } = usePricing();
    const [showPremiumAnimation, setShowPremiumAnimation] = useState(false);
    const { isPageEnabled, getMaintenanceMessage } = usePageVisibility();
    const [isBypassed, setIsBypassed] = useState(false);


    useEffect(() => {
        const checkPlatform = async () => {
            try {
                const { Device } = await import('@capacitor/device');
                const info = await Device.getInfo();
                // Strictly Native App detection - but DON'T overwrite if already true from window check
                if (info.platform === 'android' || info.platform === 'ios') {
                    setIsMobile(true);
                }
            } catch (e) {
                // Keep the default detection
            }
        };
        checkPlatform();
    }, []);

    // ────────────────────────────────────────────────────────────────────────
    // SCROLL RECOVERY MECHANISM (Refined)
    // Runs once on mount and on location changes to unlock body scroll
    // ────────────────────────────────────────────────────────────────────────
    useEffect(() => {
        const recoverScroll = () => {
            const hasOpenDialog = document.querySelector('[role="dialog"]') || 
                                 document.querySelector('[data-state="open"]') ||
                                 document.body.classList.contains('radix-scroll-lock');
            
            if (!hasOpenDialog) {
                document.body.style.overflow = '';
                document.body.style.pointerEvents = '';
                document.documentElement.style.overflow = '';
            }
        };

        recoverScroll();
        window.addEventListener('resize', recoverScroll);
        return () => window.removeEventListener('resize', recoverScroll);
    }, [location.pathname]);

    const handleExamSwitch = async (exam: any) => {
        await setActiveExam(exam.id);
        navigate('/dashboard');
    };

    const handleSignOut = async () => {
        await signOut();
        navigate('/');
    };

    const handleNavClick = (path: string) => {
        if (path.startsWith('http') || path === '/store' || path === '/blog' || path === '/resources' || path === '/exams') {
            let url = path;
            if (path === '/store') url = 'https://store.italostudy.com';
            else if (path === '/blog') url = 'https://italostudy.com/blog';
            else if (path === '/resources') url = 'https://italostudy.com/resources';
            else if (path === '/exams') url = 'https://italostudy.com/exams';
            
            window.open(url, '_blank', 'noopener,noreferrer');
        } else {
            navigate(path);
        }
    };

    const fetchGlobalUnread = useCallback(async () => {
        if (!user) return;
        try {
            const { data, error } = await supabase.rpc('has_unread_messages', { p_user_id: user.id });
            if (error) throw error;
            setHasUnreadCommunityMessages(!!data);
        } catch (err) {
            console.error('Error fetching global unread:', err);
        }
    }, [user]);

    const [hasUnreadCommunityMessages, setHasUnreadCommunityMessages] = useState(false);
    const isDoubtsterRoute = location.pathname.toLowerCase().startsWith('/doubtster');
    const [hasLoadedDoubtster, setHasLoadedDoubtster] = useState(false);

    useEffect(() => {
        if (isDoubtsterRoute && !hasLoadedDoubtster) {
            setHasLoadedDoubtster(true);
        }
    }, [isDoubtsterRoute, hasLoadedDoubtster]);

    const { getSetting } = useSystemSettings();

    const enableCommunity = getSetting('enable_community') !== false; // default true

    useEffect(() => {
        if (!user) return;
        fetchGlobalUnread();

        const messageSub = supabase
            .channel('global-chat-notifications')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'community_messages' }, () => fetchGlobalUnread())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'community_read_status', filter: `user_id=eq.${user.id}` }, () => fetchGlobalUnread())
            .subscribe();

        // Listen for premium upgrade success event (from payment completion OR profile_changes in auth.tsx)
        const handlePremiumUpgrade = () => {
            setShowPremiumAnimation(true);
        };
        window.addEventListener('premium-upgrade-success', handlePremiumUpgrade);

        return () => {
            supabase.removeChannel(messageSub);
            window.removeEventListener('premium-upgrade-success', handlePremiumUpgrade);
        };
    }, [user, fetchGlobalUnread, activeExam?.id]);

    const isAdmin = profile?.role === 'admin' || profile?.role === 'sub_admin';

    // Global Page Visibility Enforcement (for public/unprotected routes)
    // Only enforced if not already handled by ProtectedRoute (which is most dashboard pages)
    // but useful for landing pages, syllabus, etc.
    const isProtectedPath = ['/dashboard', '/community', '/subjects', '/practice', '/mock-exams', '/analytics', '/history', '/settings', '/learning'].some(p => location.pathname.startsWith(p));
    const hasOnboarded = isAdmin || Boolean(
        profile?.selected_exam &&
        profile?.selected_plan &&
        profile?.phone_number &&
        profile?.study_hours
    );
    const canShowPage = isProtectedPath || isPageEnabled(location.pathname) || isBypassed;

    useEffect(() => {
        return scheduleAutoStoreIntro({
            enabled: Boolean(!isLoading && !isAdminPath && user && profile && hasOnboarded && !shouldBlockAccess && canShowPage),
            target: isMobile ? null : '#store-sidebar-btn',
            delayMs: 900,
        });
    }, [isLoading, isAdminPath, user?.id, profile?.id, hasOnboarded, shouldBlockAccess, canShowPage, isMobile]);
    
    if (!canShowPage) {
        return (
            <MaintenanceOverlay 
                message={getMaintenanceMessage(location.pathname)} 
                pageName={location.pathname.split('/')[1]?.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ')} 
                showAdminBypass={isAdmin}
                onBypass={() => setIsBypassed(true)}
            />
        );
    }


    const displayName = profile?.display_name || profile?.full_name?.split(' ')[0] || user?.user_metadata?.full_name?.split(' ')[0] || 'Student';

    return (
        <LayoutContext.Provider value={true}>
            {/* MOBILE APP RENDER */}
            {isMobile ? (
                <div className={cn(
                    "flex flex-col bg-background font-sans overflow-x-hidden",
                    location.pathname.startsWith('/community') ? "h-screen overflow-hidden" : "min-h-screen"
                )}>
                    {/* Global Announcement System for Mobile Web */}
                    <Suspense fallback={null}>
                        <AnnouncementBar />
                    </Suspense>

                    {isLoading && <MobileHeaderSkeleton />}
                    
                    <main className="flex-1 relative">
                        {isLoading ? (
                            <div className="p-4">
                                {getSkeletonForPath(location.pathname)}
                            </div>
                        ) : (
                            children
                        )}
                    </main>

                    {isLoading && <MobileBottomBarSkeleton />}

                    
                    <Suspense fallback={null}>
                        <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
                    </Suspense>
                </div>
            ) : (
                <>
                    <Suspense fallback={<DeskSkeleton />}>
                        <Frame
                            bare={!showHeader || isAdminPath || isEditMode}
                            announcement={!isAdminPath && <Suspense fallback={null}><AnnouncementBar /></Suspense>}
                            exam={activeExam}
                            exams={(Object.values(allExams) as any[]).sort((a, b) => (a.isSoon === b.isSoon ? 0 : a.isSoon ? 1 : -1))}
                            onExam={handleExamSwitch}
                            onNav={handleNavClick}
                            onDoubtster={() => openDoubtsterIntro()}
                            onSlots={() => setIsTrackerModalOpen(true)}
                            onSignOut={handleSignOut}
                            onPlans={!authLoading && Boolean(profile) && !isGlobalPlus ? openPricingModal : undefined}
                            plansLabel={isExplorer ? 'See plans' : 'Get Plus'}
                            planName={isGlobalPlus ? 'Global Plus' : hasPremiumAccess ? 'Global' : isSubscriptionExpired && !isExplorer ? 'Plan ended' : 'Free plan'}
                            person={{ name: profile?.full_name || displayName, avatar: profile?.avatar_url }}
                            isAdmin={isAdmin}
                            community={enableCommunity}
                            unread={hasUnreadCommunityMessages}
                            apply={isPageEnabled('/apply-university')}
                            storeCount={purchasedBooks.length}
                            collapsed={isSidebarCollapsed}
                            onCollapse={handleToggleSidebar}
                        >
                            {hasLoadedDoubtster && (
                                <div className={cn("w-full h-full", isDoubtsterRoute ? "block" : "hidden")}>
                                    <Suspense fallback={null}><DoubtsterChat /></Suspense>
                                </div>
                            )}
                            <div className={isDoubtsterRoute ? "hidden" : "contents"}>
                                <Suspense fallback={<DeskLoading />}>{isLoading ? <DeskLoading /> : children}</Suspense>
                            </div>
                        </Frame>
                    </Suspense>
                    <Suspense fallback={null}>
                        <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
                    </Suspense>
                    <Suspense fallback={null}>
                        <PremiumSuccessAnimation show={showPremiumAnimation} onComplete={() => setShowPremiumAnimation(false)} />
                    </Suspense>
                    <Suspense fallback={null}>
                        <SeatTrackerModal
                            isOpen={isTrackerModalOpen}
                            onClose={() => setIsTrackerModalOpen(false)}
                            isGlobal={isGlobal || isElite}
                            isExpired={isSubscriptionExpired}
                        />
                    </Suspense>
                    {!isAdminPath && !location.pathname.startsWith('/community') && (
                        <Suspense fallback={null}><SupportWidget /></Suspense>
                    )}
                </>
            )}
        </LayoutContext.Provider>
    );
}