import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import { useExam } from '@/context/ExamContext';
// EXAMS import removed

import { supabase } from '@/integrations/supabase/client';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { PracticeSubjects, PracticeTests } from '@/desk/practice';
import LimitHitModal from '@/components/LimitHitModal';
import { useAuth } from '@/lib/auth';
import TrustpilotReviewModal from '@/components/TrustpilotReviewModal';

export default function Practice() {
    const navigate = useNavigate();
    const { activeExam, setActiveExam } = useExam();
    const [selectedSubject, setSelectedSubject] = useState<string>('');
    const [step, setStep] = useState(1);
    const [availableTests, setAvailableTests] = useState<any[]>([]);
    const [userSubmissions, setUserSubmissions] = useState<any[]>([]);
    const [isLoadingTests, setIsLoadingTests] = useState(false);
    const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
    const { user, loading } = useAuth();
    const [isCollectorEnabled, setIsCollectorEnabled] = useState(false);
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [userProfile, setUserProfile] = useState<any>(null);
    const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);
    const [subjectCounts, setSubjectCounts] = useState<Record<string, number>>({});
    const [solvedCounts, setSolvedCounts] = useState<Record<string, number>>({});
    const { hasReachedSubjectLimit, refreshLimit, isExplorer, getRemainingQuestions, totalPracticeCount, practiceLimit, openPricingModal } = usePlanAccess();

    // Using totalPracticeCount renamed from totalCount
    const isLimitReached = isExplorer && totalPracticeCount >= practiceLimit;

    useEffect(() => {
        const fetchCollectorSettings = async () => {
            if (!user || loading) return;
            
            const { data: settings } = await supabase
                .from('system_settings')
                .select('*')
                .eq('key', 'is_review_collector_enabled')
                .maybeSingle();

            const { data: profile } = await supabase
                .from('profiles')
                .select('has_submitted_review')
                .eq('id', user.id)
                .maybeSingle();
            
            setIsCollectorEnabled(settings?.value === true);
            setUserProfile(profile as any);
        };

        fetchCollectorSettings();
    }, [user, loading]);

    useEffect(() => {
        const fetchCounts = async () => {
            if (!activeExam || activeExam.id === 'ielts-academic' || !user) return;
            
            const counts: Record<string, number> = {};
            const solved: Record<string, number> = {};
            await Promise.all(activeExam.sections.map(async (section) => {
                const { count } = await (supabase as any)
                    .from('practice_questions')
                    .select('*', { count: 'exact', head: true })
                    .eq('subject', section.name)
                    .eq('exam_type', activeExam.id);
                counts[section.name] = count || 0;

                const { data: userResponses } = await (supabase as any)
                    .from('user_practice_responses')
                    .select('question_id, practice_questions!inner(subject, exam_type)')
                    .eq('user_id', user.id)
                    .eq('practice_questions.subject', section.name)
                    .eq('practice_questions.exam_type', activeExam.id);
                    
                if (userResponses) {
                    const uniqueQuestionIds = new Set(userResponses.map((r: any) => r.question_id));
                    solved[section.name] = uniqueQuestionIds.size;
                } else {
                    solved[section.name] = 0;
                }
            }));
            setSubjectCounts(counts);
            setSolvedCounts(solved);
        };
        fetchCounts();
    }, [activeExam, user]);

    const handleActionWithReview = (action: () => void) => {
        if (isCollectorEnabled && !userProfile?.has_submitted_review) {
            setPendingAction(() => action);
            setShowReviewModal(true);
            return;
        }
        action();
    };

    const handleSubjectSelect = async (subject: string) => {
        if (isLimitReached) {
            setIsUpgradeModalOpen(true);
            return;
        }

        setSelectedSubject(subject);

        if (activeExam?.id === 'ielts-academic') {
            if (subject === 'Speaking') {
                navigate('/speaking');
                return;
            }

            // For Reading and Listening, we now show a selection list
            if (subject === 'Academic Reading' || subject === 'Listening') {
                setIsLoadingTests(true);
                setStep(3);
                const table = subject === 'Academic Reading' ? 'reading_tests' : 'listening_tests';
                const subTable = subject === 'Academic Reading' ? 'reading_submissions' : 'listening_submissions';

                const [testsRes, subsRes] = await Promise.all([
                    (supabase as any).from(table).select('*').eq('is_mock_only', false).order('created_at', { ascending: false }),
                    (supabase as any).from(subTable).select('test_id, status').eq('user_id', (await supabase.auth.getUser()).data.user?.id)
                ]);

                if (testsRes.data) setAvailableTests(testsRes.data);
                if (subsRes.data) setUserSubmissions(subsRes.data);
                setIsLoadingTests(false);
                return;
            }

            if (subject === 'Academic Writing') {
                setIsLoadingTests(true);
                setStep(3);
                const [tasksRes, subsRes] = await Promise.all([
                    (supabase as any).from('writing_tasks').select('*').eq('is_mock_only', false).order('created_at', { ascending: false }),
                    (supabase as any).from('writing_submissions').select('task_id, status').eq('user_id', (await supabase.auth.getUser()).data.user?.id)
                ]);

                if (tasksRes.data) setAvailableTests(tasksRes.data);
                if (subsRes.data) setUserSubmissions(subsRes.data);
                setIsLoadingTests(false);
                return;
            }
        }
        // The length, topic and time are chosen together on the next page.
        const left = getRemainingQuestions(subject);
        startPractice(subject, isExplorer ? [10, 5, 1].find((n) => n <= left) ?? 1 : 10);
    };

    const handleTestSelect = (testId: string) => {
        handleActionWithReview(() => {
            if (isLimitReached || hasReachedSubjectLimit(selectedSubject)) {
                setIsUpgradeModalOpen(true);
                return;
            }
            let type = 'reading';
            if (selectedSubject === 'Listening') type = 'listening';
            if (selectedSubject === 'Academic Writing') type = 'writing';

            navigate(`/${type}/${testId}`);
        });
    };

    const startPractice = (subject: string, count: number) => {
        handleActionWithReview(() => {
            if (isLimitReached || hasReachedSubjectLimit(subject)) {
                setIsUpgradeModalOpen(true);
                return;
            }

            const params = new URLSearchParams({
                subject: subject,
                count: count.toString(),
                mode: 'practice'
            });
            navigate(`/start-test?${params.toString()}`);
        });
    };

    const subjects = activeExam?.sections?.map(section => ({
        name: section.name,
        icon: section.icon,
        total: activeExam?.id !== 'ielts-academic' 
            ? (subjectCounts[section.name] || 0) 
            : section.questionCount * 10,
        solved: activeExam?.id !== 'ielts-academic'
            ? (solvedCounts[section.name] || 0)
            : 0
    })) || [];

    const testType = selectedSubject === 'Listening' ? 'listening' : selectedSubject === 'Academic Writing' ? 'writing' : 'reading';

    return (
        <Layout isLoading={loading}>
            {step === 3 ? (
                <PracticeTests
                    subject={selectedSubject} loading={isLoadingTests} onBack={() => setStep(1)} onPick={handleTestSelect}
                    onHistory={() => navigate(`/${testType}/history`)}
                    tests={availableTests.map((test) => {
                        const subs = userSubmissions.filter(s => (s.test_id || s.task_id) === test.id);
                        const done = subs.some(s => s.status === 'completed');
                        return { id: test.id, name: test.title || `Writing task ${test.task_type}`, state: done ? 'done' as const : subs.some(s => s.status === 'in-progress') ? 'open' as const : 'new' as const };
                    })}
                />
            ) : (
                <PracticeSubjects isExplorer={isExplorer} used={totalPracticeCount} limit={practiceLimit} upgrade={openPricingModal} subjects={subjects} onSubject={handleSubjectSelect} onSaved={() => navigate('/bookmarks')} />
            )}

            {isUpgradeModalOpen && <LimitHitModal questionsUsed={totalPracticeCount} dailyLimit={practiceLimit} onClose={() => setIsUpgradeModalOpen(false)} />}
            <TrustpilotReviewModal
                isOpen={showReviewModal}
                onClose={() => setShowReviewModal(false)}
                onSuccess={() => {
                    setShowReviewModal(false);
                    setUserProfile({ ...userProfile, has_submitted_review: true });
                    if (pendingAction) {
                        pendingAction();
                        setPendingAction(null);
                    }
                }}
            />
        </Layout>
    );
}
