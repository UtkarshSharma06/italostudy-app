import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { Btn, Empty, Loading, Page } from '@/desk/kit';
import { BandResult } from '@/desk/mocks';

interface MockSubmission {
    id: string;
    started_at: string;
    overall_band: number;
    reading_band: number;
    listening_band: number;
    writing_band: number;
    status: string;
    mock_sessions: {
        title: string;
    };
    reading_submissions: any;
    listening_submissions: any;
    writing_submissions: any;
    writing_feedback: any[];
}

export default function MockExamResults() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [submission, setSubmission] = useState<MockSubmission | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (id) fetchSubmission();
    }, [id]);

    const fetchSubmission = async () => {
        const { data, error } = await (supabase as any)
            .from('mock_exam_submissions')
            .select(`
                *,
                mock_sessions(title),
                reading_submissions(*),
                listening_submissions(*),
                writing_submissions(*)
            `)
            .eq('id', id)
            .single();

        if (data) {
            // Fetch writing feedback separately as it's linked to writing_submission
            let feedback = [];
            if ((data as any).writing_submission_id) {
                const { data: fb } = await supabase
                    .from('writing_feedback')
                    .select('*')
                    .eq('submission_id', (data as any).writing_submission_id);
                feedback = fb || [];
            }

            setSubmission({
                ...data,
                writing_feedback: feedback
            } as any as MockSubmission);
        }
        setLoading(false);
    };

    if (loading) return <Layout><Loading /></Layout>;
    if (!submission) return <Layout><Page><Empty title="We can’t find this result" action={<Btn onClick={() => navigate('/history')}>History</Btn>} /></Page></Layout>;

    const fb = submission.writing_feedback?.[0];
    return (
        <Layout>
            <BandResult title={submission.mock_sessions?.title} date={submission.started_at} overall={submission.overall_band} waiting={submission.status === 'pending'} onBack={() => navigate('/history')}
                parts={[
                    { name: 'Listening', score: submission.listening_submissions?.score !== undefined ? `${submission.listening_submissions?.score} of 40` : undefined, band: submission.listening_band },
                    { name: 'Reading', score: submission.reading_submissions?.score !== undefined ? `${submission.reading_submissions?.score} of 40` : undefined, band: submission.reading_band },
                    { name: 'Writing', band: submission.status === 'pending' ? 'Being marked' : submission.writing_band },
                ]}
                feedback={fb ? { marks: [{ t: 'Answering the task', n: fb.task_achievement_score }, { t: 'Order and links', n: fb.coherence_score }, { t: 'Vocabulary', n: fb.lexical_score }, { t: 'Grammar', n: fb.grammar_score }], text: fb.feedback_text } : null} />
        </Layout>
    );
}
