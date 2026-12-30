import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/lib/auth';
import { Gone, ListeningPage, Wait } from '@/desk/english';

export default function ListeningTest({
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
    const audioRef = useRef<HTMLAudioElement>(null);

    const [test, setTest] = useState<any>(null);
    const [parts, setParts] = useState<any[]>([]);
    const [questions, setQuestions] = useState<any[]>([]);
    const [currentPartIndex, setCurrentPartIndex] = useState(0);
    const [answers, setAnswers] = useState<Record<string, any>>({});
    const [isLoading, setIsLoading] = useState(true);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(1);
    const [submissionId, setSubmissionId] = useState<string | null>(null);

    useEffect(() => {
        if (!testId) return;
        fetchData();
    }, [testId]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        let animationFrame: number;

        const updateProgress = () => {
            if (audio.duration) {
                setCurrentTime(audio.currentTime);
                if (duration !== audio.duration) setDuration(audio.duration);
            }
            if (isPlaying) {
                animationFrame = requestAnimationFrame(updateProgress);
            }
        };

        const handleEnded = () => {
            setIsPlaying(false);
            cancelAnimationFrame(animationFrame);
        };

        const handleLoaded = () => {
            setDuration(audio.duration);
            setCurrentTime(audio.currentTime);
        };

        audio.addEventListener('play', () => {
            animationFrame = requestAnimationFrame(updateProgress);
        });
        audio.addEventListener('pause', () => {
            cancelAnimationFrame(animationFrame);
        });
        audio.addEventListener('ended', handleEnded);
        audio.addEventListener('loadedmetadata', handleLoaded);
        audio.addEventListener('canplay', handleLoaded);

        // If audio is already loaded/playing (e.g. state change)
        if (audio.duration) handleLoaded();
        if (!audio.paused) animationFrame = requestAnimationFrame(updateProgress);

        return () => {
            cancelAnimationFrame(animationFrame);
            audio.removeEventListener('ended', handleEnded);
            audio.removeEventListener('loadedmetadata', handleLoaded);
            audio.removeEventListener('canplay', handleLoaded);
        };
    }, [currentPartIndex, isPlaying]);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = volume;
        }
    }, [volume]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const { data: testData } = await supabase.from('listening_tests').select('*').eq('id', testId).single();
            setTest(testData);

            const { data: partData } = await supabase.from('listening_parts').select('*').eq('test_id', testId).order('order_index');

            if (partData) {
                setParts(partData);
                const partIds = partData.map(p => p.id);
                const { data: qData } = await supabase.from('listening_questions').select('*').in('part_id', partIds).order('order_index');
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
                            is_reported_by_user: (b as any)?.is_reported_by_user || false,
                            is_corrected: q.is_corrected || false
                        };
                    }));
                }

                if (user) {
                    const { data: subData, error: subError } = await supabase.from('listening_submissions').insert({
                        user_id: user.id,
                        test_id: testId,
                        status: 'in-progress',
                        answers: {}
                    }).select().single();

                    if (subError && subError.message.includes('column "status" of relation "listening_submissions" does not exist')) {
                        console.warn("Schema mismatch: 'status' column missing. Retrying without it...");
                        const { data: retryData } = await supabase.from('listening_submissions').insert({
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
            toast({ title: "Error", description: "Failed to load listening test.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnswerChange = (questionId: string, value: any) => {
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
                question_id: question.id,
                master_question_id: question.id,
                source_table: 'listening_questions',
                exam_type: 'ielts' // Default for this component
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
                    source_table: 'listening_questions',
                    reason: reason
                });

            if (reportError) throw reportError;

            // Auto-bookmark
            if (!question.is_saved) {
                await supabase.from('bookmarked_questions').insert({
                    user_id: user.id,
                    question_id: question.id,
                    master_question_id: question.id,
                    source_table: 'listening_questions',
                    exam_type: 'ielts',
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

    const togglePlayPause = () => {
        const audio = audioRef.current;
        if (!audio) return;

        if (isPlaying) {
            audio.pause();
        } else {
            audio.play();
        }
        setIsPlaying(!isPlaying);
    };

    const skipTime = (seconds: number) => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + seconds));
    };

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
                    const userSorted = [...userAns].map(s => String(s).trim().toLowerCase()).sort().join(',');
                    const correctSorted = correctAns.split(',').map(s => s.trim().toLowerCase()).sort().join(',');
                    if (userSorted === correctSorted) score++;
                } else {
                    if (String(userAns).trim().toLowerCase() === correctAns.trim().toLowerCase()) {
                        score++;
                    }
                }
            });

            let submissionResult;
            if (submissionId) {
                const { data, error } = await supabase.from('listening_submissions').update({
                    answers,
                    score,
                    status: 'completed'
                }).eq('id', submissionId).select().single();

                if (error && error.message.includes('column "status" of relation "listening_submissions" does not exist')) {
                    console.warn("Schema mismatch: 'status' column missing. Retrying without it...");
                    const { data: retryData, error: retryError } = await supabase.from('listening_submissions').update({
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
                const { data, error } = await supabase.from('listening_submissions').insert({
                    user_id: user.id,
                    test_id: testId,
                    answers,
                    score,
                    status: 'completed'
                }).select().single();

                if (error && error.message.includes('column "status" of relation "listening_submissions" does not exist')) {
                    console.warn("Schema mismatch: 'status' column missing. Retrying without it...");
                    const { data: retryData, error: retryError } = await supabase.from('listening_submissions').insert({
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
                    .update({ listening_submission_id: (submissionResult as any).id })
                    .eq('id', mockSubmissionId);
            }

            toast({ title: "Success", description: "Listening section completed." });

            if (isMockSession && onComplete) {
                onComplete();
            } else {
                navigate(`/listening/results/${submissionResult.id}`);
            }

        } catch (error: any) {
            console.error('Submit error:', error);
            toast({ title: "Error", description: "Failed to submit test.", variant: "destructive" });
        }
    };

    const leave = () => navigate('/subjects');
    if (isLoading) return <Wait />;
    if (!parts.length) return <Gone onBack={leave} />;

    return (
        <ListeningPage mock={isMockSession} onLeave={leave} onFinish={handleSubmit}
            parts={parts} at={currentPartIndex} onPart={(i) => { setIsPlaying(false); setCurrentPartIndex(i); }} questions={questions} partOf={(q) => q.part_id}
            answers={answers} onAnswer={handleAnswerChange} onSave={handleBookmark} onReport={handleReport}
            audio={{
                playing: isPlaying, time: currentTime, length: duration, onPlay: togglePlayPause, onSkip: skipTime, volume, onVolume: setVolume,
                onSeek: (s) => { setCurrentTime(s); if (audioRef.current) audioRef.current.currentTime = s; },
            }}>
            <audio ref={audioRef} src={parts[currentPartIndex]?.audio_url} className="hidden" />
        </ListeningPage>
    );
}
