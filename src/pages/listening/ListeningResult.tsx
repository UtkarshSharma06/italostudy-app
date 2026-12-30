
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { useAuth } from '@/lib/auth';
import { PaperResult } from '@/desk/english';
import { Btn, Empty, Loading, Page } from '@/desk/kit';

export default function ListeningResult() {
    const { submissionId } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const [submission, setSubmission] = useState<any>(null);
    const [test, setTest] = useState<any>(null);
    const [questions, setQuestions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (submissionId && user) {
            fetchResult();
        }
    }, [submissionId, user]);

    const fetchResult = async () => {
        try {
            // Fetch Submission
            const { data: subData, error: subError } = await supabase
                .from('listening_submissions')
                .select('*')
                .eq('id', submissionId)
                .single();

            if (subError) throw subError;
            setSubmission(subData);

            // Fetch Test Details
            const { data: testData, error: testError } = await supabase
                .from('listening_tests')
                .select('*')
                .eq('id', subData.test_id)
                .single();

            if (testError) throw testError;
            setTest(testData);

            // Fetch Parts and Questions
            const { data: partData } = await supabase
                .from('listening_parts')
                .select('id')
                .eq('test_id', subData.test_id);

            if (partData && partData.length > 0) {
                const partIds = partData.map(p => p.id);
                const { data: qData } = await supabase
                    .from('listening_questions')
                    .select('*')
                    .in('part_id', partIds)
                    .order('order_index');

                if (qData) setQuestions(qData);
            }

        } catch (error) {
            console.error('Error fetching results:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) return <Layout><Page><Loading rows={6} /></Page></Layout>;
    if (!submission || !test) {
        return <Layout><Page><Empty title="This result isn’t here any more" action={<Btn onClick={() => navigate('/history')}>Open history</Btn>} /></Page></Layout>;
    }

    const checkIsCorrect = (q: any, userAns: any) => {
        const correctAns = q.correct_answer || '';
        if (!userAns) return false;

        if (Array.isArray(userAns)) {
            const userSorted = [...userAns].map(s => s.trim().toLowerCase()).sort().join(',');
            const correctSorted = correctAns.split(',').map(s => s.trim().toLowerCase()).sort().join(',');
            return userSorted === correctSorted;
        } else {
            return userAns.trim().toLowerCase() === correctAns.trim().toLowerCase();
        }
    };

    return (
        <Layout>
            <PaperResult kind="Listening" title={test.title} date={submission.created_at} score={submission.score || 0} questions={questions} answers={submission.answers || {}}
                right={checkIsCorrect} onBack={() => navigate('/history')} onMore={() => navigate('/subjects')} />
        </Layout>
    );
}
