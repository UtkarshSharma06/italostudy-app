import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import Layout from '@/components/Layout';
import { useToast } from "@/hooks/use-toast";
import { Gone, Wait, WritingMarked, WritingPage, WritingSent } from '@/desk/english';

export default function WritingTest({
    overrideId,
    overrideId2,
    onComplete,
    isMockSession = false,
    mockSubmissionId
}: {
    overrideId?: string;
    overrideId2?: string;
    onComplete?: () => void;
    isMockSession?: boolean;
    mockSubmissionId?: string | null;
}) {
    const { taskId: paramTaskId, submissionId: paramSubmissionId } = useParams();
    const taskId = overrideId || paramTaskId;
    const submissionId = paramSubmissionId;
    const { user } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();

    const [task, setTask] = useState<any>(null);
    const [content, setContent] = useState('');
    const [wordCount, setWordCount] = useState(0);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [timeElapsed, setTimeElapsed] = useState(0);
    const [feedback, setFeedback] = useState<any>(null);
    const [submissionDate, setSubmissionDate] = useState<string | null>(null);
    const [hasPendingSubmission, setHasPendingSubmission] = useState(false);
    const [currentSubmissionId, setCurrentSubmissionId] = useState<string | null>(submissionId || null);

    useEffect(() => {
        fetchData();

        // Timer - only if not viewing result
        if (!submissionId) {
            const interval = setInterval(() => {
                setTimeElapsed(prev => prev + 1);
            }, 1000);
            return () => clearInterval(interval);
        }
    }, [taskId, submissionId]);

    useEffect(() => {
        const words = content.trim().split(/\s+/).filter(w => w.length > 0);
        setWordCount(words.length);
    }, [content]);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            if (submissionId) {
                // Fetch existing submission and task
                const { data: subData, error: subError } = await supabase
                    .from('writing_submissions')
                    .select('*, writing_tasks(*), writing_feedback(*)')
                    .eq('id', submissionId)
                    .single();

                if (subError) throw subError;
                if (subData) {
                    setTask(subData.writing_tasks);
                    setContent(subData.content);
                    setSubmissionDate(subData.created_at);

                    if (subData.status === 'pending') {
                        setFeedback({ manual_pending: true });
                    } else if (subData.writing_feedback) {
                        setFeedback(subData.writing_feedback);
                    }
                }
            } else if (taskId) {
                // Check if user has a pending submission for this task
                const { data: existingSub } = await supabase
                    .from('writing_submissions')
                    .select('id, status, created_at, content')
                    .eq('task_id', taskId)
                    .eq('user_id', user!.id)
                    .eq('status', 'pending')
                    .maybeSingle();

                if (existingSub) {
                    setHasPendingSubmission(true);
                    setContent(existingSub.content);
                    setSubmissionDate(existingSub.created_at);
                    setFeedback({ manual_pending: true });

                    const { data: taskData } = await supabase.from('writing_tasks').select('*').eq('id', taskId).single();
                    if (taskData) setTask(taskData);
                } else {
                    const { data: taskData } = await (supabase as any).from('writing_tasks').select('*').eq('id', taskId).single();
                    if (taskData) setTask(taskData);

                    if (isMockSession && overrideId2) {
                        // Potential logic for dual task loading
                    }

                    // Create in-progress submission with fallback for missing schema columns
                    if (user) {
                        const { data: subData, error: subError } = await supabase.from('writing_submissions').insert({
                            user_id: user.id,
                            task_id: taskId,
                            status: 'in-progress',
                            content: '',
                            is_mock_exam: isMockSession,
                            mock_submission_id: mockSubmissionId
                        }).select().single();

                        if (subError && subError.message.includes('column "status" of relation "writing_submissions" does not exist')) {
                            console.warn("Schema mismatch detected: 'status' column missing. Retrying without it...");
                            const { data: retryData } = await supabase.from('writing_submissions').insert({
                                user_id: user.id,
                                task_id: taskId,
                                content: '',
                                created_at: new Date().toISOString(),
                                is_mock_exam: isMockSession,
                                mock_submission_id: mockSubmissionId
                            }).select().single();
                            if (retryData) setCurrentSubmissionId(retryData.id);
                        } else if (subData) {
                            setCurrentSubmissionId(subData.id);
                        }
                    }
                }
            }
        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to load writing data.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!user || !task) return;
        if (wordCount < task.min_words) {
            toast({
                title: "Word Count Too Low",
                description: `You need at least ${task.min_words} words. Current: ${wordCount}`,
                variant: "destructive"
            });
            return;
        }

        setIsSubmitting(true);
        try {
            // Save or Update submission with 'pending' status
            let submission;
            if (currentSubmissionId) {
                const { data, error } = await supabase
                    .from('writing_submissions')
                    .update({
                        content,
                        word_count: wordCount,
                        status: 'pending' // Set to pending for manual evaluation
                    })
                    .eq('id', currentSubmissionId)
                    .select()
                    .single();

                if (error && error.message.includes('column "status" of relation "writing_submissions" does not exist')) {
                    const { data: retryData, error: retryError } = await supabase
                        .from('writing_submissions')
                        .update({ content, word_count: wordCount })
                        .eq('id', currentSubmissionId)
                        .select().single();
                    if (retryError) throw retryError;
                    submission = retryData;
                } else if (error) {
                    throw error;
                } else {
                    submission = data;
                }
            } else {
                const { data, error } = await supabase
                    .from('writing_submissions')
                    .insert({
                        user_id: user.id,
                        task_id: task.id,
                        content,
                        word_count: wordCount,
                        status: 'pending',
                        is_mock_exam: isMockSession,
                        mock_submission_id: mockSubmissionId
                    })
                    .select()
                    .single();

                if (error && error.message.includes('column "status" of relation "writing_submissions" does not exist')) {
                    const { data: retryData, error: retryError } = await supabase
                        .from('writing_submissions')
                        .insert({
                            user_id: user.id,
                            task_id: task.id,
                            content,
                            word_count: wordCount
                        })
                        .select().single();
                    if (retryError) throw retryError;
                    submission = retryData;
                } else if (error) {
                    throw error;
                } else {
                    submission = data;
                }
            }

            // Link back to mock_exam_submissions if applicable
            if (submission && mockSubmissionId) {
                await (supabase as any)
                    .from('mock_exam_submissions')
                    .update({ writing_submission_id: submission.id })
                    .eq('id', mockSubmissionId);
            }

            // Success state - Show pending message
            setFeedback({ manual_pending: true });
            toast({
                title: "Submission Received!",
                description: isMockSession ? "Writing section completed." : "A real IELTS examiner will evaluate your band score within 2 days.",
                duration: 5000
            });

            if (isMockSession && onComplete) {
                onComplete();
            }

        } catch (error: any) {
            console.error(error);
            toast({ title: "Error", description: error.message, variant: "destructive" });
        } finally {
            setIsSubmitting(false);
        }
    };

    const history = () => navigate('/writing/history');
    if (isLoading) return <Wait>{submissionId ? 'Opening your result' : 'Opening your task'}</Wait>;
    if (!task) return <Gone onBack={() => navigate(submissionId ? '/history' : '/subjects')} />;
    if (feedback?.manual_pending) return <WritingSent onHistory={history} />;
    if (submissionId) {
        return <Layout><WritingMarked task={task} text={content} words={wordCount} date={submissionDate} feedback={feedback} onBack={history} /></Layout>;
    }

    return <WritingPage mock={isMockSession} onLeave={() => navigate('/subjects')} task={task} text={content} onText={setContent} words={wordCount} time={timeElapsed} busy={isSubmitting} onSend={handleSubmit} />;
}
