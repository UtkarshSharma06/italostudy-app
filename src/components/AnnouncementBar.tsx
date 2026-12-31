import { Browser } from '@capacitor/browser';
import { PURCHASES_ENABLED, IS_NATIVE_APP } from '@/lib/nativeApp';
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useLocation, useNavigate } from 'react-router-dom';
import { useExam } from '@/context/ExamContext';
import { X } from 'lucide-react';
import { cn } from "@/lib/utils";
import DOMPurify from 'dompurify';

/** Strip full HTML document wrapper — extracts styles from head + body content */
function extractBodyContent(html: string): string {
    const trimmed = html.trim();
    // If it's not a full HTML doc, return as-is
    if (!/<html/i.test(trimmed)) return trimmed;

    // Extract all <style> blocks from <head>
    const styleBlocks: string[] = [];
    const styleRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    let styleMatch;
    while ((styleMatch = styleRegex.exec(trimmed)) !== null) {
        styleBlocks.push(`<style>${styleMatch[1]}</style>`);
    }

    // Extract body content
    const bodyMatch = trimmed.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const bodyContent = bodyMatch ? bodyMatch[1] : trimmed;

    return styleBlocks.join('\n') + '\n' + bodyContent;
}

/** Sanitize announcement HTML to prevent XSS while allowing styling and layout */
function sanitizeAnnouncementHtml(html: string): string {
    return DOMPurify.sanitize(html, {
        ADD_TAGS: ['style'],
        ADD_ATTR: ['target', 'data-action', 'data-path', 'data-ann-id'],
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'javascript:']
    });
}

interface Announcement {
    id: string;
    title: string | null;
    content: string;
    mobile_content: string | null;
    is_active: boolean;
    page_target: string;
}

interface AnnouncementBarProps {
    previewData?: Partial<Announcement>;
}

