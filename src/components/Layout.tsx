import { ReactNode, Suspense, lazy } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import {
    Infinity,
    LayoutDashboard,
    BookOpen,
    Clock,
    LogOut,
    Brain,
    Menu,
    X,
    Globe,
    BarChart3,
    ChevronDown,
    Award,
    Bell,
    Settings,
    User,
    Play,
    Loader2,
    MessageCircle,
    Users,
    FlaskConical,
    Bookmark,
    Hash,
    FileText,
    Smartphone,
    ShieldCheck,
    Crown,
    Sun,
    Moon,
    Book,
    Pencil,
    ShoppingBag,
    Bug,
    Radar,
    GraduationCap,
    Flame,
    Target,
    ChevronsLeft,
    ChevronsRight,
    TrendingUp,
    Trophy,
    ChevronRight,
    Newspaper
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
// Heavy modules lazy-loaded
const NotificationDropdown = lazy(() => import('./NotificationDropdown'));
const DoubtsterChat = lazy(() => import('@/pages/Chat'));
import { useState, useEffect, useCallback, createContext, useContext, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { motion, AnimatePresence } from 'framer-motion';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
const FeedbackDialog = lazy(() => import('./FeedbackDialog').then(m => ({ default: m.FeedbackDialog })));
const AuthModal = lazy(() => import('@/components/auth/AuthModal').then(m => ({ default: m.AuthModal })));
import { usePlanAccess } from '@/hooks/usePlanAccess';
const PremiumSuccessAnimation = lazy(() => import('./PremiumSuccessAnimation').then(m => ({ default: m.PremiumSuccessAnimation })));
import { useToast } from '@/hooks/use-toast';
import { getOptimizedImageUrl } from '@/lib/image-optimizer';
import { openDoubtsterIntro } from '@/lib/doubtster';
import { scheduleAutoStoreIntro } from '@/lib/storeIntro';
import { usePurchasedBooks } from '@/hooks/usePurchasedBooks';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { useLiveEdit } from '@/contexts/LiveEditContext';
import { usePageVisibility } from '@/hooks/usePageVisibility';
import { useSystemSettings } from '@/context/SystemSettingsContext';
import { useGamification } from '@/hooks/useGamification';
import { MaintenanceOverlay } from './MaintenanceOverlay';
import Footer from './Footer';

const AnnouncementBar = lazy(() => import('./AnnouncementBar'));
const SeatTrackerModal = lazy(() => import('./SeatTrackerModal').then(m => ({ default: m.SeatTrackerModal })));
import { SidebarSkeleton, HeaderSkeleton, MobileHeaderSkeleton, MobileBottomBarSkeleton } from './SkeletonLoader';
import { getSkeletonForPath } from '@/lib/skeletons';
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
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [syncTarget, setSyncTarget] = useState("");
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
            return true; // Default to collapsed on app.italostudy.com
        }
        return true;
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
    const { toast } = useToast();
    const { theme, setTheme } = useTheme();
    const [hasError, setHasError] = useState(false);
    const { isPageEnabled, getMaintenanceMessage } = usePageVisibility();
    const [isBypassed, setIsBypassed] = useState(false);
    const gamification = useGamification(user?.id);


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
        setIsSyncing(true);
        setSyncTarget(exam.name);
        // Wait for the animation/simulation feel plus the actual DB update
        await setActiveExam(exam.id);
        setTimeout(() => {
            navigate('/dashboard');
            setIsSyncing(false);
        }, 1200);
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
    const doubtsterItemRef = useRef<HTMLButtonElement>(null);
    const isDoubtsterRoute = location.pathname.toLowerCase().startsWith('/doubtster');
    const [hasLoadedDoubtster, setHasLoadedDoubtster] = useState(false);

    useEffect(() => {
        if (isDoubtsterRoute && !hasLoadedDoubtster) {
            setHasLoadedDoubtster(true);
        }
    }, [isDoubtsterRoute, hasLoadedDoubtster]);

    const { getSetting } = useSystemSettings();

    // Auto-scroll sidebar to Doubtster when on /Doubtster
    useEffect(() => {
        if (isDoubtsterRoute && doubtsterItemRef.current) {
            doubtsterItemRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [isDoubtsterRoute]);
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


    const mainNav = [
        { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { label: 'Courses', path: '/courses', icon: GraduationCap },
        { label: 'Subjects', path: '/subjects', icon: BookOpen },
        { label: 'Practice', path: '/practice', icon: Pencil },
        { label: 'Notes & PDFs', path: '/notes', icon: FileText },
        { label: 'Mock Tests', path: '/mock-exams', icon: Target },
        { label: 'Resources', path: '/resources', icon: FileText },
        {
            label: 'Book Store',
            path: '/bookstore',
            icon: ShoppingBag,
            badge: purchasedBooks.length > 0 ? `${purchasedBooks.length} OWNED` : '20% OFF',
            isStore: true,
        },
        { 
            label: 'Doubtster', 
            path: '/Doubtster', 
            icon: Brain,
            customIcon: '/doubtster-icon.svg',
            badge: 'COMING SOON',
            isPartner: true 
        },
    ];

    const trackNav = [
        { label: 'Analytics', path: '/analytics', icon: BarChart3 },
        { label: 'History', path: '/history', icon: Clock },
        { label: 'Saved', path: '/bookmarks', icon: Bookmark },
    ];

    const exploreNav = [
        { label: 'Blog', path: '/blog', icon: Newspaper },
    ];

    const allNavItems = [
        ...mainNav, 
        ...trackNav, 
        ...exploreNav,
        { label: 'Doubtster', path: '/doubtster', icon: Brain },
        { label: 'Doubtster', path: '/Doubtster', icon: Brain },
        { label: 'Community', path: '/community', icon: MessageCircle },
        { label: 'Settings', path: '/settings', icon: Settings },
    ];

    const displayName = profile?.display_name || profile?.full_name?.split(' ')[0] || user?.user_metadata?.full_name?.split(' ')[0] || 'Student';

    const showDesktopSidebar =
        !isMobile &&
        variant === 'dashboard' &&
        showHeader &&
        !isAdminPath &&
        !isEditMode &&
        !location.pathname.startsWith('/community');
    const sidebarWidth = isSidebarCollapsed ? 65 : 244;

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
                <div className={cn(
                    "bg-slate-50 dark:bg-slate-950 transition-colors duration-300 flex font-sans selection:bg-indigo-100 selection:text-indigo-900 relative",
                    (location.pathname.startsWith('/community') || isLoading) ? "h-screen overflow-hidden" : "min-h-screen"
                )}>

                    {/* Smooth Apple-style Synchronized Desktop Sidebar */}
                    {showDesktopSidebar && (
                        <aside
                            style={{
                                width: sidebarWidth,
                                transition: 'width 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                                willChange: 'width',
                            }}
                            className="fixed left-0 top-0 bottom-0 z-[120] bg-[#fdfdfd] dark:bg-slate-950 border-r border-slate-200 dark:border-slate-800 shadow-[6px_0_24px_rgba(0,0,0,0.03)] flex flex-col pt-5 group"
                        >
                            {/* Header: Logo and Toggle */}
                            <div className="flex items-center justify-between px-4 mb-6 shrink-0 relative h-9">
                                <Link to="/" className="relative flex items-center h-8 w-full overflow-hidden">
                                    <img
                                        src={theme === 'dark' ? "/logo-dark-full.webp" : "/logo.webp"}
                                        alt="logo"
                                        className={cn(
                                            "h-7 object-contain origin-left transition-opacity duration-200",
                                            isSidebarCollapsed ? "opacity-0 pointer-events-none" : "opacity-100"
                                        )}
                                    />
                                    <img
                                        src={theme === 'dark' ? "/logo-dark-compact.webp" : "/sidebar-logo.webp"}
                                        alt="logo"
                                        className={cn(
                                            "h-10 w-10 object-contain absolute left-0 transition-opacity duration-200",
                                            isSidebarCollapsed ? "opacity-100" : "opacity-0 pointer-events-none"
                                        )}
                                    />
                                </Link>
                                {!isSidebarCollapsed && (
                                    <button 
                                        onClick={() => handleToggleSidebar(true)}
                                        className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-slate-500 transition-colors shrink-0 cursor-pointer"
                                        title="Collapse sidebar"
                                    >
                                        <ChevronsLeft size={14} />
                                    </button>
                                )}
                                {isSidebarCollapsed && (
                                    <button 
                                        onClick={() => handleToggleSidebar(false)}
                                        className="absolute -right-3 top-1.5 w-6 h-6 rounded-full bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center text-white shadow-md z-[130] hover:scale-110 transition-transform duration-150 cursor-pointer"
                                        title="Open sidebar"
                                    >
                                        <ChevronRight size={14} />
                                    </button>
                                )}
                            </div>

                            {isLoading ? (
                                <SidebarSkeleton />
                            ) : (
                                <div className={cn(
                                    "flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide flex flex-col gap-4 pb-8",
                                    isSidebarCollapsed ? "px-2.5" : "px-3.5"
                                )}>
                                    {/* Profile Card */}
                                    {!isSidebarCollapsed ? (
                                        <div className="p-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl shadow-xs flex flex-col gap-2.5 shrink-0">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
                                                    {profile?.avatar_url ? (
                                                        <img src={getOptimizedImageUrl(profile.avatar_url, 80, 80)} alt="avatar" className="w-full h-full object-cover" />
                                                    ) : (
                                                        <span>{(displayName || 'D').charAt(0).toUpperCase()}</span>
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px] leading-tight">{displayName.split(' ')[0]}</h4>
                                                        {hasPremiumAccess ? (
                                                            <span className="flex items-center gap-0.5 bg-gradient-to-r from-amber-200 to-yellow-400 text-yellow-900 text-[7px] font-black px-1 py-[1px] rounded uppercase tracking-widest shadow-xs shrink-0">
                                                                <Crown size={8} className="shrink-0" />
                                                                GLOBAL
                                                            </span>
                                                        ) : (
                                                            <ShieldCheck size={13} className="text-blue-500 fill-blue-500/20 shrink-0" />
                                                        )}
                                                    </div>
                                                    <p className="text-[10px] text-slate-400 font-medium leading-tight">Level {gamification.level} Student</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between text-[9px] font-semibold text-slate-600 dark:text-slate-300">
                                                <div className="flex items-center gap-1">
                                                    <Flame size={11} className="text-amber-500 fill-amber-500" />
                                                    <span>{gamification.xp} XP</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <span className="text-yellow-500">⭐</span>
                                                    <span>{gamification.stars} Stars</span>
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <span className="text-orange-500">⚡</span>
                                                    <span>{gamification.streak} day streak</span>
                                                </div>
                                            </div>
                                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1 rounded-full overflow-hidden">
                                                <div className="bg-indigo-500 h-full transition-all duration-1000 ease-out" style={{ width: `${gamification.progressPercent}%` }} />
                                            </div>
                                            <div className="flex justify-between items-center text-[9px] text-slate-400 font-medium">
                                                <p>Level {gamification.level}</p>
                                                <p>Next: {gamification.nextLevelTotalXp || 100} XP</p>
                                            </div>
                                        </div>
                                    ) : (
                                        <div 
                                            className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center overflow-hidden mx-auto shrink-0 cursor-pointer shadow-xs hover:ring-2 hover:ring-indigo-500 transition-all" 
                                            onClick={() => handleToggleSidebar(false)}
                                            title="Open sidebar"
                                        >
                                            {profile?.avatar_url ? (
                                                <img src={getOptimizedImageUrl(profile.avatar_url, 80, 80)} alt="avatar" className="w-full h-full object-cover" />
                                            ) : (
                                                <span>{(displayName || 'D').charAt(0).toUpperCase()}</span>
                                            )}
                                        </div>
                                    )}

                                    {/* Render Nav Sections */}
                                    {[
                                        { title: 'MAIN', items: mainNav },
                                        { title: 'TRACK', items: trackNav },
                                        { title: 'EXPLORE', items: exploreNav }
                                    ].map((section) => (
                                        <div key={section.title} className="flex flex-col">
                                            {!isSidebarCollapsed && (
                                                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-3 mb-2">{section.title}</h3>
                                            )}
                                            <div className="flex flex-col gap-1">
                                                {section.items.map((item) => {
                                                    const isDoubtster = item.path.toLowerCase() === '/doubtster';
                                                    const isStore = Boolean((item as any).isStore);
                                                    const isActive = location.pathname === item.path || (isDoubtster && location.pathname.toLowerCase().startsWith('/doubtster'));
                                                    return (
                                                        <div key={item.path} className="flex flex-col gap-1">
                                                            <button
                                                                id={isStore ? 'store-sidebar-btn' : isDoubtster ? 'doubtster-sidebar-btn' : undefined}
                                                                title={isSidebarCollapsed ? (isDoubtster ? 'Doubtster (Coming Soon)' : isStore ? 'Book Store (20% OFF)' : item.label) : undefined}
                                                                ref={isDoubtster ? doubtsterItemRef : undefined}
                                                                onClick={() => {
                                                                    if (isDoubtster) {
                                                                        if (doubtsterItemRef.current) {
                                                                            doubtsterItemRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                                        }
                                                                        openDoubtsterIntro();
                                                                        return;
                                                                    }
                                                                    handleNavClick(item.path);
                                                                }}
                                                                className={cn(
                                                                    "relative flex items-center transition-colors duration-150 group cursor-pointer",
                                                                    isSidebarCollapsed 
                                                                        ? "justify-center w-10 h-10 mx-auto rounded-xl" 
                                                                        : (isDoubtster || isStore)
                                                                            ? "w-full h-11 px-3 rounded-[12px]" 
                                                                            : "w-full h-10 px-3 rounded-[10px]",
                                                                    isDoubtster
                                                                        ? isActive
                                                                            ? "bg-gradient-to-r from-blue-500/20 via-indigo-500/15 to-purple-500/10 text-blue-700 dark:text-blue-300 font-bold border border-blue-400 dark:border-blue-600 shadow-[0_0_14px_rgba(59,130,246,0.2)]"
                                                                            : "bg-gradient-to-r from-blue-500/10 via-indigo-500/5 to-transparent text-slate-800 dark:text-slate-100 hover:from-blue-500/15 hover:to-indigo-500/10 hover:bg-blue-50/80 dark:hover:bg-blue-950/40 font-semibold border border-blue-200/80 dark:border-blue-900/50 hover:border-blue-300 dark:hover:border-blue-700 shadow-xs"
                                                                        : isStore
                                                                            ? isActive
                                                                                ? "bg-gradient-to-r from-purple-500/20 via-violet-500/15 to-transparent text-purple-700 dark:text-purple-300 font-bold border border-purple-400 dark:border-purple-600 shadow-[0_0_14px_rgba(147,51,234,0.18)]"
                                                                                : "bg-gradient-to-r from-purple-500/10 via-violet-500/5 to-transparent text-slate-800 dark:text-slate-100 hover:from-purple-500/18 hover:to-violet-500/10 hover:bg-purple-50/80 dark:hover:bg-purple-950/40 font-semibold border border-purple-200/80 dark:border-purple-900/50 hover:border-purple-300 dark:hover:border-purple-700 shadow-xs"
                                                                        : isActive 
                                                                            ? "bg-indigo-50/80 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold" 
                                                                            : "text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-800 dark:hover:text-slate-200"
                                                                )}
                                                            >
                                                                {isDoubtster ? (
                                                                    <div className={cn(
                                                                        "w-[22px] h-[22px] rounded-[6px] bg-blue-500/10 dark:bg-blue-500/20 flex items-center justify-center shrink-0 p-0.5",
                                                                        isSidebarCollapsed ? "" : "mr-2.5"
                                                                    )}>
                                                                        <img
                                                                            src="/doubtster-icon.svg"
                                                                            alt="Doubtster"
                                                                            className="w-full h-full object-contain rounded-[4px] shadow-2xs group-hover:scale-110 transition-transform"
                                                                        />
                                                                    </div>
                                                                ) : isStore ? (
                                                                    <div className={cn(
                                                                        "w-[22px] h-[22px] rounded-[6px] bg-purple-500/15 dark:bg-purple-500/25 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0",
                                                                        isSidebarCollapsed ? "" : "mr-2.5"
                                                                    )}>
                                                                        <ShoppingBag className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                                                                    </div>
                                                                ) : (item as any).customIcon ? (
                                                                    <img
                                                                        src={(item as any).customIcon}
                                                                        alt={item.label}
                                                                        className={cn(
                                                                            "w-[19px] h-[19px] shrink-0 rounded-[5px] object-contain shadow-2xs transition-transform",
                                                                            isActive ? "scale-105" : "group-hover:scale-110",
                                                                            isSidebarCollapsed ? "" : "mr-3"
                                                                        )}
                                                                    />
                                                                ) : (
                                                                    <item.icon className={cn(
                                                                        "w-[18px] h-[18px] shrink-0 transition-transform",
                                                                        isActive ? "scale-105" : "group-hover:scale-110",
                                                                        isSidebarCollapsed ? "" : "mr-3"
                                                                    )} strokeWidth={isActive ? 2.5 : 2} />
                                                                )}
                                                                
                                                                {!isSidebarCollapsed && (
                                                                    <div className="flex items-center justify-between w-full min-w-0 pr-0.5">
                                                                        <div className="flex flex-col min-w-0 text-left">
                                                                            <span className="text-[13px] whitespace-nowrap overflow-hidden truncate leading-tight">
                                                                                {item.label}
                                                                            </span>
                                                                            {isDoubtster && (
                                                                                <span className="text-[9px] font-medium text-blue-600 dark:text-blue-400 leading-none mt-0.5">
                                                                                    Official AI Partner
                                                                                </span>
                                                                            )}
                                                                            {isStore && (
                                                                                <span className="text-[9px] font-medium text-purple-600 dark:text-purple-400 leading-none mt-0.5">
                                                                                    Guides &amp; Mock Packs
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {(item as any).badge && (
                                                                            <span className={cn(
                                                                                "text-[7px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0 shadow-2xs ml-1.5",
                                                                                isDoubtster
                                                                                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white"
                                                                                    : isStore
                                                                                        ? "bg-gradient-to-r from-purple-600 to-violet-600 text-white"
                                                                                        : "bg-indigo-600 text-white"
                                                                            )}>
                                                                                {(item as any).badge}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {/* Notification Badge for Community */}
                                                                {item.label === 'Community' && hasUnreadCommunityMessages && (
                                                                    <motion.div
                                                                        initial={{ scale: 0 }}
                                                                        animate={{ scale: 1 }}
                                                                        className={cn("absolute bg-rose-500 rounded-full border-2 border-white dark:border-slate-900 shadow-[0_0_10px_rgba(244,63,94,0.4)]", isSidebarCollapsed ? "top-1 right-1 w-2.5 h-2.5" : "top-2 right-2 w-2 h-2")}
                                                                    />
                                                                )}

                                                                {/* Active Indicator Left Strip */}
                                                                {isActive && (
                                                                    <span
                                                                        className={cn(
                                                                            "absolute bg-indigo-600 shadow-[0_0_8px_rgba(79,70,229,0.35)]",
                                                                            isSidebarCollapsed 
                                                                                ? "left-[-10px] top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full"
                                                                                : "left-[-14px] top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
                                                                        )}
                                                                    />
                                                                )}
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Bottom Actions Container */}
                            <div className="shrink-0 p-2 pb-3 flex flex-col gap-1 mt-auto border-t border-indigo-200/50 dark:border-indigo-800/30 bg-indigo-100/60 dark:bg-indigo-950/40 z-10">
                                {/* All-Access Upgrade Card (shown to Explorer & Global only — never to Global Plus users) */}
                                {!authLoading && Boolean(profile) && !isGlobalPlus && !isSidebarCollapsed && (
                                    <button
                                        type="button"
                                        onClick={openPricingModal}
                                        className="w-[92%] mx-auto mb-1 rounded-2xl bg-[linear-gradient(155deg,#0E1726_0%,#161C36_65%,#1E1848_100%)] hover:brightness-110 border-[1.5px] border-[#F59E0B]/85 shadow-[0_8px_22px_-12px_rgba(245,158,11,0.5)] px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition-all group"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center shrink-0">
                                                <Crown size={14} className="text-[#FCD34D]" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-[12px] font-bold text-white leading-tight truncate">
                                                    {isExplorer ? 'Global Plus' : 'Upgrade to Plus'}
                                                </div>
                                                <div className="text-[10px] text-[#FDE68A]/85 leading-tight truncate mt-0.5">
                                                    {isExplorer ? 'Courses, books & mocks' : 'Add all courses & books'}
                                                </div>
                                            </div>
                                        </div>
                                        <ChevronRight size={14} className="text-[#FCD34D] group-hover:translate-x-0.5 transition-all shrink-0" />
                                    </button>
                                )}
                                {!authLoading && Boolean(profile) && !isGlobalPlus && isSidebarCollapsed && (
                                    <button
                                        type="button"
                                        onClick={openPricingModal}
                                        title={isExplorer ? 'Global Plus' : 'Upgrade to Global Plus'}
                                        className="w-10 h-10 mx-auto bg-[linear-gradient(155deg,#0E1726_0%,#1E1848_100%)] border border-[#F59E0B]/80 hover:brightness-110 rounded-xl flex items-center justify-center transition-all shadow-[0_6px_16px_-8px_rgba(245,158,11,0.5)] group mb-1"
                                    >
                                        <Crown size={16} className="text-[#FCD34D] group-hover:scale-105 transition-transform" />
                                    </button>
                                )}

                                {/* Chats / Community */}
                                <button
                                    onClick={() => handleNavClick('/community')}
                                    title={isSidebarCollapsed ? "Chats" : undefined}
                                    className={cn(
                                        "flex items-center h-10 transition-colors duration-150 group relative",
                                        isSidebarCollapsed ? "justify-center w-10 mx-auto rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" : "w-full px-3 justify-between hover:bg-white dark:hover:bg-slate-800/50 rounded-[10px]",
                                        location.pathname.startsWith('/community') && !isSidebarCollapsed ? "bg-white dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm" : "text-slate-500 dark:text-slate-400"
                                    )}
                                >
                                    <div className="flex items-center gap-3 relative">
                                        <MessageCircle size={18} className={cn(
                                            "transition-transform duration-150",
                                            location.pathname.startsWith('/community') ? "scale-105" : "group-hover:scale-110",
                                            location.pathname.startsWith('/community') ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"
                                        )} strokeWidth={location.pathname.startsWith('/community') ? 2.5 : 2} />
                                        
                                        {/* Notification Badge */}
                                        {hasUnreadCommunityMessages && (
                                            <span className={cn("absolute bg-rose-500 rounded-full border-2 border-white dark:border-slate-900", isSidebarCollapsed ? "top-[-4px] right-[-4px] w-2.5 h-2.5" : "top-[-2px] left-[10px] w-2 h-2")} />
                                        )}

                                        {!isSidebarCollapsed && (
                                            <span className={cn(
                                                "text-[13px]",
                                                location.pathname.startsWith('/community') ? "" : "font-medium text-slate-600 dark:text-slate-300"
                                            )}>Chats</span>
                                        )}
                                    </div>
                                    
                                    {/* Active Indicator Left Strip */}
                                    {location.pathname.startsWith('/community') && (
                                        <span
                                            className={cn(
                                                "absolute bg-indigo-600",
                                                isSidebarCollapsed 
                                                    ? "left-[-8px] top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full"
                                                    : "left-[-16px] top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
                                            )}
                                        />
                                    )}
                                </button>

                                {/* Settings */}
                                <button
                                    onClick={() => navigate('/settings')}
                                    title={isSidebarCollapsed ? "Settings" : undefined}
                                    className={cn(
                                        "flex items-center h-10 transition-colors duration-150 group",
                                        isSidebarCollapsed ? "justify-center w-10 mx-auto rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" : "w-full px-3 justify-between hover:bg-white dark:hover:bg-slate-800/50 rounded-[10px]"
                                    )}
                                >
                                    <div className="flex items-center gap-3">
                                        <Settings size={18} className="text-slate-400 group-hover:rotate-45 transition-transform duration-300" />
                                        {!isSidebarCollapsed && <span className="text-[13px] font-medium text-slate-600 dark:text-slate-300">Settings</span>}
                                    </div>
                                    {!isSidebarCollapsed && <ChevronRight size={14} className="text-slate-300" />}
                                </button>

                                {/* Logout */}
                                <button
                                    onClick={handleSignOut}
                                    title={isSidebarCollapsed ? "Sign Out" : undefined}
                                    className={cn(
                                        "flex items-center h-10 transition-colors duration-150 group",
                                        isSidebarCollapsed ? "justify-center w-10 mx-auto rounded-xl hover:bg-red-50 dark:hover:bg-red-500/10" : "w-full px-3 justify-between hover:bg-white dark:hover:bg-red-500/10 rounded-[10px]"
                                    )}
                                >
                                    <div className="flex items-center gap-3">
                                        <LogOut size={18} className="text-red-400 group-hover:text-red-500 transition-colors duration-150" />
                                        {!isSidebarCollapsed && <span className="text-[13px] font-medium text-red-500">Sign Out</span>}
                                    </div>
                                </button>
                            </div>
                        </aside>
                    )}

                    <div
                        style={
                            showDesktopSidebar
                                ? {
                                      paddingLeft: sidebarWidth,
                                      transition: 'padding-left 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                                      willChange: 'padding-left',
                                  }
                                : undefined
                        }
                        className={cn(
                            "flex-1 flex flex-col min-w-0",
                            isLoading ? 'overflow-hidden h-full' : ''
                        )}
                    >
                        {/* Global Announcement System (Banners & Popups) */}
                        {!isAdminPath && (
                            <Suspense fallback={null}>
                                <AnnouncementBar />
                            </Suspense>
                        )}


                        {variant === 'dashboard' && showHeader && !isAdminPath && !location.pathname.startsWith('/community') && (
                            <header className="sticky top-0 z-[101] w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm border-b border-slate-200/60 dark:border-slate-800/60 transition-colors duration-200 flex flex-col">
                                {isLoading ? (
                                    <HeaderSkeleton />
                                ) : (
                                    <div className="w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-10 h-[56px] flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            {isSidebarCollapsed && (
                                                <button
                                                    onClick={() => handleToggleSidebar(false)}
                                                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 flex items-center justify-center transition-all cursor-pointer shadow-2xs mr-1"
                                                    title="Open sidebar"
                                                >
                                                    <ChevronsRight size={15} />
                                                </button>
                                            )}
                                            {/* Breadcrumb matching target design */}
                                            <div className="flex items-center gap-1.5 text-xs">
                                                <Link to="/" className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-medium transition-colors">
                                                    Home
                                                </Link>
                                                <span className="text-slate-300 dark:text-slate-600 font-medium">›</span>
                                                <span className="text-slate-800 dark:text-slate-100 font-semibold">
                                                    {allNavItems.find(i => i.path === location.pathname)?.label || 'Dashboard'}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2.5">
                                            {!isMobile && (
                                                <div className="hidden md:flex items-center gap-2.5">
                                                    {/* Doubtster Pill Button */}
                                                    <Button
                                                        id="doubtster-header-btn"
                                                        variant="outline"
                                                        title="Doubtster — Coming Soon"
                                                        onClick={() => {
                                                            if (doubtsterItemRef.current) {
                                                                doubtsterItemRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                            }
                                                            openDoubtsterIntro();
                                                        }}
                                                        className="h-8 px-3 rounded-full bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-all shadow-xs flex items-center gap-1.5 group cursor-pointer"
                                                    >
                                                        <img
                                                            src="/doubtster-icon.svg"
                                                            alt="Doubtster"
                                                            className="w-4 h-4 rounded-[4px] object-contain shadow-2xs group-hover:scale-110 transition-transform"
                                                        />
                                                        <span className="text-xs font-bold text-blue-700 dark:text-blue-300 tracking-tight">Doubtster</span>
                                                        <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white leading-none">
                                                            Soon
                                                        </span>
                                                    </Button>

                                                    {/* Slot Tracker Pill Button */}
                                                    <Button
                                                        variant="outline"
                                                        onClick={() => setIsTrackerModalOpen(true)}
                                                        className="h-8 px-3.5 rounded-full bg-orange-50/90 dark:bg-orange-950/40 border border-orange-200/80 dark:border-orange-800 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-all shadow-xs flex items-center gap-1.5 group"
                                                    >
                                                        <Radar className="w-3.5 h-3.5 text-orange-600" />
                                                        <span className="text-xs font-semibold text-orange-700 dark:text-orange-300">Slot tracker</span>
                                                    </Button>

                                                    {/* Bug Report / Feedback Pill Button */}
                                                    <Suspense fallback={null}>
                                                        <FeedbackDialog
                                                            trigger={
                                                                <Button
                                                                    variant="outline"
                                                                    className="h-8 px-3 rounded-full bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-900/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 transition-all shadow-xs flex items-center gap-1.5 group cursor-pointer"
                                                                    title="Report Bug / Feedback"
                                                                >
                                                                    <Bug className="w-3.5 h-3.5 group-hover:animate-pulse text-rose-500" />
                                                                    <span className="text-xs font-semibold">Report Bug</span>
                                                                </Button>
                                                            }
                                                        />
                                                    </Suspense>

                                                    {/* Exam Selector Dropdown */}
                                                    <DropdownMenu modal={false}>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="outline" className="h-8 px-3.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 transition-all shadow-xs flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                                                                <Globe className="w-3.5 h-3.5 text-slate-500" />
                                                                <span className="text-xs font-semibold">{activeExam?.name || 'CEnT-S 2027'}</span>
                                                                <ChevronDown className="w-3 h-3 text-slate-400" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end" className="w-56 p-2 rounded-2xl border-indigo-500/10 dark:border-indigo-500/20 shadow-2xl backdrop-blur-3xl bg-white/90 dark:bg-slate-900/90">
                                                            {Object.values(allExams)
                                                                .sort((a, b) => (a.isSoon === b.isSoon ? 0 : a.isSoon ? 1 : -1))
                                                                .map((exam) => (
                                                                    <DropdownMenuItem
                                                                        key={exam.id}
                                                                        disabled={exam.isSoon}
                                                                        onClick={() => !exam.isSoon && handleExamSwitch(exam)}
                                                                        className={`rounded-xl p-3 mb-1 cursor-pointer transition-all flex items-center justify-between group ${activeExam?.id === exam.id ? 'bg-indigo-50 text-indigo-600' : 'hover:bg-slate-50'} ${exam.isSoon ? 'opacity-50 grayscale cursor-not-allowed' : ''}`}
                                                                    >
                                                                        <div className="flex flex-col">
                                                                            <span className="text-[10px] font-black uppercase tracking-widest">{exam.name}</span>
                                                                            <span className="text-[8px] opacity-60 font-bold uppercase">{(exam as any).sections?.length || (exam as any).subjects?.length || 0} Modules</span>
                                                                        </div>
                                                                        {exam.isSoon && (
                                                                            <span className="bg-indigo-600 text-white text-[8px] font-black px-2 py-0.5 rounded-full tracking-widest animate-pulse">SOON</span>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                ))}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>

                                                    {(profile?.role === 'admin' || profile?.role === 'sub_admin') && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => navigate('/admin')}
                                                            className="rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-transform w-8 h-8 text-slate-600 dark:text-slate-300"
                                                            title="Admin Panel"
                                                        >
                                                            <ShieldCheck className="w-4 h-4 text-indigo-600" />
                                                        </Button>
                                                    )}

                                                    {/* Theme Toggle */}
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                                                        className="rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-transform w-8 h-8"
                                                    >
                                                        <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0 text-slate-500" />
                                                        <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100 text-indigo-400" />
                                                        <span className="sr-only">Toggle theme</span>
                                                    </Button>
                                                </div>
                                            )}



                                            {/* Notification Bell */}
                                            <Suspense fallback={<Loader2 className="w-4 h-4 animate-spin text-slate-400" />}>
                                                <NotificationDropdown />
                                            </Suspense>

                                            <div className="md:hidden">
                                                <DropdownMenu modal={false}>
                                                    <DropdownMenuTrigger asChild>
                                                        <button className="flex items-center gap-2.5 p-1 pr-4 rounded-full border border-slate-200/60 dark:border-slate-700/60 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all group overflow-hidden bg-white dark:bg-slate-900 shadow-sm ring-1 ring-transparent hover:ring-indigo-100 dark:hover:ring-indigo-900 relative">
                                                            <div className={cn(
                                                                "w-8 h-8 rounded-full flex items-center justify-center text-slate-400 group-hover:scale-105 transition-transform duration-300 overflow-hidden shadow-inner relative transition-all",
                                                                !isExplorer ? "ring-2 ring-amber-400 ring-offset-1 dark:ring-offset-slate-900 bg-amber-50 dark:bg-amber-900/20" : "bg-slate-100 dark:bg-slate-800"
                                                            )}>
                                                                {profile?.avatar_url && !hasError ? (
                                                                    <img
                                                                        src={getOptimizedImageUrl(profile.avatar_url, 64, 64)}
                                                                        alt={displayName}
                                                                        className="w-full h-full object-cover"
                                                                        onError={() => setHasError(true)}
                                                                    />
                                                                ) : (
                                                                    <User className="w-4 h-4" />
                                                                )}
                                                            </div>
                                                            <span className="text-[10px] font-black text-slate-900 dark:text-slate-100 uppercase tracking-widest leading-none flex items-center gap-2">
                                                                {displayName}
                                                                {!isExplorer && (
                                                                    <motion.span
                                                                        animate={{
                                                                            backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
                                                                        }}
                                                                        transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
                                                                        className="bg-gradient-to-r from-amber-400 via-amber-200 to-amber-500 bg-[length:200%_auto] text-amber-950 px-2 py-0.5 rounded-full text-[8px] font-black border border-amber-300/50 shadow-[0_2px_8px_rgba(251,191,36,0.3)] uppercase tracking-tighter"
                                                                    >
                                                                        {plan}
                                                                    </motion.span>
                                                                )}
                                                            </span>
                                                        </button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" sideOffset={8} className="w-48 p-0 rounded-sm border border-slate-200 bg-white shadow-2xl text-slate-900 overflow-hidden">
                                                        <div className="flex flex-col py-2">
                                                            <DropdownMenuItem onClick={() => navigate('/billing')} className="px-4 py-2.5 text-[13px] font-semibold cursor-pointer hover:bg-slate-900 hover:text-white rounded-none border-none transition-colors">
                                                                Account / Billing
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => window.open('https://italostudy.com/contact', '_blank')} className="px-4 py-2.5 text-[13px] font-semibold cursor-pointer hover:bg-slate-900 hover:text-white rounded-none border-none transition-colors">
                                                                Help Center
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => navigate('/settings')} className="px-4 py-2.5 text-[13px] font-semibold cursor-pointer hover:bg-slate-900 hover:text-white rounded-none border-none transition-colors">
                                                                Settings
                                                            </DropdownMenuItem>
                                                        </div>
                                                        <div className="h-px w-full bg-slate-100" />
                                                        <div className="py-2">
                                                            <DropdownMenuItem onClick={handleSignOut} className="px-4 py-3 text-[13px] font-bold cursor-pointer hover:bg-slate-900 hover:text-white rounded-none border-none justify-center text-center transition-colors">
                                                                Sign out of Italostudy
                                                            </DropdownMenuItem>
                                                        </div>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>

                                            <button
                                                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                                                className="lg:hidden p-3 rounded-xl hover:bg-slate-50 transition-colors"
                                            >
                                                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </header>
                        )}
                        <main className={`flex-1 w-full relative ${
                            location.pathname.startsWith('/community') ? 'flex flex-col min-h-0 overflow-hidden' :
                            isLoading ? 'overflow-y-auto overflow-x-hidden' : ''
                        }`}>
                            {hasLoadedDoubtster && (
                                <div className={cn("w-full h-full", isDoubtsterRoute ? "block" : "hidden")}>
                                    <Suspense fallback={null}>
                                        <DoubtsterChat />
                                    </Suspense>
                                </div>
                            )}

                            <div className={cn("w-full h-full", isDoubtsterRoute ? "hidden" : "block")}>
                                <Suspense fallback={
                                    <div className={cn(
                                        "w-full",
                                        !['/', '/dashboard', '/mobile/dashboard'].includes(location.pathname) && "p-4 md:p-8"
                                    )}>
                                        {getSkeletonForPath(location.pathname)}
                                    </div>
                                }>
                                    {isLoading ? (
                                        <div className={cn(
                                            "w-full",
                                            !['/', '/dashboard', '/mobile/dashboard'].includes(location.pathname) && "p-4 md:p-8"
                                        )}>
                                            {getSkeletonForPath(location.pathname)}
                                        </div>
                                    ) : (
                                        children
                                    )}
                                </Suspense>
                            </div>
                        </main>
                    </div>
                    <Suspense fallback={null}>
                        <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
                    </Suspense>

                    <Suspense fallback={null}>
                        <PremiumSuccessAnimation
                            show={showPremiumAnimation}
                            onComplete={() => setShowPremiumAnimation(false)}
                        />
                    </Suspense>

                    <Suspense fallback={null}>
                        <SeatTrackerModal 
                            isOpen={isTrackerModalOpen} 
                            onClose={() => setIsTrackerModalOpen(false)} 
                            isGlobal={isGlobal || isElite} 
                            isExpired={isSubscriptionExpired}
                        />
                    </Suspense>

                    {/* Simple Mobile Web Navigation */}
                    {isMobileMenuOpen && (
                        <div className="lg:hidden fixed inset-0 z-[60] bg-white dark:bg-slate-950 p-6 animate-in slide-in-from-right duration-300 overflow-y-auto">
                            <div className="flex items-center justify-between mb-8">
                                <img src="/logo.webp" alt="logo" className="h-8 w-auto" />
                                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2"><X className="w-6 h-6" /></button>
                            </div>
                            <div className="flex flex-col gap-4">
                                {allNavItems.map((item) => {
                                    const isDoubtster = item.path === '/Doubtster';
                                    const isStore = Boolean((item as any).isStore);
                                    return (
                                        <div key={item.path} className="space-y-2">
                                            <button
                                                onClick={() => {
                                                    setIsMobileMenuOpen(false);
                                                    if (isDoubtster) {
                                                        openDoubtsterIntro();
                                                        return;
                                                    }
                                                    if (isStore) {
                                                        openStoreIntro();
                                                        return;
                                                    }
                                                    handleNavClick(item.path);
                                                }}
                                                className={cn(
                                                    "p-4 rounded-2xl flex items-center justify-between w-full transition-all",
                                                    isDoubtster
                                                        ? "bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200/80 dark:border-blue-800/60"
                                                        : isStore
                                                            ? "bg-gradient-to-r from-purple-50 to-violet-50 dark:from-purple-950/40 dark:to-violet-950/30 border border-purple-200/80 dark:border-purple-800/60"
                                                            : "bg-slate-50 dark:bg-slate-900"
                                                )}
                                            >
                                                <div className="flex items-center gap-4">
                                                    {(item as any).customIcon ? (
                                                        <img src={(item as any).customIcon} alt={item.label} className="w-5 h-5 rounded-md object-contain shadow-xs shrink-0" />
                                                    ) : (
                                                        <item.icon className={cn("w-5 h-5 shrink-0", isStore ? "text-purple-600" : "text-indigo-600")} />
                                                    )}
                                                    <span className="font-black text-xs uppercase tracking-widest leading-none">{item.label}</span>
                                                    {isDoubtster && (
                                                        <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[7.5px] font-black px-1.5 py-0.5 rounded-full tracking-widest uppercase">
                                                            COMING SOON
                                                        </span>
                                                    )}
                                                    {isStore && (
                                                        <span className="bg-gradient-to-r from-purple-600 to-violet-600 text-white text-[7.5px] font-black px-1.5 py-0.5 rounded-full tracking-widest uppercase">
                                                            20% OFF
                                                        </span>
                                                    )}
                                                </div>
                                                {(item as any).isSoon && (
                                                    <span className="bg-indigo-600 text-white text-[7px] font-black px-1.5 py-0.5 rounded-full tracking-widest">SOON</span>
                                                )}
                                            </button>
                                            {isStore && purchasedBooks.length > 0 && (
                                                <div className="pl-3 space-y-1.5">
                                                    <p className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400">
                                                        My Books ({purchasedBooks.length})
                                                    </p>
                                                    {purchasedBooks.map((book) => (
                                                        <button
                                                            key={book.id}
                                                            type="button"
                                                            onClick={() => {
                                                                setIsMobileMenuOpen(false);
                                                                openBookInStoreOrders(book.id, book.orderId);
                                                            }}
                                                            className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 text-left"
                                                        >
                                                            {book.image ? (
                                                                <img src={book.image} alt={book.title} className="w-7 h-7 rounded-md object-cover shrink-0" />
                                                            ) : (
                                                                <Book className="w-5 h-5 text-purple-500 shrink-0" />
                                                            )}
                                                            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate flex-1">
                                                                {book.title}
                                                            </span>
                                                            <ChevronRight className="w-4 h-4 text-purple-400 shrink-0" />
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                    
                    {/* Global Support Widget - Hidden on Admin and Community routes */}
                    {!isAdminPath && !location.pathname.startsWith('/community') && (
                        <Suspense fallback={null}>
                            <SupportWidget />
                        </Suspense>
                    )}
                </div>
            )}
        </LayoutContext.Provider>
    );
}