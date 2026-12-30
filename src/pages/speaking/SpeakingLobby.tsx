import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import Layout from '@/components/Layout';
import { useToast } from '@/hooks/use-toast';
import { SpeakingHome } from '@/desk/english';

export default function SpeakingLobby() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [isSearching, setIsSearching] = useState(false);
    const [searchTime, setSearchTime] = useState(0);

    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isSearching) {
            interval = setInterval(() => setSearchTime(prev => prev + 1), 1000);
        } else {
            setSearchTime(0);
        }
        return () => clearInterval(interval);
    }, [isSearching]);

    useEffect(() => {
        if (!isSearching || !user) return;

        const channel = supabase
            .channel('speaking_matchmaking')
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'speaking_sessions',
                filter: `interviewer_id=eq.${user.id}`,
            }, handleMatch)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'speaking_sessions',
                filter: `candidate_id=eq.${user.id}`,
            }, handleMatch)
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [isSearching, user]);

    const handleMatch = (payload: any) => {
        setIsSearching(false);
        toast({ title: 'Match Found!', description: 'Entering the speaking session now...' });
        navigate(`/speaking/${payload.new.id}`);
    };

    const handleFindPartner = async () => {
        if (!user) return;
        setIsSearching(true);
        try {
            await supabase.from('speaking_queue').upsert({
                user_id: user.id,
                exam_id: 'ielts-academic'
            }, { onConflict: 'user_id' });
            await attemptMatchmake();
        } catch (error: any) {
            toast({ title: 'Connection Error', description: error.message, variant: 'destructive' });
            setIsSearching(false);
        }
    };

    const attemptMatchmake = async () => {
        if (!user) return;
        const { data: others } = await supabase
            .from('speaking_queue')
            .select('*')
            .neq('user_id', user.id)
            .order('created_at', { ascending: true })
            .limit(1);

        if (others && others.length > 0) {
            const partner = others[0];
            const { data: session, error } = await supabase
                .from('speaking_sessions')
                .insert({ interviewer_id: user.id, candidate_id: partner.user_id })
                .select()
                .single();

            if (!error && session) {
                await supabase.from('speaking_queue').delete().in('user_id', [user.id, partner.user_id]);
                navigate(`/speaking/${session.id}`);
            }
        }
    };

    const handleCancel = async () => {
        if (!user) return;
        setIsSearching(false);
        await supabase.from('speaking_queue').delete().eq('user_id', user.id);
    };

    return (
        <Layout>
            <SpeakingHome looking={isSearching} seconds={searchTime} onFind={handleFindPartner} onCancel={handleCancel} onHistory={() => navigate('/speaking/history')} />
        </Layout>
    );
}
