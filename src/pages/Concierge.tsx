import { useState, useEffect } from "react";
import _ from "lodash";
import { useNavigate } from "react-router-dom";
import Layout from "@/components/Layout";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { DocumentUploader } from "@/components/concierge/DocumentUploader";
import { AdmissionChat } from "@/components/concierge/AdmissionChat";
import { useToast } from "@/hooks/use-toast";
import { Loading } from "@/desk/kit";
import { Apply, OfferWindow, PaperWindow, type ApplyTab } from "@/desk/apply";

export default function Concierge() {
    const { user, profile, loading: authLoading } = useAuth();
    const { toast } = useToast();
    const navigate = useNavigate();
    const [applications, setApplications] = useState<any[]>([]);
    const [documents, setDocuments] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [offers, setOffers] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<ApplyTab>(() => (new URLSearchParams(window.location.search).get('tab') as ApplyTab) || 'applications');
    const [isInitializing, setIsInitializing] = useState(false);

    // Task Detail Modal State
    const [selectedTask, setSelectedTask] = useState<any>(null);

    const [unreadMessages, setUnreadMessages] = useState(0);
    const [selectedOffer, setSelectedOffer] = useState<any>(null);

    const handleDownload = async (filePath: string, fileName?: string) => {
        try {
            if (filePath.startsWith('http')) {
                window.open(filePath, '_blank');
                return;
            }

            const { data, error } = await supabase.storage.from('admission-docs').download(filePath);
            if (error) throw error;

            const url = window.URL.createObjectURL(data);
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', fileName || 'document');
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Download failed:", err);
            toast({
                title: "The file didn’t open",
                description: "It may have been deleted. Ask your consultant.",
                variant: "destructive"
            });
        }
    };

    // Check subscription tier and redirect if not Global
    useEffect(() => {
        const checkAccess = async () => {
            if (authLoading) return;

            if (!user) {
                navigate('/auth');
                return;
            }

            // Use context profile if available and it has the fields we need
            // This prevents redundant DB calls
            const currentProfile = (profile as any);

            // Server-side Global plan check via RPC (primary validation)
            const { data: accessData, error: accessError } = await (supabase as any).rpc('check_concierge_access', {
                user_uuid: user.id
            });

            const hasServerAccess = !accessError && accessData && accessData.length > 0 && accessData[0].allowed;

            // Define access conditions (backup client-side check)
            const hasGlobalTier = currentProfile?.subscription_tier === 'global';
            const hasElitePlan = currentProfile?.selected_plan === 'global';
            const isStaff = currentProfile?.role === 'admin' || currentProfile?.role === 'sub_admin' || currentProfile?.role === 'consultant' || currentProfile?.is_consultant;

            // Access check handled by server RPC, subscription tier, or staff role
            if (hasServerAccess || isStaff || hasGlobalTier || hasElitePlan) {
                return;
            }

            // Fallback: If profile in context is missing or says no access, double check with a fresh fetch
            // But only if we haven't already confirmed access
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

                console.warn('Redirecting to upgrade: No Global plan detected.');
                navigate('/apply-university/upgrade');
            } catch (error) {
                console.error('Error in secondary access check:', error);
                navigate('/apply-university/upgrade');
            }
        };

        checkAccess();
    }, [user, profile, navigate, authLoading]);

    useEffect(() => {
        if (user) {
            fetchData();

            // Real-time subscription for new messages or offers
            const channel = supabase
                .channel('concierge_updates')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'admission_messages' }, () => fetchData())
                .on('postgres_changes', { event: '*', schema: 'public', table: 'admission_offers' }, () => fetchData())
                .subscribe();

            return () => {
                supabase.removeChannel(channel);
            };
        }
    }, [user]);

    const fetchData = async () => {
        try {
            const [appRes, docRes, taskRes, offerRes, msgRes] = await Promise.all([
                supabase.from('admission_applications' as any).select('*').eq('user_id', user?.id).order('created_at', { ascending: false }),
                supabase.from('admission_documents' as any).select('*').eq('user_id', user?.id),
                supabase.from('admission_tasks' as any).select('*'),
                supabase.from('admission_offers' as any).select('*'),
                supabase.from('admission_messages' as any).select('id, is_read, is_from_consultant')
            ]);

            setApplications(appRes.data || []);
            setDocuments(docRes.data || []);
            setTasks(taskRes.data || []);
            setOffers(offerRes.data || []);

            // Count unread from consultant
            const unreadMsgs = ((msgRes.data || []) as any[]).filter(m => m.is_from_consultant && !m.is_read).length;
            setUnreadMessages(unreadMsgs);
        } catch (err) {
            console.error('Error fetching data:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleInitialize = async () => {
        if (!user) return;
        setIsInitializing(true);
        try {
            const { data, error } = await (supabase as any)
                .from('admission_applications')
                .insert({ user_id: user.id, status: 'draft', progress_percentage: 0 })
                .select().single();

            if (data) navigate(`/apply-university/apply/${data.id}`);
        } catch (err) {
            console.error('Init error:', err);
        } finally {
            setIsInitializing(false);
        }
    };

    const handleDeleteApplication = async (appId: string) => {
        try {
            const { error } = await supabase
                .from('admission_applications')
                .delete()
                .eq('id', appId)
                .eq('user_id', user?.id);

            if (error) throw error;

            toast({
                title: "Application withdrawn",
            });

            fetchData(); // Refresh the list
        } catch (err: any) {
            console.error('Delete error:', err);
            toast({
                title: "It wasn’t withdrawn",
                description: err.message || "Try again in a moment.",
                variant: "destructive"
            });
        }
    };

    const deleteDocument = async (docId: string, filePath: string) => {
        try {
            // 1. Delete from Storage (only if it's a Supabase path)
            if (!filePath.startsWith('http')) {
                const { error: storageError } = await supabase.storage.from('admission-docs').remove([filePath]);
                if (storageError) {
                    console.error('Storage delete error:', storageError);
                    // Continue anyway to clean up DB
                }
            }

            // 2. Delete from DB
            const { error: dbError } = await supabase.from('admission_documents').delete().eq('id', docId);
            if (dbError) throw dbError;

            // 3. Update Task Status if no files remain
            // We need to check if this was the last file for a task
            if (selectedTask?.type === 'task' && selectedTask.files?.length === 1) {
                await supabase
                    .from('admission_tasks')
                    .update({ status: 'action_required' })
                    .eq('id', selectedTask.id);
            }

            toast({ title: "File deleted" });
            fetchData();

            // Close modal if no files remain? No, let them upload another.
            // But we need to update selectedTask local state to remove the file visually immediately?
            // Since we refetch data, selectedTask (which is a copy) might be stale until we re-open or update it.
            // We should reload selectedTask from the new data.
            // For now, simpler to close modal:
            setSelectedTask(null);

        } catch (error) {
            console.error('Delete error:', error);
            toast({ title: "The file wasn’t deleted", description: "Try again in a moment.", variant: "destructive" });
        }
    };

    // define mandatory docs for the checklist
    const mandatoryDocs = [
        { id: 'passport', label: 'Passport (or Government ID)' },
        { id: 'academic_transcripts', label: 'Academic Transcripts' },
        { id: 'degree_certificate', label: 'Degree Certificate' },
        { id: 'cv', label: 'Resume / CV' },
        { id: 'english_proficiency', label: 'English Proficiency Test' },
        { id: 'sop', label: 'Statement of Purpose (SOP)' },
    ];

    // Helper: Group documents by type
    const docsByType = documents.reduce((acc: any, doc: any) => {
        const type = doc.document_type;
        if (!acc[type]) acc[type] = [];
        acc[type].push(doc);
        return acc;
    }, {});

    const unifiedTasks = (() => {
        const processedTypes = new Set();
        const result: any[] = [];

        // 1. Process Database Tasks
        tasks.forEach(t => {
            // Find docs that match this task's ID (common for custom tasks) 
            // OR match the task's type (if it effectively maps to a standard doc)
            // We'll prioritize exact ID match if we used task.id as doc_type
            const docsByTaskId = docsByType[t.id] || [];
            // We assume some tasks might have a 'task_type' that matches a standard doc slug
            const docsByTaskType = (t.task_type && docsByType[t.task_type]) || [];

            const relevantDocs = [...docsByTaskId, ...docsByTaskType];

            // Deduplicate docs if found in both
            const uniqueDocs = _.uniqBy(relevantDocs, 'id');

            if (uniqueDocs.length > 0) {
                result.push({
                    ...t,
                    status: 'resolved',
                    type: 'task',
                    files: uniqueDocs,
                    description: `${uniqueDocs.length} document${uniqueDocs.length > 1 ? 's' : ''} uploaded`
                });
                // Mark these doc types as processed so we don't add them again as standalone documents
                if (docsByTaskId.length > 0) processedTypes.add(t.id);
                if (t.task_type && docsByTaskType.length > 0) processedTypes.add(t.task_type);
            } else {
                result.push({
                    ...t,
                    type: 'task',
                    files: []
                });
            }
        });

        // 2. Process Mandatory Docs
        mandatoryDocs.forEach(m => {
            // If we already have a task for this (e.g. "Passport Request" task), skip mandatory check to avoid duplicate
            // However, usually mandatory docs are implicit.

            const relevantDocs = docsByType[m.id] || [];

            if (relevantDocs.length > 0) {
                // Even if it was processed by a task, if it was a SPECIFIC task, the generic passport type might not remain?
                // Actually, if we have docs for 'passport', we show them.
                // Unless they were already claimed by a task?
                // If a task claimed 'passport' type, we shouldn't show it again.
                if (!processedTypes.has(m.id)) {
                    result.push({
                        id: m.id,
                        title: m.label,
                        status: 'resolved',
                        type: 'missing_doc', // Effectively resolved though
                        files: relevantDocs,
                        description: `${relevantDocs.length} document${relevantDocs.length > 1 ? 's' : ''} uploaded`,
                        updated_at: relevantDocs[0].created_at
                    });
                    processedTypes.add(m.id);
                }
            } else {
                // Check if any processed task covers this? 
                // Hard to know without explicit mapping. 
                // We'll assume if no 'passport' type doc exists, it's missing.
                result.push({
                    id: m.id,
                    uniqueId: `missing-${m.id}`,
                    title: m.label,
                    description: 'Required document not yet uploaded',
                    status: 'pending',
                    updated_at: new Date().toISOString(),
                    type: 'missing_doc',
                    files: []
                });
            }
        });

        // 3. Process Leftover Documents
        // Any document types that weren't caught by Tasks or Mandatory Docs
        Object.keys(docsByType).forEach(type => {
            if (!processedTypes.has(type)) {
                const docs = docsByType[type];
                // Try to find a nice title?
                const displayTitle = type.replace(/_/g, ' ').toUpperCase();

                result.push({
                    id: type, // Group ID is the type
                    title: displayTitle,
                    description: `${docs.length} document${docs.length > 1 ? 's' : ''} uploaded`,
                    status: 'resolved',
                    updated_at: docs[0].created_at,
                    type: 'document_group',
                    files: docs,
                    original_doc_type: type
                });
            }
        });

        return result.sort((a, b) => {
            if (a.status !== 'resolved' && b.status === 'resolved') return -1;
            if (a.status === 'resolved' && b.status !== 'resolved') return 1;
            return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
        });
    })();

    if (authLoading || isLoading) return <Layout><Loading /></Layout>;

    return (
        <Layout>
            <Apply
                apps={applications} papers={unifiedTasks} offers={offers} unread={unreadMessages} loading={isLoading}
                tab={activeTab} setTab={setActiveTab} start={handleInitialize} starting={isInitializing}
                open={(app) => navigate(app.status !== 'draft' ? `/apply-university/status/${app.id}` : `/apply-university/apply/${app.id}`)}
                withdraw={handleDeleteApplication} paper={setSelectedTask}
                showOffer={async (offer) => {
                    setSelectedOffer(offer);
                    if (!offer.is_read) {
                        await (supabase as any).from('admission_offers').update({ is_read: true }).eq('id', offer.id);
                        fetchData();
                    }
                }}
                chat={(aside) => <AdmissionChat applicationId={applications[0].id} aside={aside} />}
            />
            <PaperWindow
                paper={selectedTask} onClose={() => setSelectedTask(null)}
                see={(file) => { if (file.file_path) handleDownload(file.file_path, file.file_name); }}
                remove={(file) => deleteDocument(file.id, file.file_path)}
                write={() => { setSelectedTask(null); setActiveTab('messages'); }}
                upload={selectedTask && applications.length > 0 && (selectedTask.type === 'missing_doc' || selectedTask.type === 'task') && (
                    <DocumentUploader
                        applicationId={applications[0]?.id}
                        documentType={selectedTask.original_doc_type || selectedTask.id}
                        label={selectedTask.title}
                        currentFile={selectedTask.files?.length ? 'The files above stay' : undefined}
                        onComplete={async () => {
                            if (selectedTask.type === 'task') {
                                await supabase
                                    .from('admission_tasks')
                                    .update({ status: 'resolved' })
                                    .eq('id', selectedTask.id);
                            }
                            fetchData();
                            setSelectedTask(null);
                        }}
                    />
                )}
            />
            <OfferWindow offer={selectedOffer} onClose={() => setSelectedOffer(null)} get={() => handleDownload(selectedOffer.file_path, selectedOffer.file_name)} />
        </Layout>
    );
}
