import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { useToast } from "@/hooks/use-toast";
import { AdmissionChat } from "@/components/concierge/AdmissionChat";
import { format } from "date-fns";
import { Loading } from "@/desk/kit";
import { StaffCall, StaffOffer, StaffOverview, StaffPapers } from "@/desk/consult";

interface ConsultantApplicationDetailProps {
    applicationId: string;
}

export default function ConsultantApplicationDetail({ applicationId }: ConsultantApplicationDetailProps) {
    const [application, setApplication] = useState<any>(null);
    const [documents, setDocuments] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [offers, setOffers] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUpdating, setIsUpdating] = useState(false);
    const { toast } = useToast();
    const location = useLocation();
    const activeTab = new URLSearchParams(location.search).get('tab') || 'application';

    // Form states
    const [meetingLink, setMeetingLink] = useState("");
    const [meetingTime, setMeetingTime] = useState("");
    const [meetingInfo, setMeetingInfo] = useState("");
    const [newTask, setNewTask] = useState({ title: "", description: "" });
    const [newOffer, setNewOffer] = useState({ title: "Positive Feedback", message: "", file: null as File | null });
    const [isRejectionModalOpen, setIsRejectionModalOpen] = useState(false);
    const [rejectionReasonInput, setRejectionReasonInput] = useState("");

    useEffect(() => {
        fetchApplicationData();
    }, [applicationId]);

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
                description: "It may have been deleted.",
                variant: "destructive"
            });
        }
    };

    const handleDeleteDocument = async (docId: string, filePath: string) => {
        setIsLoading(true); // Re-use loading state or add specific deleting state
        try {
            // 1. Delete from Storage (only if it's a Supabase path)
            if (!filePath.startsWith('http')) {
                const { error: storageError } = await supabase.storage.from('admission-docs').remove([filePath]);
                if (storageError) console.error("Storage delete error (non-fatal):", storageError);
            }

            // 2. Delete from DB
            const { error: dbError } = await supabase
                .from('admission_documents')
                .delete()
                .eq('id', docId);

            if (dbError) throw dbError;

            toast({ title: "File deleted" });
            fetchApplicationData();
        } catch (err: any) {
            console.error("Delete failed:", err);
            toast({ title: "Error", description: err.message, variant: "destructive" });
            setIsLoading(false);
        }
    };

    const fetchApplicationData = async () => {
        setIsLoading(true);
        try {
            // 1. Fetch current application
            const { data: rawAppData, error: appError } = await supabase
                .from('admission_applications')
                .select('*')
                .eq('id', applicationId)
                .single();

            const appData = rawAppData as any;

            if (appError) throw appError;

            // Fetch profile separately to be safe from relationship errors
            const { data: profileData } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', appData.user_id)
                .single();

            const appWithProfile = { ...appData, profiles: profileData };
            setApplication(appWithProfile);
            setMeetingLink(appData.meeting_link || "");
            setMeetingTime(appData.meeting_time ? format(new Date(appData.meeting_time), "yyyy-MM-dd'T'HH:mm") : "");
            setMeetingInfo(appData.meeting_info || "");

            // 2. Fetch all other data in parallel
            const [docsRes, tasksRes, offersRes] = await Promise.all([
                (supabase as any).from('admission_documents').select('*').eq('user_id', appData.user_id),
                (supabase as any).from('admission_tasks').select('*').eq('application_id', applicationId).order('created_at', { ascending: false }),
                (supabase as any).from('admission_offers').select('*').eq('application_id', applicationId).order('created_at', { ascending: false })
            ]);

            setDocuments(docsRes.data || []);
            setTasks(tasksRes.data || []);
            setOffers(offersRes.data || []);

        } catch (err) {
            console.error('Error fetching details:', err);
        } finally {
            setIsLoading(false);
        }
    };

    const updateStatus = async (status: string, reason?: string) => {
        setIsUpdating(true);
        try {
            const updateData: any = {
                status,
                updated_at: new Date().toISOString()
            };
            if (reason) updateData.rejection_reason = reason;

            const { error } = await supabase
                .from('admission_applications')
                .update(updateData)
                .eq('id', applicationId);

            if (error) throw error;
            toast({ title: "Saved", description: "The student sees the new status." });
            fetchApplicationData();
        } catch (err: any) {
            toast({ title: "It wasn’t saved", description: err.message, variant: "destructive" });
        } finally {
            setIsUpdating(false);
            setIsRejectionModalOpen(false);
        }
    };

    const saveMeetingInfo = async () => {
        setIsUpdating(true);
        try {
            const { error } = await supabase
                .from('admission_applications')
                .update({
                    meeting_link: meetingLink,
                    meeting_time: meetingTime ? new Date(meetingTime).toISOString() : null,
                    meeting_info: meetingInfo,
                    updated_at: new Date().toISOString()
                })
                .eq('id', applicationId);

            if (error) throw error;
            toast({ title: "Call saved", description: "The student sees it under Meetings." });
            fetchApplicationData();
        } catch (err: any) {
            toast({ title: "It wasn’t saved", description: err.message, variant: "destructive" });
        } finally {
            setIsUpdating(false);
        }
    };

    const handleDeleteMeeting = async () => {
        setIsUpdating(true);
        try {
            const { error } = await supabase
                .from('admission_applications')
                .update({
                    meeting_link: null,
                    meeting_time: null,
                    meeting_info: null,
                    updated_at: new Date().toISOString()
                })
                .eq('id', applicationId);

            if (error) throw error;
            toast({ title: "Call cancelled" });
            setMeetingLink("");
            setMeetingTime("");
            setMeetingInfo("");
            fetchApplicationData();
        } catch (err: any) {
            toast({ title: "It wasn’t cancelled", description: err.message, variant: "destructive" });
        } finally {
            setIsUpdating(false);
        }
    };

    const createTask = async () => {
        if (!newTask.title) return;
        setIsUpdating(true);
        try {
            const { error } = await supabase.from('admission_tasks').insert({
                application_id: applicationId,
                title: newTask.title,
                description: newTask.description,
                status: 'pending'
            });

            if (error) throw error;
            toast({ title: "Asked", description: "The student sees it in their list of papers." });
            setNewTask({ title: "", description: "" });
            fetchApplicationData();
        } catch (err: any) {
            toast({ title: "Error", description: err.message, variant: "destructive" });
        } finally {
            setIsUpdating(false);
        }
    };

    const sendOffer = async () => {
        if (!newOffer.title) return;
        setIsUpdating(true);
        try {
            let filePath = null;
            if (newOffer.file) {
                const folder = `offers/${applicationId}`;
                const result = await uploadToCloudinary(newOffer.file, folder);
                filePath = result.secure_url;
            }

            const { error } = await supabase.from('admission_offers').insert({
                application_id: applicationId,
                consultant_id: (await supabase.auth.getUser()).data.user?.id,
                title: newOffer.title,
                message: newOffer.message,
                file_path: filePath,
                file_name: newOffer.file?.name
            });

            if (error) throw error;
            toast({ title: "Sent to the student" });
            setNewOffer({ title: "Positive Feedback", message: "", file: null });
            fetchApplicationData();

            // Auto update status to accepted if making an offer?
            // updateStatus('accepted'); 
        } catch (err: any) {
            toast({ title: "Error", description: err.message, variant: "destructive" });
        } finally {
            setIsUpdating(false);
        }
    };

    if (isLoading || !application) return <Loading />;

    if (activeTab === 'documents') return (
        <StaffPapers
            docs={documents} tasks={tasks} busy={isUpdating} task={newTask} setTask={setNewTask} add={createTask}
            get={(doc) => handleDownload(doc.file_path, doc.file_name)} remove={(doc) => handleDeleteDocument(doc.id, doc.file_path)}
        />
    );
    if (activeTab === 'messages') return <AdmissionChat applicationId={applicationId} />;
    if (activeTab === 'meetings') return (
        <StaffCall
            app={application} link={meetingLink} time={meetingTime} info={meetingInfo} busy={isUpdating} save={saveMeetingInfo} cancel={handleDeleteMeeting}
            set={(field, value) => ({ link: setMeetingLink, time: setMeetingTime, info: setMeetingInfo })[field](value)}
        />
    );
    if (activeTab === 'offer') return <StaffOffer offers={offers} value={newOffer} set={setNewOffer} busy={isUpdating} send={sendOffer} get={(offer) => handleDownload(offer.file_path, offer.file_name)} />;
    return <StaffOverview app={application} busy={isUpdating} set={updateStatus} rejecting={isRejectionModalOpen} setRejecting={setIsRejectionModalOpen} reason={rejectionReasonInput} setReason={setRejectionReasonInput} />;
}
