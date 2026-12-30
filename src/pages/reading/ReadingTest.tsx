import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/lib/auth';
import { Gone, ReadingPage, Wait } from '@/desk/english';

export default function ReadingTest({
    overrideId,
    onComplete,
    isMockSession = false,
    mockSubmissionId
}: {
    overrideId?: string;
    onComplete?: () => void;
    isMockSession?: boolean;
    mockSubmissionId?: string | null;
}) {
    const { testId: paramTestId } = useParams();
    const testId = overrideId || paramTestId;
    const navigate = useNavigate();
    const { toast } = useToast();
    const { user } = useAuth();
    const [test, setTest] = useState<any>(null);
    const [passages, setPassages] = useState<any[]>([]);
    const [questions, setQuestions] = useState<any[]>([]);
    const [currentPassageIndex, setCurrentPassageIndex] = useState(0);
    const [answers, setAnswers] = useState<Record<string, string>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [timeLeft, setTimeLeft] = useState(60 * 60); // 60 minutes
    const [submissionId, setSubmissionId] = useState<string | null>(null);

    // Always the latest version, so the clock hands in the answers that are on the page.
    const submitNow = useRef(() => {});
    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 0) {
                    clearInterval(timer);
                    submitNow.current();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    const handleSubmit = async () => {
        if (!testId || !user) return;
        try {
            // Calculate score
            let score = 0;
            questions.forEach(q => {
                const userAns = answers[q.id];
                const correctAns = q.correct_answer || '';

                if (!userAns) return;

                if (Array.isArray(userAns)) {
                    // Multi-select or multi-part answer
                    const userSorted = [...userAns].map(s => s.trim().toLowerCase()).sort().join(',');
                    const correctSorted = correctAns.split(',').map(s => s.trim().toLowerCase()).sort().join(',');
                    if (userSorted === correctSorted) score++;
                } else {
                    if (userAns.trim().toLowerCase() === correctAns.trim().toLowerCase()) {
                        score++;
                    }
                }
            });

            let submissionResult;
            if (submissionId) {
                const { data, error } = await supabase.from('reading_submissions').update({
                    answers,
                    score,
                    status: 'completed'
                }).eq('id', submissionId).select().single();

                if (error && error.message.includes('column "status" of relation "reading_submissions" does not exist')) {
                    console.warn("Schema mismatch: 'status' column missing. Retrying without it...");
                    const { data: retryData, error: retryError } = await supabase.from('reading_submissions').update({
                        answers,
                        score
                    }).eq('id', submissionId).select().single();
                    if (retryError) throw retryError;
                    submissionResult = retryData;
                } else if (error) {
                    throw error;
                } else {
                    submissionResult = data;
                }
            } else {
                const { data, error } = await supabase.from('reading_submissions').insert({
                    user_id: user.id,
                    test_id: testId,
                    answers,
                    score,
                    status: 'completed'
                }).select().single();

                if (error && error.message.includes('column "status" of relation "reading_submissions" does not exist')) {
                    console.warn("Schema mismatch: 'status' column missing. Retrying without it...");
                    const { data: retryData, error: retryError } = await supabase.from('reading_submissions').insert({
                        user_id: user.id,
                        test_id: testId,
                        answers,
                        score
                    }).select().single();
                    if (retryError) throw retryError;
                    submissionResult = retryData;
                } else if (error) {
                    throw error;
                } else {
                    submissionResult = data;
                }
            }

            // Link back to mock exam submission if applicable
            if (submissionResult && mockSubmissionId) {
                await (supabase as any)
                    .from('mock_exam_submissions')
                    .update({ reading_submission_id: submissionResult.id })
                    .eq('id', mockSubmissionId);
            }

            toast({ title: "Success", description: "Reading section completed." });

            if (isMockSession && onComplete) {
                onComplete();
            } else {
                navigate(`/reading/results/${submissionResult.id}`);
            }

        } catch (error: any) {
            console.error('Submit error:', error);
            toast({ title: "Error", description: "Failed to submit test.", variant: "destructive" });
        }
    };

    useEffect(() => {
        if (!testId) return;
        fetchData();
    }, [testId]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            // Fetch Test Details
            const { data: testData } = await supabase.from('reading_tests').select('*').eq('id', testId).single();
            setTest(testData);

            // Fetch Passages
            const { data: passageData } = await supabase
                .from('reading_passages')
                .select('*')
                .eq('test_id', testId)
                .order('order_index');

            if (passageData) {
                setPassages(passageData);

                // Fetch Questions for ALL passages
                const passageIds = passageData.map(p => p.id);
                const { data: qData } = await supabase
                    .from('reading_questions')
                    .select('*')
                    .in('passage_id', passageIds)
                    .order('order_index');

                if (qData) {
                    // Fetch user's bookmarks for these questions
                    const questionIds = qData.map(q => q.id);
                    const { data: bookmarksData } = await supabase
                        .from('bookmarked_questions')
                        .select('question_id, is_reported_by_user')
                        .eq('user_id', user.id)
                        .in('question_id', questionIds);

                    const bookmarkInfo = new Map(bookmarksData?.map(b => [b.question_id, b]) || []);
                    setQuestions(qData.map(q => {
                        const b = bookmarkInfo.get(q.id);
                        return {
                            ...q,
                            is_saved: !!b,
                            is_reported_by_user: b?.is_reported_by_user || false,
                            is_corrected: q.is_corrected || false
                        };
                    }));
                }

                // Create in-progress submission
                if (user) {
                    const { data: subData, error: subError } = await supabase.from('reading_submissions').insert({
                        user_id: user.id,
                        test_id: testId,
                        status: 'in-progress',
                        answers: {}
                    }).select().single();

                    if (subError && subError.message.includes('column "status" of relation "reading_submissions" does not exist')) {
                        console.warn("Schema mismatch: 'status' column missing. Retrying without it...");
                        const { data: retryData } = await supabase.from('reading_submissions').insert({
                            user_id: user.id,
                            test_id: testId,
                            answers: {}
                        }).select().single();
                        if (retryData) setSubmissionId(retryData.id);
                    } else if (subData) {
                        setSubmissionId(subData.id);
                    }
                }
            }

        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to load reading test.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnswerChange = (questionId: string, value: string) => {
        setAnswers(prev => ({ ...prev, [questionId]: value }));
    };

    const handleBookmark = async (question: any) => {
        if (!user) {
            toast({ title: "Auth Required", description: "Log in to bookmark items." });
            return;
        }

        if (question.is_saved) {
            if (question.is_reported_by_user && !question.is_corrected) {
                toast({
                    title: "Action Restricted",
                    description: "This bookmark is mandatory until the reported issue is resolved.",
                    variant: "destructive"
                });
                return;
            }
            toast({ title: "Already Saved", description: "This question is already in your bookmarks." });
            return;
        }

        try {
            const { error } = await supabase.from('bookmarked_questions').insert({
                user_id: user.id,
                question_id: question.id
            });

            if (error) throw error;

            // Update local state
            setQuestions(prev => prev.map(q =>
                q.id === question.id ? { ...q, is_saved: true } : q
            ));

            toast({ title: "Saved", description: "Added to your bookmarks." });
        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to save bookmark.", variant: "destructive" });
        }
    };

    const handleReport = async (question: any, reason: string) => {
        if (!reason || !user) return;

        try {
            const { error: reportError } = await (supabase as any)
                .from('question_reports')
                .insert({
                    user_id: user.id,
                    question_id: question.id,
                    master_question_id: question.id,
                    source_table: 'reading_questions',
                    reason: reason
                });

            if (reportError) throw reportError;

            // Auto-bookmark
            if (!question.is_saved) {
                await supabase.from('bookmarked_questions').insert({
                    user_id: user.id,
                    question_id: question.id,
                    is_reported_by_user: true
                });

                setQuestions(prev => prev.map(q =>
                    q.id === question.id ? { ...q, is_saved: true, is_reported_by_user: true } : q
                ));
            } else {
                await supabase.from('bookmarked_questions')
                    .update({ is_reported_by_user: true })
                    .eq('user_id', user.id)
                    .eq('question_id', question.id);

                setQuestions(prev => prev.map(q =>
                    q.id === question.id ? { ...q, is_reported_by_user: true } : q
                ));
            }

            toast({ title: "Report Submitted", description: "Thank you for helping us improve." });
        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to submit report.", variant: "destructive" });
        }
    };

    submitNow.current = handleSubmit;

    const leave = () => navigate('/subjects');
    if (isLoading) return <Wait />;
    if (!passages.length) return <Gone onBack={leave} />;

    return (
        <ReadingPage mock={isMockSession} onLeave={leave} onFinish={handleSubmit} left={timeLeft}
            parts={passages} at={currentPassageIndex} onPart={setCurrentPassageIndex} questions={questions} partOf={(q) => q.passage_id}
            answers={answers} onAnswer={handleAnswerChange} onSave={handleBookmark} onReport={handleReport} />
    );
}
