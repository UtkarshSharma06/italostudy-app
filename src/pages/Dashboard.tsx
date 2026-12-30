import { useEffect, useState, useCallback, useRef, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast as sonnerToast } from 'sonner';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { useToast } from '@/hooks/use-toast';
import { usePricing } from '@/context/PricingContext';
import { useExam } from '@/context/ExamContext';
import { ToastAction } from '@/components/ui/toast';
import { useActiveTest } from '@/hooks/useActiveTest';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { useGamification } from '@/hooks/useGamification';
import { readDashboardCache, invalidateDashboardCache } from '@/hooks/useDashboardPrefetch';
import { PWAPrompt } from '@/components/PWAPrompt';
import CrossSellBanner from '@/components/CrossSellBanner';
import ExitIntentPopup from '@/components/ExitIntentPopup';
import { computeGettingStarted, hasReviewedAnalytics } from '@/lib/gettingStarted';
import { DeskHome } from '@/desk/Home';

const LatestNotificationPopup = lazy(() => import('@/components/LatestNotificationPopup'));
const TrustpilotReviewModal = lazy(() => import('@/components/TrustpilotReviewModal'));

interface SubjectMastery {
    subject: string;
    solved: number;
    total: number;
    accuracy: number;
}

interface TopStudent {
    id: string;
    display_name: string;
    email: string | null;
    total_score: number;
    tests_taken: number;
    avatar_url?: string | null;
    accuracy?: number;
}

