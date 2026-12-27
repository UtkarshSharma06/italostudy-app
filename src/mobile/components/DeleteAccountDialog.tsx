import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import { createSupportTicket } from '@/lib/supportRequests';

interface DeleteAccountDialogProps {
    isOpen: boolean;
    onClose: () => void;
}

/** Sends the deletion request to support and signs the student out. */
export function DeleteAccountDialog({ isOpen, onClose }: DeleteAccountDialogProps) {
    const { user, signOut } = useAuth();
    const { toast } = useToast();
    const [isSending, setIsSending] = useState(false);

    const handleDelete = async () => {
        if (!user) return;
        setIsSending(true);
        try {
            await createSupportTicket(
                user.id,
                'Account deletion request',
                `Please delete my account and all data linked to it.\nAccount: ${user.email}\nUser ID: ${user.id}`
            );
            toast({
                title: 'Deletion requested',
                description: 'Your account and data will be deleted within 30 days.',
            });
            onClose();
            await signOut();
        } catch {
            toast({
                title: 'Request not sent',
                description: 'Check your connection and try again, or email info@italostudy.com.',
                variant: 'destructive',
            });
        } finally {
            setIsSending(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isSending) onClose(); }}>
            <DialogContent className="w-[90%] max-w-[380px] rounded-3xl border-none bg-white p-7 text-left dark:bg-slate-900">
                <DialogTitle className="text-lg font-bold text-slate-900 dark:text-white">Delete your account?</DialogTitle>
                <DialogDescription asChild>
                    <div className="space-y-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        <p>
                            This removes your profile, test results, notes, chat messages and any active plan. It can't be undone.
                        </p>
                        <p>You'll be signed out now, and everything is deleted within 30 days.</p>
                        {PLAY_BILLING && <p>A plan you pay for with Google Play keeps renewing until you cancel it in Google Play.</p>}
                    </div>
                </DialogDescription>
                <div className="mt-2 flex flex-col gap-2">
                    <button
                        type="button"
                        onClick={handleDelete}
                        disabled={isSending}
                        className="flex h-12 w-full items-center justify-center rounded-2xl bg-rose-600 text-sm font-semibold text-white active:opacity-90 disabled:opacity-60"
                    >
                        {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Delete my account'}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSending}
                        className="h-12 w-full rounded-2xl text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                        Keep my account
                    </button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
