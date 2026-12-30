import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import Layout from "@/components/Layout";

import { DocumentUploader } from "@/components/concierge/DocumentUploader";
import { Btn, Empty, Loading } from "@/desk/kit";
import { ApplyStatus } from "@/desk/apply";

export default function StudentApplicationStatus() {
    const { id } = useParams();
    const { user, profile } = useAuth();
    const navigate = useNavigate();

    const [application, setApplication] = useState<any>(null);
    const [documents, setDocuments] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Check subscription tier and redirect if not Global
    useEffect(() => {
        const checkAccess = async () => {
            if (!user) return;

            // Use context profile if available
            const currentProfile = (profile as any);

            if (currentProfile?.role === 'admin' || currentProfile?.role === 'sub_admin' || currentProfile?.role === 'consultant' || currentProfile?.is_consultant ||
                currentProfile?.subscription_tier === 'global' || currentProfile?.selected_plan === 'global') {
                return;
            }

            try {
                const { data: freshProfile } = await supabase
                    .from('profiles')
                    .select('subscription_tier, selected_plan, role, is_consultant')
                    .eq('id', user.id)
                    .single();

                if (freshProfile?.role === 'admin' || freshProfile?.role === 'sub_admin' || freshProfile?.role === 'consultant' || freshProfile?.is_consultant ||
                    freshProfile?.subscription_tier === 'global' || freshProfile?.selected_plan === 'global') {
                    return;
                }

                navigate('/apply-university/upgrade');
            } catch (error) {
                console.error('Error checking subscription tier:', error);
            }
        };

        checkAccess();
    }, [user, profile, navigate]);

    useEffect(() => {
        if (!user || !id) return;
        fetchData();

        // Realtime subscription for status updates
        const sub = supabase
            .channel(`app_status:${id}`)
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'admission_applications',
                filter: `id=eq.${id}`
            }, (payload) => {
                setApplication(prev => ({ ...prev, ...payload.new }));
            })
            .subscribe();

        return () => { supabase.removeChannel(sub); };
    }, [user, id]);

    const fetchData = async () => {
        try {
            const [appRes, docRes] = await Promise.all([
                supabase.from('admission_applications').select('*').eq('id', id).single(),
                supabase.from('admission_documents').select('*').eq('application_id', id)
            ]);

            if (appRes.error) throw appRes.error;
            setApplication(appRes.data);
            setDocuments(docRes.data || []);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleUploadComplete = async () => {
        // Should we assume that if they uploaded something, they addressed the requirement?
        // Updating to 'under_review' will hide the "Action Required" box.
        const { error } = await supabase
            .from('admission_applications')
            .update({ status: 'under_review' })
            .eq('id', id);

        if (error) {
            console.error("Failed to update status:", error);
        }

        fetchData();
    };

    if (isLoading) return <Layout><Loading /></Layout>;
    if (!application) return <Layout><Empty title="We can’t find this application" action={<Btn onClick={() => navigate('/apply-university')}>See my applications</Btn>}>It may have been withdrawn.</Empty></Layout>;

    return (
        <Layout>
            <ApplyStatus app={application} docs={documents} upload={(
                <DocumentUploader applicationId={id!} documentType="additional_docs" label="The paper they asked for" onComplete={handleUploadComplete} />
            )} />
        </Layout>
    );
}
