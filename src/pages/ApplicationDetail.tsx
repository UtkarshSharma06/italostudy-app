
import { hasGlobalPlan } from '@/lib/plan';
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import Layout from "@/components/Layout";
import { Btn, Empty, Loading } from "@/desk/kit";
import { StaffApplication } from "@/desk/apply";
import { useToast } from "@/hooks/use-toast";

export default function ApplicationDetail() {
    const { id } = useParams();
    const { user } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();

    const [isLoading, setIsLoading] = useState(true);
    const [application, setApplication] = useState<any>(null);
    const [docs, setDocs] = useState<any[]>([]);
    const [messages, setMessages] = useState<any[]>([]);
    const [newMessage, setNewMessage] = useState("");

    useEffect(() => {
        const checkSubscriptionTier = async () => {
            if (!user) return;

            try {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('subscription_tier, selected_plan, role, is_consultant')
                    .eq('id', user.id)
                    .single();

                // Allow admins and consultants to access regardless of tier
                if (profile?.role === 'admin' || profile?.role === 'sub_admin' || profile?.role === 'consultant' || profile?.is_consultant) {
                    return;
                }

                // Redirect non-Global users to upgrade page
                if (!hasGlobalPlan(profile)) {
                    navigate('/apply-university/upgrade');
                }
            } catch (error) {
                console.error('Error checking subscription tier:', error);
            }
        };

        checkSubscriptionTier();
    }, [user, navigate]);

    useEffect(() => {
        if (!user || !id) return;

        const fetchData = async () => {
            try {
                // 1. Fetch Application Data
                const { data: appData, error: appError } = await supabase
                    .from('admission_applications')
                    .select('*')
                    .eq('id', id)
                    .single();

                if (appError) throw appError;
                setApplication(appData);

                // 2. Fetch Docs
                const { data: docData, error: docError } = await supabase
                    .from('admission_documents')
                    .select('*')
                    .eq('application_id', id);

                if (docError) console.error("Doc fetch error:", docError); // Don't block page
                setDocs(docData || []);

                // 3. Fetch Messages
                const { data: msgData, error: msgError } = await supabase
                    .from('admission_messages')
                    .select('*')
                    .eq('application_id', id)
                    .order('created_at', { ascending: true });

                if (msgError) console.error("Msg fetch error:", msgError);
                setMessages(msgData || []);

            } catch (error) {
                console.error('Error loading details:', JSON.stringify(error));
                toast({
                    title: "Error",
                    description: "Could not load application details",
                    variant: "destructive"
                });
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [user, id]);

    const handleStatusUpdate = async (newStatus: string) => {
        try {
            const { error } = await supabase
                .from('admission_applications')
                .update({
                    status: newStatus,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id);

            if (error) throw error;

            toast({
                title: `Application ${newStatus === 'accepted' ? 'Approved' : 'Rejected'}`,
                description: `Student has been notified.`,
                className: newStatus === 'accepted' ? "bg-emerald-600 text-white border-0" : "bg-rose-600 text-white border-0"
            });

            // Refresh Data
            setApplication({ ...application, status: newStatus });
            navigate('/consultant/dashboard');
        } catch (error) {
            console.error('Update error:', error);
            toast({
                title: "Update Failed",
                variant: "destructive"
            });
        }
    };

    const handleSendMessage = async (text: string, isAction = false) => {
        if (!text.trim()) return;
        try {
            const { error } = await (supabase
                .from('admission_messages') as any)
                .insert({
                    application_id: id,
                    user_id: user?.id,
                    message: text,
                    is_from_consultant: true
                });

            if (error) throw error;

            // Optimistic update
            const newMsg = {
                message: text,
                is_from_consultant: true,
                created_at: new Date().toISOString()
            };
            setMessages(prev => [...prev, newMsg]);
            setNewMessage("");

        } catch (error) {
            console.error('Send error:', error);
            toast({ title: "Failed to send message", variant: "destructive" });
        }
    };

    const handleDownload = async (filePath: string, fileName: string) => {
        try {
            if (filePath.startsWith('http')) {
                window.open(filePath, '_blank');
                return;
            }

            const { data, error } = await supabase.storage
                .from('admission-docs')
                .download(filePath);

            if (error) throw error;

            // Create download link
            const url = URL.createObjectURL(data);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            URL.revokeObjectURL(url);
            document.body.removeChild(a);

        } catch (error) {
            console.error('Download error:', error);
            toast({
                title: "Download Failed",
                description: "Could not download file.",
                variant: "destructive"
            });
        }
    };

    if (isLoading) return <Layout><Loading /></Layout>;
    if (!application) return <Layout><Empty title="We can’t find this application" action={<Btn onClick={() => navigate(-1)}>Go back</Btn>} /></Layout>;

    return (
        <Layout>
            <StaffApplication
                app={application} docs={docs} messages={messages} text={newMessage} setText={setNewMessage}
                send={handleSendMessage} status={handleStatusUpdate} get={(doc) => handleDownload(doc.file_path, doc.file_name)}
                ask={(paper) => {
                    handleSendMessage(`ACTION REQUIRED: Please upload your ${paper}`, true);
                    handleStatusUpdate('documents_required');
                }}
            />
        </Layout>
    );
}
