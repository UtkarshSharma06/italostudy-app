import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { StaffHome, type StaffTab } from "@/desk/consult";

export default function ConsultantDashboard() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [myStudents, setMyStudents] = useState<any[]>([]);
    const [applications, setApplications] = useState<any[]>([]); // New Pool
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<StaffTab>(() => (new URLSearchParams(window.location.search).get('tab') as StaffTab) || 'applications');

    const fetchPool = async () => {
        setIsLoading(true);
        try {
            // 1. Fetch unassigned pool
            const { data: poolData, error: poolError } = await (supabase as any)
                .from('admission_applications')
                .select('*, profiles(avatar_url)')
                .in('status', ['submitted'])
                .order('created_at', { ascending: false });

            if (poolError) throw poolError;

            // Client-side filter for unassigned
            const unassigned = (poolData || []).filter((app: any) => !app.consultant_id);
            setApplications(unassigned);

            // 2. Fetch my claimed students
            if (user) {
                const { data: myData, error: myError } = await (supabase as any)
                    .from('admission_applications')
                    .select('*, profiles(avatar_url)')
                    .eq('consultant_id', user.id)
                    .order('updated_at', { ascending: false });

                if (myError) throw myError;
                setMyStudents(myData || []);
            }

        } catch (error) {
            console.error('Error fetching dashboard:', JSON.stringify(error));
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchPool();
    }, [user]);

    const handleClaim = async (appId: string) => {
        try {
            const { error } = await supabase
                .from('admission_applications')
                .update({
                    consultant_id: user?.id,
                    status: 'under_review',
                    updated_at: new Date().toISOString()
                })
                .eq('id', appId);

            if (error) throw error;

            toast({
                title: "They are your student now",
            });
            fetchPool(); // Refresh lists
        } catch (error) {
            console.error('Error claiming:', error);
            toast({
                title: "That didn’t work",
                description: "Try again in a moment.",
                variant: "destructive"
            });
        }
    };

    return <StaffHome mine={myStudents} pool={applications} loading={isLoading} tab={activeTab} setTab={setActiveTab} take={handleClaim} />;
}
