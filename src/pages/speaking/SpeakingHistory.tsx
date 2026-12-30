import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { SpeakingPast } from '@/desk/english';

export default function SpeakingHistory() {
    const { user, loading } = useAuth();
    const navigate = useNavigate();
    const [evaluations, setEvaluations] = useState<any[]>([]);
    const [isFetching, setIsFetching] = useState(true);

    useEffect(() => {
        if (!loading && !user) navigate('/auth');
        if (user) fetchSpeakingHistory();
    }, [user, loading]);

    const fetchSpeakingHistory = async () => {
        setIsFetching(true);
        const { data, error } = await (supabase as any)
            .from('speaking_sessions')
            .select('*, speaking_scores(overall_score)')
            .eq('candidate_id', user?.id)
            .order('started_at', { ascending: false });

        if (data) setEvaluations(data);
        setIsFetching(false);
    };

    const avgBand = evaluations.length > 0
        ? (evaluations.filter(e => e.speaking_scores?.[0]?.overall_score).reduce((acc, curr) => acc + (curr.speaking_scores?.[0]?.overall_score || 0), 0) / (evaluations.filter(e => e.speaking_scores?.[0]?.overall_score).length || 1)).toFixed(1)
        : '0.0';

    return (
        <Layout>
            <SpeakingPast calls={evaluations} loading={loading || isFetching} average={avgBand} onOpen={(id) => navigate(`/speaking/${id}`)} onNew={() => navigate('/speaking')} />
        </Layout>
    );
}
