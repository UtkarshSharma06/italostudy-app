import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Btn, Empty, Loading } from "@/desk/kit";
import { StaffFrame, StaffStudent, type StudentTab } from "@/desk/consult";

interface ConsultantApplicationLayoutProps {
    children: React.ReactNode;
    activeTab: StudentTab;
}

export default function ConsultantApplicationLayout({ children, activeTab }: ConsultantApplicationLayoutProps) {
    const { id } = useParams();
    const navigate = useNavigate();
    const [application, setApplication] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);

    const [unreadMessages, setUnreadMessages] = useState(0);

    const fetchUnreadCount = async () => {
        if (!id) return;
        const { data } = await (supabase
            .from('admission_messages') as any)
            .select('id')
            .eq('application_id', id)
            .eq('is_from_consultant', false)
            .eq('is_read', false);
        setUnreadMessages(data?.length || 0);
    };

    useEffect(() => {
        if (!id) return;

        const fetchApp = async () => {
            // Fetch application first
            const { data: appData, error: appError } = await (supabase
                .from('admission_applications') as any)
                .select('*')
                .eq('id', id)
                .single();

            if (appError) {
                console.error("Error fetching app:", appError);
                setIsLoading(false);
                return;
            }

            // Fetch profile separately
            const { data: profileData } = await (supabase
                .from('profiles') as any)
                .select('*')
                .eq('id', appData.user_id)
                .single();

            setApplication({ ...appData, profiles: profileData });
            setIsLoading(false);
        };

        fetchApp();
        fetchUnreadCount();

        const channel = supabase
            .channel(`layout_updates_${id}`)
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'admission_messages',
                filter: `application_id=eq.${id}`
            }, () => fetchUnreadCount())
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [id]);

    if (isLoading) return <StaffFrame><Loading /></StaffFrame>;
    if (!application) return <StaffFrame><Empty title="We can’t find this application" action={<Btn onClick={() => navigate('/consultant/dashboard')}>All applications</Btn>}>The student may have withdrawn it.</Empty></StaffFrame>;

    return <StaffStudent app={application} tab={activeTab} unread={unreadMessages}>{children}</StaffStudent>;
}
