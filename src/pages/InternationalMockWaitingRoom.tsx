import { isBocconi, mixQuestions, mockMinutes } from '@/lib/bocconi';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { Btn, plural } from '@/desk/kit';
import { WaitingRoom } from '@/desk/mocks';
import { Notice, Opening } from '@/desk/test';
import { differenceInSeconds } from 'date-fns';
import { AuthModal } from '@/components/auth/AuthModal';

interface MockSession {
    id: string;
    title: string;
    description: string;
    start_time: string;
    end_time: string;
    exam_type: string;
    max_attempts?: number;
    attempts_per_person?: number;
    duration?: number;
    config?: {
        reading_test_id?: string;
        listening_test_id?: string;
        writing_task1_id?: string;
        writing_task2_id?: string;
    };
}

export default function InternationalMockWaitingRoom() {
    const navigate = useNavigate();
    const { sessionId } = useParams();
    const { user, profile } = useAuth() as any;
    const { hasPremiumAccess } = usePlanAccess();
    const { allExams } = useExam();
    const { toast } = useToast();
    const [session, setSession] = useState<MockSession | null>(null);
    const [timeLeft, setTimeLeft] = useState<number>(0);
    const [isLocked, setIsLocked] = useState(true);
    const [isLoading, setIsLoading] = useState(true);
    const [isStarting, setIsStarting] = useState(false);
    const [isRegistered, setIsRegistered] = useState(false);
    const [isRegistering, setIsRegistering] = useState(false);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

    useEffect(() => {
        fetchActiveSession();
    }, [sessionId]);

    useEffect(() => {
        if (user && session) {
            checkRegistration();
        }
    }, [user, session]);

    const checkRegistration = async () => {
        if (!user || !session) return;
        const { data } = await (supabase as any)
            .from('session_registrations')
            .select('id')
            .eq('user_id', user.id)
            .eq('session_id', session.id)
            .maybeSingle();

        setIsRegistered(!!data);
    };

    const handleRegister = async () => {
        if (!user) {
            navigate('/auth');
            return;
        }

        if (!hasPremiumAccess) {
            // Check if session allows more attempts for free users
            const { count } = await supabase
                .from('mock_exam_submissions')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id)
                .eq('session_id', session?.id);

            const limit = session?.max_attempts || session?.attempts_per_person || 1;
            if ((count || 0) >= limit) {
                toast({
                    title: "No attempts left",
                    description: "You’ve used your attempts for this mock. Global gives you more.",
                });
                return;
            }
        }

        setIsRegistering(true);
        const { error } = await (supabase as any)
            .from('session_registrations')
            .insert({
                user_id: user.id,
                session_id: session?.id
            });

        if (error) {
            toast({
                title: "That didn’t work",
                description: error.message,
                variant: "destructive"
            });
        } else {
            setIsRegistered(true);
            toast({
                title: "Your place is saved",
                description: "Come back when the mock opens."
            });
        }
        setIsRegistering(false);
    };

    const handleStartTest = async () => {
        if (!session) return;
        
        if (!user) {
            setIsAuthModalOpen(true);
            return;
        }

        if (!hasPremiumAccess) {
            const { count } = await supabase
                .from('mock_exam_submissions')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id)
                .eq('session_id', session.id);

            const limit = session.max_attempts || session.attempts_per_person || 1;
            if ((count || 0) >= limit) {
                toast({
                    title: "No attempts left",
                    description: "You’ve used your attempts for this mock. Global gives you more.",
                });
                navigate('/mock-exams');
                return;
            }
        }

        setIsStarting(true);
        try {
            // 1. Mandatory Registration Check
            if (!isRegistered) {
                const { data: regData } = await (supabase as any)
                    .from('session_registrations')
                    .select('id')
                    .eq('user_id', user.id)
                    .eq('session_id', session.id)
                    .maybeSingle();

                if (!regData) {
                    toast({
                        title: "Save your place first",
                        description: "Then you can go in.",
                        variant: "destructive"
                    });
                    setIsStarting(false);
                    return;
                }
            }

            // 2. Attempt Limit Check (Only for live sessions)
            const isPast = new Date(session.end_time) < new Date();
            if (!isPast) {
                const { data: tests } = await (supabase as any)
                    .from('tests')
                    .select('id, status')
                    .eq('user_id', user.id)
                    .eq('session_id', session.id);

                const inProgressTest = tests?.find((t: any) => t.status === 'in_progress');
                if (inProgressTest) {
                    // LIVE MOCK: No resuming allowed! 
                    // Automatically mark it as abandoned/disqualified and force a new attempt.
                    await (supabase as any)
                        .from('tests')
                        .update({ 
                            status: 'abandoned',
                            proctoring_status: 'disqualified' 
                        })
                        .eq('id', inProgressTest.id);
                    
                    toast({
                        title: "Your first attempt is closed",
                        description: "You left a live mock, so that attempt no longer counts.",
                    });
                    
                    inProgressTest.status = 'abandoned';
                }

                // Count ALL tests that are not in_progress (including abandoned ones)
                const completedCount = tests?.filter((t: any) =>
                    t.status !== 'in_progress'
                ).length || 0;
                const limit = session.max_attempts || session.attempts_per_person || 1;

                if (completedCount >= limit) {
                    toast({
                        title: "No attempts left",
                        description: "You can take it again when it’s no longer live.",
                        variant: "default"
                    });
                    setIsStarting(false);
                    return;
                }
            }

            if (session.exam_type === 'ielts-academic') {
                navigate(`/ielts-flow/${session.id}`);
                setIsStarting(false);
                return;
            }

            // 3. Fetch pre-fed questions for this session
            const { data: sessionQuestions, error: qError } = await (supabase as any)
                .from('session_questions')
                .select('*')
                .eq('session_id', session.id)
                .order('order_index', { ascending: true });

            if (qError || !sessionQuestions || sessionQuestions.length === 0) {
                toast({
                    title: "This mock has no questions yet",
                    description: "Please write to us and we’ll look at it.",
                    variant: "destructive"
                });
                setIsStarting(false);
                return;
            }

            // 4. Create the test record linked to session_id
            const isMobile = window.innerWidth <= 768;
            const { data: test, error: testError } = await (supabase as any)
                .from('tests')
                .insert({
                    user_id: user.id,
                    session_id: session.id,
                    subject: session.title,
                    difficulty: 'mixed',
                    total_questions: sessionQuestions.length,
                    time_limit_minutes: mockMinutes(allExams[session.exam_type], session.exam_type, sessionQuestions.length, session.duration) || 100,
                    section_timing_mode: (session as any).section_timing_mode || 'section',
                    is_sections_locked: (session as any).is_sections_locked ?? true,
                    status: 'in_progress',
                    test_type: 'mock',
                    exam_type: session.exam_type,
                    is_proctored: !isMobile,
                    proctoring_status: 'passed',
                })
                .select()
                .single();

            if (testError) throw testError;

            // 4. Sort and Clone questions
            const examConfig = allExams[session.exam_type];
            const sectionOrder = examConfig?.sections.map(s => s.name) || [];

            const resolveSectionName = (name: string) => {
                if (!name || !examConfig) return name || 'General';
                const lowerName = name.toLowerCase().trim();

                // 1. Direct match with official sections
                const sectionMatch = examConfig.sections.find(s => s.name.toLowerCase() === lowerName);
                if (sectionMatch) return sectionMatch.name;

                // 2. Keyword-based heuristics (STRICT mapping to official names)
                // These must return the EXACT name as defined in examConfig.sections
                if (/math|number|algebra|function|exponen|logarithm|calculus|geometry|statistic/i.test(lowerName)) {
                    const mathSection = examConfig.sections.find(s => /math/i.test(s.name));
                    return mathSection ? mathSection.name : 'Mathematics';
                }
                if (/reasoning|text|data|problem|logic/i.test(lowerName)) {
                    const reasoningSection = examConfig.sections.find(s => /reasoning|logic/i.test(s.name));
                    return reasoningSection ? reasoningSection.name : 'Reasoning on texts and data';
                }
                if (/bio|cell|plant|ecology|animal|physiology|molecul|inheritance/i.test(lowerName)) {
                    const bioSection = examConfig.sections.find(s => /biology/i.test(s.name));
                    return bioSection ? bioSection.name : 'Biology';
                }
                if (/chem|element|reaction|periodic|nomenclature|stoichiometry|acid|base|redox|organic/i.test(lowerName)) {
                    const chemSection = examConfig.sections.find(s => /chemistry/i.test(s.name));
                    return chemSection ? chemSection.name : 'Chemistry';
                }
                if (/physic|measurement|kinematic|dynamic|fluid|thermo|electro|magnet/i.test(lowerName)) {
                    const physSection = examConfig.sections.find(s => /physic|magnet/i.test(s.name));
                    return physSection ? physSection.name : 'Physics';
                }

                // 3. Syllabus deep lookup
                for (const [sectionName, topics] of Object.entries(examConfig.syllabus)) {
                    const topicList = topics as any[];
                    if (topicList.some(t => t.name.toLowerCase() === lowerName)) {
                        const officialSec = examConfig.sections.find(s => s.name === sectionName);
                        return officialSec ? officialSec.name : sectionName;
                    }
                }

                return name;
            };

            // PRESERVE ADMIN ORDER: Sort strictly by order_index to honour the exact
            // sequence the admin set in the sessions panel.
            let sortedSessionQuestions = [...sessionQuestions].sort((a, b) =>
                (a.order_index || 0) - (b.order_index || 0)
            );
            if (isBocconi(session.exam_type)) sortedSessionQuestions = mixQuestions(sortedSessionQuestions, session.id);

            const questionsToInsert = sortedSessionQuestions.map((sq: any, idx: number) => {
                const finalSectionName = resolveSectionName(sq.section_name);
                return {
                    test_id: test.id,
                    question_number: idx + 1,
                    question_text: sq.question_text,
                    options: sq.options,
                    correct_index: sq.correct_index,
                    explanation: sq.explanation,
                    difficulty: 'mixed',
                    topic: sq.topic,
                    subject: finalSectionName,
                    section_name: finalSectionName,
                    exam_type: session.exam_type,
                    master_question_id: sq.id,
                    source_table: 'session_questions',
                    media: sq.media,
                    diagram: sq.diagram,
                    passage: sq.passage
                };
            });

            // Batch insert in chunks of 50 to avoid Supabase payload size limits
            const CHUNK_SIZE = 50;
            let insertError: any = null;
            for (let i = 0; i < questionsToInsert.length; i += CHUNK_SIZE) {
                const chunk = questionsToInsert.slice(i, i + CHUNK_SIZE);
                const { error: chunkError } = await (supabase as any)
                    .from('questions')
                    .insert(chunk);
                if (chunkError) {
                    insertError = chunkError;
                    break;
                }
            }

            if (insertError) {
                // Rollback: delete questions and the test record to prevent ghost/zombie tests
                await (supabase as any).from('questions').delete().eq('test_id', test.id);
                const { error: delError } = await (supabase as any).from('tests').delete().eq('id', test.id);

                // If RLS prevents deletion, soft-delete it so it's hidden from History and Attempts
                if (delError) {
                    await (supabase as any).from('tests').update({ 
                        status: 'abandoned',
                        proctoring_status: 'disqualified'
                    }).eq('id', test.id);
                }

                toast({
                    title: "The mock didn’t open",
                    description: `${insertError.message}. Please try again.`,
                    variant: "destructive"
                });
                setIsStarting(false);
                return;
            }

            toast({
                title: "Good luck",
                description: "The clock is running."
            });

            // RESPONSIVE ROUTING: Use sectioned runner for Mobile
            if (isMobile) {
                navigate(`/mobile/sectioned-test/${test.id}`);
            } else {
                navigate(`/test/${test.id}`);
            }
        } catch (error: any) {
            console.error("Start Test Error:", error);
            toast({
                title: "The mock didn’t open",
                description: error.message,
                variant: "destructive"
            });
        } finally {
            setIsStarting(false);
        }
    };

    const fetchActiveSession = async () => {
        setIsLoading(true);
        const { data } = await (supabase as any)
            .from('mock_sessions')
            .select('*')
            .eq('id', sessionId)
            .single();

        if (data) {
            setSession(data);
            calculateTimeLeft(data.start_time);
        } else {
            toast({
                title: "We can’t find this mock",
                description: "The link may be old.",
                variant: "destructive"
            });
        }
        setIsLoading(false);
    };

    const calculateTimeLeft = (startTime: string) => {
        const start = new Date(startTime);
        const now = new Date();
        const diff = differenceInSeconds(start, now);

        if (diff <= 0) {
            setTimeLeft(0);
            setIsLocked(false);
        } else {
            setTimeLeft(diff);
            setIsLocked(true);
        }
    };

    useEffect(() => {
        if (timeLeft > 0) {
            const timer = setInterval(() => {
                setTimeLeft((prev) => {
                    if (prev <= 1) {
                        setIsLocked(false);
                        clearInterval(timer);
                        return 0;
                    }
                    return prev - 1;
                });
            }, 1000);
            return () => clearInterval(timer);
        }
    }, [timeLeft]);

    const leave = () => navigate(user ? '/mock-exams' : '/');
    if (isLoading) return <Opening>Opening the waiting room</Opening>;
    if (!session) return <Notice title="We can’t find this mock" actions={<Btn onClick={leave}>Mock tests</Btn>}>The link may be old, or the mock was taken down.</Notice>;

    const exam = allExams[session.exam_type];
    const minutes = exam?.durationMinutes || session.duration;
    const marks = exam?.scoring;
    const sections = exam?.sections || [];
    return (
        <WaitingRoom title={session.title} about={session.description} left={timeLeft} span={Math.max(3600, timeLeft)} open={!isLocked} name={(profile as any)?.display_name} onBack={leave}
            state={!user ? 'guest' : isRegistered ? 'in' : 'new'} busy={isStarting || isRegistering} onSign={() => setIsAuthModalOpen(true)} onRegister={handleRegister} onEnter={handleStartTest}
            onShare={() => { navigator.clipboard.writeText(window.location.href); toast({ title: 'Link copied' }); }}
            facts={[
                ...(exam?.totalQuestions ? [{ n: plural(exam.totalQuestions, 'question'), t: `${minutes} minutes` }] : []),
                ...(marks ? [{ n: `+${marks.correct}, ${marks.incorrect ? `−${Math.abs(marks.incorrect)}` : 0}, ${marks.skipped || 0}`, t: 'right, wrong, skipped' }] : []),
                ...(sections.length ? [{ n: isBocconi(session.exam_type) ? '3 on a page' : plural(sections.length, 'section'), t: isBocconi(session.exam_type) ? 'subjects mixed, no way back' : 'a closed one can’t be reopened' }] : []),
                { n: 'Proctored', t: 'camera on, full screen' },
            ]}>
            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} onSuccess={() => setIsAuthModalOpen(false)} />
        </WaitingRoom>
    );
}
