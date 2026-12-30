import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import ReadingTest from './reading/ReadingTest';
import ListeningTest from './listening/ListeningTest';
import WritingTest from './writing/WritingTest';
import { Device } from '@capacitor/device';
import MobileIELTSPlayer from '@/mobile/pages/MobileIELTSPlayer';
import { EnglishDone, Wait } from '@/desk/english';

type IELTSStep = 'loading' | 'listening' | 'reading' | 'writing' | 'finished';

interface MockSession {
    id: string;
    title: string;
    config: {
        reading_test_id?: string;
        listening_test_id?: string;
        writing_task1_id?: string;
        writing_task2_id?: string;
    };
}

export default function IELTSFlow() {
    const { sessionId } = useParams();
    const navigate = useNavigate();
    const [step, setStep] = useState<IELTSStep>('loading');
    const [session, setSession] = useState<MockSession | null>(null);
    const [mockSubmissionId, setMockSubmissionId] = useState<string | null>(null);
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkMobile = async () => {
            const info = await Device.getInfo();
            setIsMobile(info.platform !== 'web');
        };
        checkMobile();
    }, []);

    useEffect(() => {
        if (sessionId) {
            fetchSession();
        }
    }, [sessionId]);

    const fetchSession = async () => {
        const { data, error } = await (supabase as any)
            .from('mock_sessions')
            .select('*')
            .eq('id', sessionId)
            .single();

        if (data) {
            setSession(data);

            // Create mock_exam_submission record
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { data: mockSubmission, error: submissionError } = await (supabase as any)
                    .from('mock_exam_submissions')
                    .insert({
                        user_id: user.id,
                        session_id: sessionId,
                        status: 'pending',
                        started_at: new Date().toISOString()
                    })
                    .select()
                    .single();

                if (mockSubmission) {
                    setMockSubmissionId((mockSubmission as any).id);
                }
            }

            setStep('listening');
        } else {
            navigate('/mock-exams');
        }
    };

    const handleStepComplete = () => {
        // Transitioning to next assessment phase
        if (step === 'listening') setStep('reading');
        else if (step === 'reading') setStep('writing');
        else if (step === 'writing') setStep('finished');
    };

    if (step === 'loading') return <Wait>Opening your mock</Wait>;
    if (step === 'finished') return <EnglishDone onNext={() => navigate('/history')} />;

    return (
        <div className="min-h-screen bg-background">
            {step === 'listening' && session?.config.listening_test_id && (
                isMobile ? (
                    <MobileIELTSPlayer
                        overrideId={session.config.listening_test_id}
                        isMockSession={true}
                        mockSubmissionId={mockSubmissionId}
                        onComplete={handleStepComplete}
                    />
                ) : (
                    <ListeningTest
                        // @ts-ignore
                        overrideId={session.config.listening_test_id}
                        onComplete={handleStepComplete}
                        isMockSession={true}
                        mockSubmissionId={mockSubmissionId}
                    />
                )
            )}
            {step === 'reading' && session?.config.reading_test_id && (
                isMobile ? (
                    <MobileIELTSPlayer
                        overrideId={session.config.reading_test_id}
                        isMockSession={true}
                        mockSubmissionId={mockSubmissionId}
                        onComplete={handleStepComplete}
                    />
                ) : (
                    <ReadingTest
                        // @ts-ignore
                        overrideId={session.config.reading_test_id}
                        onComplete={handleStepComplete}
                        isMockSession={true}
                        mockSubmissionId={mockSubmissionId}
                    />
                )
            )}
            {step === 'writing' && session?.config.writing_task1_id && (
                isMobile ? (
                    <MobileIELTSPlayer
                        overrideId={session.config.writing_task1_id}
                        overrideId2={session.config.writing_task2_id}
                        isMockSession={true}
                        mockSubmissionId={mockSubmissionId}
                        onComplete={handleStepComplete}
                    />
                ) : (
                    <WritingTest
                        // @ts-ignore
                        overrideId={session.config.writing_task1_id}
                        overrideId2={session.config.writing_task2_id}
                        onComplete={handleStepComplete}
                        isMockSession={true}
                        mockSubmissionId={mockSubmissionId}
                    />
                )
            )}
        </div>
    );
}
