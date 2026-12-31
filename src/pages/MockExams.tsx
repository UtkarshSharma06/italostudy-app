import { testMarks } from '@/lib/bocconi';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Layout from '@/components/Layout';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { Calendar, Clock, Users, Globe, Play, ChevronRight, Zap, Target, ShieldCheck, Loader2, Crown, Lock, Sparkles, RotateCcw, Layers, X, FileDown } from 'lucide-react';
import { isAfter, isBefore } from 'date-fns';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { useActiveTest } from '@/hooks/useActiveTest';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';
import { MockList, ScheduleWindow, type MockRow, type SeriesRow } from '@/desk/mocks';
import { examShort } from '@/desk/shop';
import { lazy, Suspense } from 'react';

const TrustpilotReviewModal = lazy(() => import('@/components/TrustpilotReviewModal'));
const UpgradeModal = lazy(() => import('@/components/UpgradeModal').then(mod => ({ default: mod.UpgradeModal })));

export default function MockExams() {
    const { user } = useAuth();
    const { activeExam, allExams } = useExam();
    const navigate = useNavigate();
    const location = useLocation();
    const { toast } = useToast();
    const [sessions, setSessions] = useState<any[]>([]);
    const [registrations, setRegistrations] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [isRegistering, setIsRegistering] = useState<string | null>(null);
    const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'all' | 'live' | 'upcoming' | 'past' | 'series'>(
        (location.state?.tab as 'all' | 'live' | 'upcoming' | 'past' | 'series') || 'all'
    );
    const { isExplorer, isRestrictedPlan, hasPremiumAccess, openPricingModal, mockAttempts, hasReachedMockLimit } = usePlanAccess();
    const { activeTest } = useActiveTest();
    const [sessionAttempts, setSessionAttempts] = useState<Record<string, number>>({});
    const [latestAttempts, setLatestAttempts] = useState<Record<string, string>>({});
    const [scores, setScores] = useState<Record<string, string>>({});
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [isCollectorEnabled, setIsCollectorEnabled] = useState(false);
    const [userProfile, setUserProfile] = useState<any>(null);
    const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
    const [series, setSeries] = useState<any[]>([]);
    const [selectedSeries, setSelectedSeries] = useState<any | null>(null);
    const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);

    const filteredSessions = useMemo(() => {
        const filtered = sessions.filter(s => {
            if (activeTab === 'series' && selectedSeries) {
                return selectedSeries.mock_series_items.some((item: any) => item.session_id === s.id);
            }
            if (activeTab === 'all') return true;
            if (activeTab === 'live') return s.isLive;
            if (activeTab === 'upcoming') return s.isUpcoming;
            if (activeTab === 'past') return s.isPast;
            return false;
        });

        return [...filtered].sort((a, b) => {
            if (activeTab === 'series' && selectedSeries) {
                return new Date(b.start_time).getTime() - new Date(a.start_time).getTime();
            }
            if (activeTab === 'all') {
                // Pin Explorer accessible sessions to top for non-premium users
                if (!hasPremiumAccess) {
                    if (a.is_explorer_allowed && !b.is_explorer_allowed) return -1;
                    if (!a.is_explorer_allowed && b.is_explorer_allowed) return 1;
                }

                if (a.isLive && !b.isLive) return -1;
                if (!a.isLive && b.isLive) return 1;
                if (a.isUpcoming && b.isPast) return -1;
                if (a.isPast && b.isUpcoming) return 1;
                
                // If both are upcoming, show the closest one first
                if (a.isUpcoming && b.isUpcoming) {
                    return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
                }
            }
            if (activeTab === 'past' && !hasPremiumAccess) {
                if (a.is_explorer_allowed && !b.is_explorer_allowed) return -1;
                if (!a.is_explorer_allowed && b.is_explorer_allowed) return 1;
            }
            if (activeTab === 'upcoming') {
                return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
            }
            return new Date(b.start_time).getTime() - new Date(a.start_time).getTime();
        });
    }, [sessions, activeTab, selectedSeries, hasPremiumAccess]);

    const counts = useMemo(() => ({
        all: sessions.length,
        live: sessions.filter(s => s.isLive).length,
        upcoming: sessions.filter(s => s.isUpcoming).length,
        past: sessions.filter(s => s.isPast).length,
        series: series.length
    }), [sessions, series]);

    useEffect(() => {
        if (user && activeExam) {
            const loadData = async () => {
                setLoading(true);
                try {
                    await Promise.all([
                        fetchSessions(),
                        fetchSeries(),
                        fetchRegistrations(),
                        fetchSessionAttempts(),
                        fetchCollectorSettings()
                    ]);
                } catch (error) {
                    console.error('Error loading mock data:', error);
                } finally {
                    setLoading(false);
                }
            };
            loadData();
        }
    }, [user, activeExam?.id]);

    const fetchCollectorSettings = async () => {
        if (!user) return;
        const { data: settings } = await supabase
            .from('system_settings')
            .select('*')
            .eq('key', 'is_review_collector_enabled')
            .maybeSingle();
        const { data: profile } = await supabase
            .from('profiles')
            .select('has_submitted_review')
            .eq('id', user.id)
            .single();
        setIsCollectorEnabled(settings?.value === true);
        setUserProfile(profile as any);
    };

    const handleActionWithReview = (action: () => void) => {
        if (isCollectorEnabled && !userProfile?.has_submitted_review) {
            setPendingAction(() => action);
            setShowReviewModal(true);
            return;
        }
        action();
    };

    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && user) {
                fetchRegistrations();
                fetchSessions();
                fetchSeries();
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [user, activeExam?.id]);

    const fetchSessionAttempts = async () => {
        if (!user) return;
        const { data } = await supabase
            .from('tests')
            .select('session_id, status, id, correct_answers, wrong_answers, total_questions, exam_type, precise_score')
            .eq('user_id', user.id)
            .eq('is_mock', true)
            .not('session_id', 'is', null)
            .order('created_at', { ascending: false });
        if (data) {
            const c: Record<string, number> = {};
            const l: Record<string, string> = {};
            const best: Record<string, string> = {};
            data.forEach((test: any) => {
                c[test.session_id] = (c[test.session_id] || 0) + 1;
                if (!l[test.session_id]) {
                    l[test.session_id] = test.id;
                    const marks = allExams[test.exam_type]?.scoring;
                    if (test.status === 'completed' && marks && test.correct_answers !== null && test.total_questions) {
                        const got = testMarks(test, { ...marks, skipped: 0 });
                        best[test.session_id] = `${Number(got.toFixed(2))} of ${Number((test.total_questions * marks.correct).toFixed(1))}`;
                    }
                }
            });
            setSessionAttempts(c);
            setLatestAttempts(l);
            setScores(best);
        }
    };

    const fetchSessions = async () => {
        if (!activeExam?.id) return;
        const now = new Date();
        const { data } = await supabase
            .from('mock_sessions')
            .select('*')
            .eq('is_active', true)
            .eq('exam_type', activeExam.id)
            .order('start_time', { ascending: false });
        if (data) {
            const processed = data.map((s: any) => {
                const start = new Date(s.start_time);
                const end = new Date(s.end_time);
                return {
                    ...s,
                    isLive: isBefore(start, now) && isAfter(end, now),
                    isPast: isAfter(now, end),
                    isUpcoming: isAfter(start, now)
                };
            });
            setSessions(processed);
        }
    };

    const fetchSeries = async () => {
        if (!activeExam?.id) return;
        const { data } = await (supabase.from('mock_series' as any) as any)
            .select('*, mock_series_items(session_id)')
            .eq('is_active', true)
            .eq('exam_type', activeExam.id)
            .order('created_at', { ascending: false });
        if (data) setSeries(data as any);
    };

    const fetchRegistrations = async () => {
        if (!user) return;
        const { data } = await supabase
            .from('session_registrations')
            .select('session_id')
            .eq('user_id', user.id);
        if (data) setRegistrations(data.map((r: any) => r.session_id));
    };

    const handleRegister = async (sessionId: string) => {
        if (!user || isRegistering) return;
        const target = sessions.find(s => s.id === sessionId);
        if (activeTest && !target?.isLive && !target?.isUpcoming) {
            toast({ title: "Active Test in Progress", description: "Please finish your current mock test first.", variant: "destructive" });
            return;
        }
        if (!hasPremiumAccess) {
            if (isExplorer && !target?.is_explorer_allowed) { setIsUpgradeModalOpen(true); return; }
            if (hasReachedMockLimit()) { setIsUpgradeModalOpen(true); return; }
        }
        setIsRegistering(sessionId);
        const { error } = await supabase.from('session_registrations').insert({ user_id: user.id, session_id: sessionId });
        if (!error) setRegistrations([...registrations, sessionId]);
        setIsRegistering(null);
    };

    const exam = activeExam ? allExams[activeExam.id] || activeExam : null;
    const openGuidelines = (session: any) => handleActionWithReview(() => navigate(`/mock-guidelines?${new URLSearchParams({ session_id: session.id, exam_type: session.exam_type })}`));

    const openMock = (id: string) => {
        const session = sessions.find((s) => s.id === id);
        if (!session) return;
        if ((sessionAttempts[id] || 0) > 0) {
            if (session.isLive || session.isUpcoming) navigate(`/waiting-room/${id}`);
            else openGuidelines(session);
            return;
        }
        if (hasReachedMockLimit()) { setIsUpgradeModalOpen(true); return; }
        if (activeTest && !session.isLive && !session.isUpcoming) {
            toast({ title: 'You have a test open', description: `Finish ${activeTest.subject} first.`, variant: 'destructive', action: <ToastAction altText="Go to the test" onClick={() => navigate(`/test/${activeTest.id}`)}>Go to it</ToastAction> });
            return;
        }
        if (session.isPast) openGuidelines(session);
        else if (registrations.includes(id) || session.isLive || session.isUpcoming) navigate(`/waiting-room/${id}`);
        else handleRegister(id);
    };

    const toRow = (session: any): MockRow => ({
        id: session.id, title: session.title, level: session.difficulty, start: session.start_time, end: session.end_time,
        state: session.isLive ? 'live' : session.isUpcoming ? 'upcoming' : 'past',
        minutes: allExams[session.exam_type]?.durationMinutes || session.duration,
        attempts: session.isPast ? 'Unlimited' : String(session.max_attempts || 1),
        free: Boolean(session.is_explorer_allowed), locked: Boolean(isRestrictedPlan && !session.is_explorer_allowed),
        taken: (sessionAttempts[session.id] || 0) > 0, hasResult: Boolean(latestAttempts[session.id]), score: scores[session.id],
        pdf: Boolean(session.config?.pdf_url), busy: isRegistering === session.id,
    });
    const toSeries = (s: any): SeriesRow => ({ id: s.id, title: s.title, description: s.description, count: s.mock_series_items?.length || 0, schedule: Boolean(s.schedule_info) });
    const live = sessions.find((s) => s.isLive);

    return (
        <Layout isLoading={loading}>
            <MockList
                exam={examShort(exam?.name)} examId={activeExam?.id} questions={exam?.totalQuestions}
                live={live && toRow(live)} rows={filteredSessions.map(toRow)}
                tab={activeTab} setTab={setActiveTab} counts={counts}
                limited={isExplorer && !hasPremiumAccess ? { used: mockAttempts, onPlans: openPricingModal } : null}
                onOpen={openMock}
                onResult={(id) => navigate(`/results/${latestAttempts[id]}`)}
                onPdf={(id) => { if (!hasPremiumAccess) { setIsUpgradeModalOpen(true); return; } window.open(sessions.find((s) => s.id === id)?.config?.pdf_url, '_blank'); }}
                onLocked={() => setIsUpgradeModalOpen(true)}
                series={series.map(toSeries)} picked={selectedSeries && activeTab === 'series' ? toSeries(selectedSeries) : null}
                onSeries={(id) => setSelectedSeries(id ? series.find((s) => s.id === id) : null)}
                onSchedule={(id) => { setSelectedSeries(series.find((s) => s.id === id)); setIsScheduleModalOpen(true); }}
            />
            <Suspense fallback={null}>
                <TrustpilotReviewModal isOpen={showReviewModal} onClose={() => setShowReviewModal(false)} onSuccess={() => { setShowReviewModal(false); setUserProfile({ ...userProfile, has_submitted_review: true }); if (pendingAction) { pendingAction(); setPendingAction(null); } }} />
                <UpgradeModal isOpen={isUpgradeModalOpen} onClose={() => setIsUpgradeModalOpen(false)} feature="Official Mock Exams" />
            </Suspense>
            <ScheduleWindow open={isScheduleModalOpen} onClose={() => setIsScheduleModalOpen(false)} title={selectedSeries?.title} html={selectedSeries?.schedule_info} />
        </Layout>
    );
}
