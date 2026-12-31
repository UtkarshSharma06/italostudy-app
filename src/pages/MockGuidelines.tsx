import { isBocconi } from '@/lib/bocconi';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useExam } from '@/context/ExamContext';
import { useAuth } from '@/lib/auth';
import { MockRules } from '@/desk/mocks';
import { Opening } from '@/desk/test';
import { useToast } from '@/hooks/use-toast';
import { useIsMobile } from '@/hooks/use-mobile';
import { useActiveTest } from '@/hooks/useActiveTest';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { usePricing } from '@/context/PricingContext';

export default function MockGuidelines() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const { allExams } = useExam();
    const { profile } = useAuth();
    const { toast } = useToast();
    const isMobile = useIsMobile();
    const { activeTest } = useActiveTest();
    const { hasReachedMockLimit } = usePlanAccess();
    const { openPricingModal } = usePricing();
    
    const sessionId = searchParams.get('session_id');
    const examTypeParam = searchParams.get('exam_type');
    
    const [session, setSession] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [isAccepted, setIsAccepted] = useState(false);

    useEffect(() => {
        if (sessionId) {
            fetchSession();
        } else {
            setLoading(false);
        }
    }, [sessionId]);

    const fetchSession = async () => {
        try {
            const { data, error } = await supabase
                .from('mock_sessions')
                .select('*')
                .eq('id', sessionId)
                .single();
            
            if (data) setSession(data);
        } catch (error) {
            console.error('Error fetching session:', error);
        } finally {
            setLoading(false);
        }
    };

    const [proctorMode, setProctorMode] = useState<'standard' | 'proctor' | null>('standard');

    useEffect(() => {
        if (isMobile && proctorMode === 'proctor') {
            setProctorMode('standard');
        }
        // Force proctor mode for official live sessions on desktop
        if (!isMobile && session?.is_official) {
            setProctorMode('proctor');
        }
    }, [isMobile, proctorMode, session]);

    const handleStart = () => {
        if (hasReachedMockLimit()) {
            openPricingModal();
            return;
        }

        if (!isAccepted) {
            toast({
                title: "One thing left",
                description: "Tick the box to say you’ve read the rules.",
                variant: "destructive"
            });
            return;
        }

        if (!proctorMode) {
            toast({
                title: "One thing left",
                description: "Choose Standard or Proctored.",
                variant: "destructive"
            });
            return;
        }

        if (activeTest) {
            toast({
                title: 'You have a test open',
                description: 'Finish it first. You’ll find it on Home.',
                variant: 'destructive',
            });
            return;
        }

        const params = new URLSearchParams({
            mode: 'mock',
            full_exam: 'true',
            session_id: sessionId || '',
            practice_mode: 'true',
            proctored: proctorMode === 'proctor' ? 'true' : 'false'
        });
        navigate(`/start-test?${params.toString()}`);
    };

    const finalExamType = examTypeParam || session?.exam_type || 'cent-s-prep';
    const examConfig = allExams[finalExamType];
    
    // Scoring defaults if not from config
    const scoring = examConfig?.scoring || {
        correct: 1,
        incorrect: 0,
        skipped: 0
    };

    if (loading) return <Opening>Opening the mock</Opening>;

    const minutes = (session?.duration && session.duration !== 120 && !isBocconi(finalExamType)) ? session.duration : examConfig?.durationMinutes;
    const isLive = session && new Date(session.start_time) < new Date() && new Date(session.end_time) > new Date();
    return (
        <MockRules oneClock={session?.section_timing_mode === 'total' && !/imat/i.test(finalExamType)} exam={finalExamType} title={session?.title || examConfig?.name || 'Mock test'} questions={examConfig?.totalQuestions} minutes={minutes} sections={examConfig?.sections || []} marks={scoring}
            name={profile?.display_name || 'Student'} photo={(profile as any)?.avatar_url} mode={proctorMode} setMode={setProctorMode} official={Boolean(session?.is_official && !isMobile)}
            ready={isAccepted} setReady={setIsAccepted} onBack={() => navigate('/mock-exams')} onStart={handleStart} closes={isLive ? session.end_time : undefined} />
    );
}