export default function AnnouncementBar({ previewData }: AnnouncementBarProps) {
    if (!PURCHASES_ENABLED) return null;

    const location = useLocation();
    const navigate = useNavigate();
    const { activeExam } = useExam();
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
        try {
            const stored = sessionStorage.getItem('dismissed_announcements');
            return stored ? JSON.parse(stored) : [];
        } catch {
            return [];
        }
    });
    const [isLoading, setIsLoading] = useState(!previewData);
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 768);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);

    const fetchAnnouncements = useCallback(async () => {
        try {
            const path = location.pathname;
            
            // NEVER show on test window or admin panel (except for preview)
            if (!previewData && (path.includes('/test/') || path.includes('/sectioned-test/') || path.includes('/bocconi-test/') || path.startsWith('/admin'))) {
                setAnnouncements([]);
                return;
            }

            const isStore = path.startsWith('/store') || path.startsWith('/mobile/store');
            // In the app project, the root path is the dashboard
            const isDashboard = path === '/' || path.includes('/dashboard') || path.startsWith('/mobile/dashboard');

            const { data, error } = await supabase
                .from('site_announcements' as any)
                .select('*')
                .eq('is_active', true)
                .order('created_at', { ascending: false }) as { data: Announcement[] | null, error: any };

            if (error) throw error;

            if (data && data.length > 0) {
                // Filter based on targeting
                const filtered = data.filter(ann => {
                    const target = ann.page_target;
                    if (target === 'global') return true;
                    if (target === 'dashboard' && isDashboard) return true;
                    if (target === 'store' && isStore) return true;
                    
                    // Match specific exam IDs (e.g., 'imat', 'cent-s') only on dashboard
                    if (isDashboard && activeExam?.id === target) return true;
                    
                    // Public Popup Logic
                    const isHome = path === '/';
                    const isPricing = path === '/pricing';
                    const isBlog = path === '/blog' || path.startsWith('/blog/');
                    
                    if (target === 'public_popup') return true;
                    if (target === 'public_popup_home' && isHome) return true;
                    if (target === 'public_popup_store' && isStore) return true;
                    if (target === 'public_popup_pricing' && isPricing) return true;
                    if (target === 'public_popup_blog' && isBlog) return true;
                    
                    return false;
                });

                const visible = filtered.filter(ann => !dismissedIds.includes(ann.id));
                setAnnouncements(visible);
            } else {
                setAnnouncements([]);
            }
        } catch (err) {
            console.error('Error fetching announcements:', err);
        } finally {
            setIsLoading(false);
        }
    }, [location.pathname, previewData, activeExam?.id, dismissedIds]);

    const fetchRef = useRef(fetchAnnouncements);
    useEffect(() => {
        fetchRef.current = fetchAnnouncements;
    }, [fetchAnnouncements]);

    useEffect(() => {
        if (previewData) {
            setAnnouncements([previewData as Announcement]);
            setIsLoading(false);
            return;
        }

        fetchAnnouncements();
    }, [location.pathname, previewData, activeExam?.id, fetchAnnouncements]);

    useEffect(() => {
        if (previewData) return;

        // Unique channel name per-subscription to avoid collisions and "already subscribed" errors
        const channelId = `site_announcements_${Math.random().toString(36).substring(2, 9)}`;
        const channel = supabase
            .channel(channelId)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'site_announcements' }, () => {
                fetchRef.current();
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [previewData]);

    const handleDismiss = (id: string) => {
        // Find and clear the specific banner content to prevent scripts from finding elements
        if (bannerContainerRef.current) {
            bannerContainerRef.current.innerHTML = '';
        }
        const newDismissed = [...dismissedIds, id];
        setDismissedIds(newDismissed);
        try {
            sessionStorage.setItem('dismissed_announcements', JSON.stringify(newDismissed));
        } catch (e) {
            console.error('Failed to save dismissed state', e);
        }
        setAnnouncements(prev => prev.filter(ann => ann.id !== id));
    };

    const [showPopup, setShowPopup] = useState(false);
    
    useEffect(() => {
        if (announcements.some(a => a.page_target.startsWith('public_popup'))) {
            const timer = setTimeout(() => setShowPopup(true), 3000);
            return () => clearTimeout(timer);
        } else {
            setShowPopup(false);
        }
    }, [announcements]);

    const bannerContainerRef = useRef<HTMLDivElement>(null);

    const banners = announcements.filter(ann => !ann.page_target.startsWith('public_popup'));
    const popups = announcements.filter(ann => ann.page_target.startsWith('public_popup'));

    const handleContainerClick = (e: React.MouseEvent) => {
        const target = e.target as HTMLElement;
        const anchor = target.closest('a');
        if (!anchor) return;

        const href = anchor.getAttribute('href');
        if (!href) return;

        // Catch marketing & store links and force them to absolute + new tab
        const externalPaths = ['/blog', '/resources', '/it', '/tr', '/exams', '/store'];
        if (externalPaths.some(p => href.startsWith(p)) || href === '/') {
            e.preventDefault();
            const domain = href.startsWith('/store') ? 'https://store.italostudy.com' : 'https://italostudy.com';
            const cleanHref = href.startsWith('/store') ? href.replace(/^\/store/, '') : href;
            const absoluteUrl = `${domain}${cleanHref === '/' ? '' : cleanHref}`;
            window.open(absoluteUrl, '_blank', 'noopener,noreferrer');
            return;
        }

        // Static HTML files or redirects we just added
        const staticPaths = ['/status', '/roadmap', '/updates', '/cent-s-mock', '/imat-mock'];
        if (href.endsWith('.html') || staticPaths.includes(href)) {
            if (IS_NATIVE_APP) {
                e.preventDefault();
                Browser.open({ url: `https://app.italostudy.com${href}` });
            }
            return; // Let browser handle it
        }

        // Internal SPA links
        if (href.startsWith('/')) {
            e.preventDefault();
            navigate(href);
        }
    };

    if (isLoading || (banners.length === 0 && popups.length === 0)) return null;

    return (
        <>
            {/* Horizontal Banners */}
            {banners.length > 0 && (
                <div 
                    ref={bannerContainerRef} 
                    onClick={handleContainerClick}
                    style={{ width: '100%', overflow: 'hidden' }}
                >
                    {banners.map((ann) => {
                        const rawHtml = (isMobile && ann.mobile_content)
                            ? ann.mobile_content
                            : ann.content;
                        // Strip full HTML doc wrapper so admins can paste full HTML files
                        const htmlToRender = extractBodyContent(rawHtml);
                        const announcementId = `ann-${ann.id}`;
                        return (
                            <div
                                key={ann.id}
                                id={announcementId}
                                className="relative group w-full"
                                style={{ overflow: 'hidden' }}
                                data-ann-id={ann.id}
                            >
                                {/* HTML Banner Content — Sanitized */}
                                <div
                                    style={{ width: '100%', overflow: 'hidden' }}
                                    dangerouslySetInnerHTML={{
                                        __html: sanitizeAnnouncementHtml(`<style>.ann-root{width:100%;overflow:hidden;box-sizing:border-box;}.ann-root>*{width:100%!important;max-width:100%!important;box-sizing:border-box!important;min-width:0!important;}</style><div class="ann-root">${htmlToRender}</div>`)
                                    }}
                                />
                                {/* Strategic Close Button — React element, always on top */}
                                {!previewData && (
                                    <button
                                        onClick={() => handleDismiss(ann.id)}
                                        aria-label="Dismiss announcement"
                                        className="absolute top-1/2 -translate-y-1/2 right-2 md:right-3 z-50 flex items-center justify-center w-6 h-6 md:w-7 md:h-7 rounded-full bg-black/20 hover:bg-black/40 backdrop-blur-sm transition-all duration-200 opacity-60 hover:opacity-100 group-hover:opacity-100"
                                    >
                                        <X size={12} className="text-white" strokeWidth={3} />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Floating Popups/Square Banners */}
            {popups.length > 0 && showPopup && (
                <div className={cn(
                    "z-[200] flex items-center justify-center p-4",
                    previewData ? "relative w-full min-h-[300px]" : "fixed inset-0 pointer-events-none"
                )}>
                    <div className={cn(
                        "absolute inset-0 bg-black/40 backdrop-blur-sm",
                        previewData ? "rounded-2xl" : "pointer-events-auto"
                    )} />
                    <div className="flex flex-col gap-4 pointer-events-none relative z-[210] max-w-[95vw] w-fit mx-auto">
                        {popups.map((ann) => {
                            const announcementId = `ann-${ann.id}`;
                            return (
                                <div 
                                    key={ann.id} 
                                    id={announcementId}
                                    className="relative pointer-events-auto animate-fadeIn group w-fit mx-auto"
                                    onClick={handleContainerClick}
                                    data-ann-id={ann.id}
                                >
                                    <div 
                                        className="shadow-[0_20px_50px_rgba(0,0,0,0.3)] rounded-[32px] overflow-hidden border border-white/10 w-fit"
                                        dangerouslySetInnerHTML={{ __html: sanitizeAnnouncementHtml(ann.content) }}
                                    />
                                    <button 
                                        onClick={() => handleDismiss(ann.id)}
                                        className="absolute -top-3 -right-3 p-2 bg-white dark:bg-slate-800 rounded-full shadow-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition-all z-[220] opacity-100 md:opacity-0 md:group-hover:opacity-100"
                                    >
                                        <X size={16} className="text-slate-500" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
}