export default function Dashboard() {
    const { user, loading, profile } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const { toast } = useToast();
    const { openPricingModal } = usePricing();
    const { activeExam, allExams } = useExam();
    const { activeTest, refreshActiveTest } = useActiveTest();
    const [isTestNotificationDismissed, setIsTestNotificationDismissed] = useState(false);
    const gamification = useGamification(user?.id);

    // ── Check for Personal Study Plan ──
    const [hasStudyPlan, setHasStudyPlan] = useState(false);
    useEffect(() => {
        if (!user || !activeExam?.id) return;
        let shouldShowPlan = false;
        
        const planRaw = localStorage.getItem(`study_plan_${activeExam.id}_${user.id}`);
        if (planRaw) {
            try {
                const plan = JSON.parse(planRaw);
                if (activeExam.id.includes(plan.exam)) {
                    shouldShowPlan = true;
                }
            } catch (_) {}
        }
        
        setHasStudyPlan(shouldShowPlan);
    }, [user, activeExam?.id]);

    const [stats, setStats] = useState<{
        totalQuestions: number;
        solved: number;
        streak: number;
        bestStreak: number;
        totalActiveDays: number;
        avgTime: number;
        mockExams: number;
        completedPracticeTests: number;
        completedMockExams: number;
        accuracy: number;
        lastExamScore: number | null;
    }>({
        totalQuestions: 0,
        solved: 0,
        streak: 0,
        bestStreak: 0,
        totalActiveDays: 0,
        avgTime: 0,
        mockExams: 0,
        completedPracticeTests: 0,
        completedMockExams: 0,
        accuracy: 0,
        lastExamScore: null,
    });
    const [subjectMastery, setSubjectMastery] = useState<SubjectMastery[]>([]);
    const [topStudents, setTopStudents] = useState<TopStudent[]>([]);
    const [ieltsStats, setIeltsStats] = useState({
        reading: 0,
        listening: 0,
        writing: 0,
        avgBand: 0
    });
    const [recentEvaluations, setRecentEvaluations] = useState<any[]>([]);
    const [isDashboardLoading, setIsDashboardLoading] = useState(() => {
        // If prefetched data exists, skip loading state entirely
        if (user?.id && profile?.selected_exam) {
            const cached = readDashboardCache(user.id, profile.selected_exam);
            if (cached) return false;
        }
        return true;
    });
    const [resolvedReports, setResolvedReports] = useState<any[]>([]);
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [isTrackerModalOpen, setIsTrackerModalOpen] = useState(false);
    const [lastMock, setLastMock] = useState<any>(null);
    const [answeredToday, setAnsweredToday] = useState(0);
    const [liveSession, setLiveSession] = useState<any>(null);
    const [activeDates, setActiveDates] = useState<Set<string>>(new Set());
    const [upcomingSession, setUpcomingSession] = useState<any>(null);
    const { hasPremiumAccess, isAdmin, isElite, isGlobal, isSubscriptionExpired, shouldBlockAccess, isExplorer, totalPracticeCount, practiceLimit, openPricingModal: openPlanModal } = usePlanAccess();
    const [hasAnyCourse, setHasAnyCourse] = useState(false);

    useEffect(() => {
        if (!loading && !user) {
            navigate('/auth');
        } else if (!loading && user && profile && !isAdmin && (!profile.selected_exam || !profile.selected_plan || !profile.phone_number || !profile.study_hours) && location.pathname !== '/onboarding') {
            navigate('/onboarding');
        }
    }, [user, loading, profile, navigate, location.pathname]);

    // ── Payment Activation Polling Logic ──
    useEffect(() => {
        if (!user) return;

        const searchParams = new URLSearchParams(location.search);
        if (searchParams.get('upgraded') === '1') {
            const toastId = sonnerToast.loading('Activating your Premium plan...', { duration: Infinity });
            let attempts = 0;
            const maxAttempts = 15; // 30 seconds total

            const pollInterval = setInterval(async () => {
                attempts++;
                try {
                    // Force a direct DB read to bypass cache
                    const { data } = await supabase
                        .from('profiles')
                        .select('selected_plan, subscription_tier')
                        .eq('id', user.id)
                        .single();

                    if (data && data.selected_plan !== 'explorer') {
                        clearInterval(pollInterval);
                        sonnerToast.dismiss(toastId);
                        sonnerToast.success('Premium activation successful! Welcome to PRO.');
                        
                        // Clean up the URL silently
                        window.history.replaceState({}, '', location.pathname);
                        
                        // Small delay then hard reload to re-initialize context hooks and cache
                        setTimeout(() => {
                            window.location.reload();
                        }, 1500);
                    } else if (attempts >= maxAttempts) {
                        clearInterval(pollInterval);
                        sonnerToast.dismiss(toastId);
                        sonnerToast.error('Payment received, but plan activation is delayed. Please refresh in a minute or contact info@italostudy.com if this persists.', { duration: 10000 });
                        window.history.replaceState({}, '', location.pathname);
                    }
                } catch (e) {
                    console.error('Polling error', e);
                }
            }, 2000);

            return () => {
                clearInterval(pollInterval);
                sonnerToast.dismiss(toastId);
            };
        }
    }, [user, location.search]);

    const dataLoadedRef = useRef({ userId: '', examId: '' });
    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (user && activeExam?.id && profile) {
            // Prevent double fetching if user/exam hasn't changed
            if (dataLoadedRef.current.userId === user.id && dataLoadedRef.current.examId === activeExam.id) {
                // ✅ FIX: Guard fired but skeleton might still be visible — always clear it
                setIsDashboardLoading(false);
                return;
            }

            // Cancel any pending requests
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
            abortControllerRef.current = new AbortController();

            // Update ref to current state
            dataLoadedRef.current = { userId: user.id, examId: activeExam.id };

            // ✅ FIX: Chain .finally at the call site so skeleton ALWAYS clears
            // regardless of how loadAllDashboardData exits (early return, throw, success)
            loadAllDashboardData(abortControllerRef.current.signal)
                .catch(() => {})
                .finally(() => setIsDashboardLoading(false));
            checkReviewEligibility();
            fetchResolvedReports();
        } else if (!user && !profile) {
            // User is logged out — clear any stuck skeleton
            setIsDashboardLoading(false);
        }

        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, [user?.id, activeExam?.id, profile?.id]);

    const checkReviewEligibility = async () => {
        if (!user || !profile) return;
        if (shouldBlockAccess) return; // the renew screen is up

        const thirtyDaysInMs = 30 * 24 * 60 * 60 * 1000;
        const now = new Date().getTime();

        try {
            // 1. Check account age (2 days)
            const createdAt = new Date(profile.created_at).getTime();
            const twoDaysInMs = 2 * 24 * 60 * 60 * 1000;

            if (now - createdAt < twoDaysInMs) return;

            // 2. Check tracking status
            const { data: tracking } = await (supabase as any)
                .from('user_review_tracking')
                .select('*')
                .eq('user_id', user.id)
                .maybeSingle();

            if (tracking) {
                // If they already reviewed or were prompted recently, skip
                const lastPrompt = (tracking as any).last_review_prompt_at ? new Date((tracking as any).last_review_prompt_at).getTime() : 0;
                const lastSubmitted = (tracking as any).last_review_submitted_at ? new Date((tracking as any).last_review_submitted_at).getTime() : 0;
                const dashboardShown = (tracking as any).dashboard_popup_shown;

                if (dashboardShown && (now - lastPrompt < thirtyDaysInMs)) return;
                if (lastSubmitted && (now - lastSubmitted < thirtyDaysInMs)) return;
            }

            // Show modal and mark dashboard as shown
            setShowReviewModal(true);

            // Mark dashboard as shown in DB
            await (supabase as any)
                .from('user_review_tracking')
                .upsert({
                    user_id: user.id,
                    dashboard_popup_shown: true,
                    last_review_prompt_at: new Date().toISOString()
                }, { onConflict: 'user_id' });

        } catch (error) {
            console.error('Error checking dashboard review eligibility:', error);
            // Fallback for local dev/missing table
            const lastPrompt = localStorage.getItem('trustpilot_last_prompt_dashboard');
            if (!lastPrompt || (now - parseInt(lastPrompt) > thirtyDaysInMs)) {
                setShowReviewModal(true);
            }
        }
    };

    const fetchResolvedReports = async () => {
        const { data, error } = await (supabase as any)
            .from('question_reports')
            .select('id, created_at, status, is_seen_by_user')
            .eq('user_id', user?.id)
            .eq('status', 'resolved')
            .eq('is_seen_by_user', false);

        if (!error && data && data.length > 0) {
            setResolvedReports(data);

            // Mark as "seen" immediately so they don't reappear on refresh
            await (supabase as any)
                .from('question_reports')
                .update({ is_seen_by_user: true })
                .in('id', data.map((r: any) => r.id));
        }
    };

    const dismissAllReports = async () => {
        const reportIds = resolvedReports.map(r => r.id);
        const { error } = await (supabase as any)
            .from('question_reports')
            .update({ is_seen_by_user: true })
            .in('id', reportIds);

        if (!error) {
            setResolvedReports([]);
        }
    };

    const fetchLastProgress = async () => {
        try {
            if (!user) return null;
            const stored = localStorage.getItem(`last_accessed_course_lecture_${user.id}`);
            if (stored) {
                return JSON.parse(stored);
            }
            return null;
        } catch (err) {
            console.error("Error fetching progress from localStorage:", err);
            return null;
        }
    };

    const loadAllDashboardData = async (signal?: AbortSignal) => {
        // ✅ FIX: always clear loading on any early exit so the skeleton never gets stuck
        if (!user || !activeExam?.id) {
            setIsDashboardLoading(false);
            return;
        }

        // ── Read from prefetch cache first (instant load for returning users) ──
        const cached = readDashboardCache(user.id, activeExam.id);
        const testsData        = cached?.tests ?? null;
        const mockData         = cached?.mockSubmissions ?? null;
        const learningData     = cached?.learningProgress ?? null;
        const hasCachedData    = !!(testsData && (cached?.practiceResponses !== undefined));

        // Only show loading if we have no cached data to show
        if (!hasCachedData) setIsDashboardLoading(true);

        try {
            // Stage 1: Fetch fresh using the highly optimized consolidated RPC
            const { data: dashboardData, error } = await (supabase as any).rpc('get_full_dashboard_data', {
                p_user_uuid: String(user.id),
                p_exam_type_id: String(activeExam.id)
            });

            if (signal?.aborted) return;
            
            if (error || !dashboardData) {
                console.error("Error fetching consolidated dashboard data:", error);
                setIsDashboardLoading(false);
                return;
            }

            // Map the consolidated RPC output to the existing data structure format
            const testsRes = { data: dashboardData.tests };
            const mockSubmissionsRes = { data: dashboardData.mockSubmissions };
            const learningProgressRes = { data: dashboardData.learningProgress };
            const summaryStatsRes = { data: dashboardData.summaryStats };
            const subjectStatsRes = { data: dashboardData.subjectStats };
            const courseEnrollmentsRes = { data: dashboardData.courseEnrollments };

            // ── PROCESS DATES & STREAK ──
            const learningProgress = learningProgressRes.data || [];
            const tests = testsRes.data || [];
            const getUTCDateString = (date: Date) => date.toISOString().split('T')[0];

            const activeDatesSet = new Set([
                ...tests.map((t: any) => getUTCDateString(new Date(t.created_at))),
                ...learningProgress.map((p: any) => getUTCDateString(new Date(p.last_accessed_at)))
            ]);
            setActiveDates(activeDatesSet);

            let streak = 0;
            const now = new Date();
            const today = getUTCDateString(now);
            const yesterdayDate = new Date(now);
            yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
            const yesterday = getUTCDateString(yesterdayDate);

            if (activeDatesSet.has(today)) {
                let check = new Date(now);
                while (activeDatesSet.has(getUTCDateString(check))) {
                    streak++;
                    check.setUTCDate(check.getUTCDate() - 1);
                }
            } else if (activeDatesSet.has(yesterday)) {
                let check = new Date(yesterdayDate);
                while (activeDatesSet.has(getUTCDateString(check))) {
                    streak++;
                    check.setUTCDate(check.getUTCDate() - 1);
                }
            }

            let bestStreak = 0;
            if (activeDatesSet.size > 0) {
                const sorted = Array.from(activeDatesSet).sort();
                let current = 1;
                bestStreak = 1;
                for (let i = 1; i < sorted.length; i++) {
                    const d1 = new Date(sorted[i - 1]);
                    const d2 = new Date(sorted[i]);
                    const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
                    if (diff === 1) {
                        current++;
                        bestStreak = Math.max(bestStreak, current);
                    } else {
                        current = 1;
                    }
                }
            }
            bestStreak = Math.max(bestStreak, streak);

            // ── PROCESS STATS ──
            const summary = (summaryStatsRes.data as any[])?.[0] || {};
            const subjectStats = (subjectStatsRes.data as any[]) || [];
            const mockSubmissions = mockSubmissionsRes?.data || [];
            const mockSolved = tests.filter((t: any) => t.is_mock || t.test_type === 'mock').length + mockSubmissions.length;
            const completedPracticeTests = tests.filter((t: any) => !t.is_mock && t.test_type !== 'mock' && t.status === 'completed').length;
            const completedMockExams = tests.filter((t: any) => (t.is_mock || t.test_type === 'mock') && t.status === 'completed').length + mockSubmissions.length;
            
            const practiceTotal = summary.total_solved || 0;
            const globalAccuracy = Math.round(summary.accuracy_percent || 0);
            const totalQuestionsInTests = tests.reduce((acc: number, t: any) => acc + (t.total_questions || 0), 0);
            const totalQuestionsIncludingSkipped = practiceTotal + totalQuestionsInTests;
            
            const lastExam = tests.filter(t => t.status === 'completed').sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];
            const lastExamScore = lastExam ? Math.round((lastExam.correct_answers / lastExam.total_questions) * 100) : 0;

            const answered = (t: any) => (t.correct_answers || 0) + (t.wrong_answers || 0);
            setLastMock(tests.filter((t: any) => (t.is_mock || t.test_type === 'mock') && t.status === 'completed').sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0] || null);
            setAnsweredToday(tests.filter((t: any) => new Date(t.created_at).toDateString() === new Date().toDateString()).reduce((n: number, t: any) => n + answered(t), 0));

            setStats({
                totalQuestions: totalQuestionsIncludingSkipped,
                solved: practiceTotal,
                streak: streak,
                bestStreak: bestStreak,
                totalActiveDays: activeDatesSet.size,
                avgTime: summary.time_spent_hours || 0,
                mockExams: mockSolved,
                completedPracticeTests,
                completedMockExams,
                accuracy: globalAccuracy,
                lastExamScore: lastExamScore,
            });
            
            setHasAnyCourse(hasPremiumAccess || (courseEnrollmentsRes.data && courseEnrollmentsRes.data.length > 0));

            // ── PROCESS MASTERY ──
            const mastery = (activeExam.sections || []).map((section: any) => {
                const sectionName = section.name || '';
                const subjStat = subjectStats.find(s => (s.subject || '').toLowerCase() === sectionName.toLowerCase());
                return {
                    subject: sectionName,
                    solved: subjStat?.total || 0,
                    total: section.questionsPerExam || 20,
                    accuracy: Math.round(subjStat?.accuracy || 0)
                };
            });
            setSubjectMastery(mastery);

            // Stage 2: Parallel Fetch for non-critical data
            const [championsRes, progressData] = await Promise.all([
                fetchTopStudents(),
                fetchLastProgress()
            ]);
            setLastProgress(progressData);

            // IELTS Extras
            if (activeExam?.id === 'ielts-academic') {
                const [rC, lC, wC, wScores] = await Promise.all([
                    supabase.from('reading_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
                    supabase.from('listening_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
                    supabase.from('writing_submissions').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
                    supabase.from('writing_submissions').select('writing_feedback(overall_score)').eq('user_id', user.id).eq('status', 'completed')
                ]);
                const scores = (wScores.data as any[])?.flatMap(w => w.writing_feedback).map((f: any) => f.overall_score).filter(s => !!s) || [];
                const avgBand = scores.length > 0 ? Number((scores.reduce((a: any, b: any) => a + b, 0) / scores.length).toFixed(1)) : 0;
                setIeltsStats({
                    reading: rC.count || 0,
                    listening: lC.count || 0,
                    writing: wC.count || 0,
                    avgBand
                });

                const { data: userWritingScores } = await supabase
                    .from('writing_submissions')
                    .select('id, created_at, status, writing_feedback(overall_score)')
                    .eq('user_id', user.id)
                    .in('status', ['pending', 'completed'])
                    .order('created_at', { ascending: false })
                    .limit(3);
                setRecentEvaluations(userWritingScores || []);
            }

        } catch (error) {
            console.error("Dashboard Sync Error:", error);
        } finally {
            // ✅ FIX: Clear loading FIRST so the skeleton always resolves,
            // even if refreshActiveTest stalls or throws on reload.
            setIsDashboardLoading(false);
            invalidateDashboardCache();
            // Fire-and-forget — cannot be allowed to block the loading state
            refreshActiveTest().catch(() => { /* silent */ });
        }
    };

    const fetchTopStudents = async () => {
        try {
            if (!activeExam?.id) return;

            // ── Try weekly first (last 7 days) ──────────────────────────────────
            const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
            const { data: weeklyData, error: weeklyError } = await supabase
                .rpc('get_champions_by_questions_solved', { target_exam_id: activeExam.id, since_date: weekAgo });

            if (weeklyError) console.error('Weekly champions error:', weeklyError);

            const weeklyResults = (weeklyData as any[]) || [];

            // ── If no one practiced this week, fall back to all-time ──────────
            let championsData = weeklyResults;
            let isWeekly = true;

            if (weeklyResults.length === 0) {
                isWeekly = false;
                const { data: allTimeData, error: allTimeError } = await supabase
                    .rpc('get_champions_by_questions_solved', { target_exam_id: activeExam.id });
                if (allTimeError) console.error('All-time champions error:', allTimeError);
                championsData = (allTimeData as any[]) || [];
            }

            setIsWeeklyData(isWeekly);

            if (!championsData || championsData.length === 0) {
                setTopStudents([]);
                return;
            }

            const studentsWithScores: TopStudent[] = championsData.map((champion: any) => ({
                id: champion.user_id,
                display_name: champion.display_name || 'Student',
                email: null,
                avatar_url: champion.avatar_url,
                total_score: champion.questions_solved,
                tests_taken: champion.total_questions,
                accuracy: champion.accuracy,
            }));

            setTopStudents(studentsWithScores.slice(0, 10));
        } catch (err) {
            console.error('Failed to load champions', err);
        }
    };

    // --- Live Ranking Logic ---
    const [rankingView, setRankingView] = useState<'all-time' | 'live'>('all-time');
    const [liveRankings, setLiveRankings] = useState<TopStudent[]>([]);
    const [isWeeklyData, setIsWeeklyData] = useState(true);

    const fetchLiveRankings = async () => {
        if (!activeExam?.id) return;

        try {
            // 1. Find ACTIVE session for this exam
            const now = new Date().toISOString();
            const { data: activeSession } = await (supabase as any)
                .from('mock_sessions')
                .select('id')
                .eq('exam_type', activeExam.id)
                .lte('start_time', now)
                .gte('end_time', now)
                .maybeSingle();

            if (!activeSession) {
                setLiveRankings([]);
                return;
            }

            // 2. Call RPC to fetch deduplicated leaderboard with raw metrics
            const { data: leaderboard, error } = await supabase.rpc('get_mock_leaderboard', {
                target_session_id: activeSession.id
            });

            if (error) {
                console.error("Error fetching mock leaderboard:", error);
                return;
            }

            if (leaderboard) {
                // Group by user and take best attempt (highest score, then fastest time)
                const bestAttemptsMap = new Map<string, any>();
                (leaderboard as any[]).forEach(item => {
                    const existing = bestAttemptsMap.get(item.user_id);
                    const currentScore = item.percentage_score || 0;
                    const existingScore = existing?.percentage_score || 0;

                    const currentTime = item.time_taken_seconds || 999999;
                    const existingTime = existing?.time_taken_seconds || 999999;

                    if (!existing || currentScore > existingScore || (currentScore === existingScore && currentTime < existingTime)) {
                        bestAttemptsMap.set(item.user_id, item);
                    }
                });

                const sortedData = Array.from(bestAttemptsMap.values())
                    .sort((a, b) => {
                        const scoreDiff = (b.percentage_score || 0) - (a.percentage_score || 0);
                        if (scoreDiff !== 0) return scoreDiff;
                        return (a.time_taken_seconds || 0) - (b.time_taken_seconds || 0);
                    });

                const liveData: TopStudent[] = sortedData.map((item: any) => {
                    // Calculate raw score using exam config
                    let rawScore = item.percentage_score || 0;

                    const configId = activeExam.id === 'cent-s' ? 'cent-s-prep' :
                        (activeExam.id === 'imat' ? 'imat-prep' :
                            (activeExam.id === 'sat' ? 'sat-prep' :
                                (activeExam.id === 'tolc-e' ? 'tolc-e' :
                                    (activeExam.id === 'til-i' ? 'til-i' : activeExam.id))));

                    const examConfig = allExams[configId];

                    if (examConfig && examConfig.scoring) {
                        const correct = item.correct_answers || 0;
                        const wrong = item.wrong_answers || 0;
                        const skipped = item.skipped_answers || 0;

                        // Use raw point formula from config
                        rawScore = (correct * examConfig.scoring.correct) +
                            (wrong * examConfig.scoring.incorrect) +
                            (skipped * examConfig.scoring.skipped);

                        rawScore = Math.round(rawScore * 100) / 100;
                    }

                    return {
                        id: item.user_id,
                        display_name: item.display_name,
                        email: null,
                        avatar_url: item.avatar_url,
                        total_score: rawScore,
                        tests_taken: 1,
                        accuracy: item.percentage_score,
                    };
                });
                setLiveRankings(liveData);
            }
        } catch (err) {
            console.error("Error fetching live rankings:", err);
        }
    };

    useEffect(() => {
        if (rankingView === 'live') {
            fetchLiveRankings();

            let interval: ReturnType<typeof setInterval> | null = null;

            const startPolling = () => {
                if (!interval) {
                    interval = setInterval(fetchLiveRankings, 30000);
                }
            };

            const stopPolling = () => {
                if (interval) {
                    clearInterval(interval);
                    interval = null;
                }
            };

            const handleVisibilityChange = () => {
                if (document.hidden) {
                    stopPolling();
                } else {
                    fetchLiveRankings();
                    startPolling();
                }
            };

            startPolling();
            document.addEventListener('visibilitychange', handleVisibilityChange);

            return () => {
                stopPolling();
                document.removeEventListener('visibilitychange', handleVisibilityChange);
            };
        }
    }, [rankingView, activeExam?.id]);


    const [lastProgress, setLastProgress] = useState<any>(null);
    const [isDashboardAdActive, setIsDashboardAdActive] = useState(false);
    const [latestBlogPost, setLatestBlogPost] = useState<any>(null);

    useEffect(() => {
        supabase
            .from('blog_posts')
            .select('id, title, slug, excerpt, featured_image, published_at, created_at')
            .order('created_at', { ascending: false })
            .limit(1)
            .single()
            .then(({ data }) => { if (data) setLatestBlogPost(data); });
    }, []);

    // Fetch upcoming mock session
    useEffect(() => {
        if (!activeExam?.id) return;
        const now = new Date().toISOString();
        (supabase as any)
            .from('mock_sessions')
            .select('id, title, start_time, end_time, exam_type')
            .eq('exam_type', activeExam.id)
            .gte('start_time', now)
            .order('start_time', { ascending: true })
            .limit(1)
            .maybeSingle()
            .then(({ data }: any) => { if (data) setUpcomingSession(data); });
        (supabase as any)
            .from('mock_sessions')
            .select('id, title, end_time')
            .eq('exam_type', activeExam.id)
            .eq('is_active', true)
            .lte('start_time', now)
            .gte('end_time', now)
            .order('end_time', { ascending: true })
            .limit(1)
            .maybeSingle()
            .then(({ data }: any) => setLiveSession(data || null));
    }, [activeExam?.id]);



    // Calculate Dynamic Insights
    const weakestSubject = subjectMastery.length > 0
        ? [...subjectMastery].sort((a, b) => Number(b.solved > 0) - Number(a.solved > 0) || a.accuracy - b.accuracy)[0]
        : null;

    const handleStartPractice = useCallback(() => {
        if (activeTest) {
            toast({
                title: "You have an open test",
                description: `Finish ${activeTest.subject} first, then start a new one.`,
                action: (
                    <ToastAction altText="Go on with it" onClick={() => navigate(`/test/${activeTest.id}`)}>
                        Go on with it
                    </ToastAction>
                ),
            });
            return;
        }
        const subject = weakestSubject?.subject;
        navigate(subject ? `/start-test?subject=${encodeURIComponent(subject)}&count=${hasPremiumAccess ? 10 : Math.max(1, Math.min(10, practiceLimit - totalPracticeCount))}` : '/practice');
    }, [weakestSubject, activeTest, hasPremiumAccess, practiceLimit, totalPracticeCount, navigate, toast]);

    const openInWindow = (url: string) => {
        const width = 1200;
        const height = 800;
        const left = (window.screen.width - width) / 2;
        const top = (window.screen.height - height) / 2;
        window.open(url, 'ItalostudyMissionWindow', `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no`);
    };
    const isIelts = activeExam?.id === 'ielts-academic';

    return (
        <Layout isLoading={loading || isDashboardLoading}>
            <ExitIntentPopup delaySeconds={15} onClaim={openPricingModal} />
            <Suspense fallback={null}><LatestNotificationPopup /></Suspense>
            {!loading && !isDashboardLoading && <CrossSellBanner variant="banner" />}
            {!loading && !isDashboardLoading && (
                <DeskHome
                    exam={activeExam as any}
                    stats={stats}
                    game={gamification}
                    lastMock={lastMock}
                    answeredToday={answeredToday}
                    activeDates={activeDates}
                    nextMock={upcomingSession}
                    liveMock={liveSession}
                    gettingStarted={computeGettingStarted({
                        hasAccount: Boolean(user),
                        practiceSolved: stats.solved,
                        completedPracticeTests: stats.completedPracticeTests,
                        mockExams: isIelts ? stats.completedMockExams + ieltsStats.reading + ieltsStats.listening + ieltsStats.writing : stats.completedMockExams,
                        analyticsReviewed: hasReviewedAnalytics(user?.id),
                        examLabel: activeExam?.name?.split(' ')[0] || 'CEnT-S',
                    })}
                    mastery={subjectMastery}
                    weakest={weakestSubject}
                    onPractise={handleStartPractice}
                    ranking={rankingView === 'live' ? liveRankings : topStudents}
                    rankingView={rankingView}
                    setRankingView={setRankingView}
                    isWeekly={isWeeklyData}
                    lesson={lastProgress}
                    blog={latestBlogPost}
                    openTest={activeTest && !isTestNotificationDismissed ? {
                        subject: activeTest.subject,
                        section: activeTest.is_mock && activeTest.current_section ? (allExams[activeTest.exam_type]?.sections?.[activeTest.current_section - 1]?.name || `Section ${activeTest.current_section}`) : undefined,
                        minutes: Math.floor(activeTest.time_remaining_seconds / 60),
                        onResume: () => openInWindow(`/test/${activeTest.id}`),
                        onDismiss: () => setIsTestNotificationDismissed(true),
                    } : null}
                    reports={resolvedReports}
                    dismissReports={dismissAllReports}
                    english={isIelts ? { stats: ieltsStats, recent: recentEvaluations } : null}
                />
            )}
            <Suspense fallback={null}>
                <TrustpilotReviewModal isOpen={showReviewModal} onClose={() => setShowReviewModal(false)} onSuccess={() => setShowReviewModal(false)} />
            </Suspense>
            <PWAPrompt />
        </Layout>
    );
}
