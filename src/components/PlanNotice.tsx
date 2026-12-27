import { APP_UI } from '@/lib/nativeApp';
import { PlanSheet } from '@/app-ui/dialogs';
import { Btn, Message } from '@/app-ui/kit';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const DEFAULT_TITLE = 'Not included in your plan';
const DEFAULT_TEXT = "The plan on your account doesn't include this.";

interface PlanNoticeProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    text?: string;
}

/** Shown in the app where the website would offer an upgrade. No price, no link. */
export function PlanNotice({ isOpen, onClose, title = DEFAULT_TITLE, text = DEFAULT_TEXT }: PlanNoticeProps) {
    if (APP_UI) return <PlanSheet open={isOpen} onClose={onClose} title={title}>{text}</PlanSheet>;
    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="z-[200] w-[88%] max-w-[360px] rounded-3xl border-none bg-white p-7 text-left dark:bg-slate-900">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#6b2fe0]/10 text-[#6b2fe0] dark:bg-[#a78bfa]/15 dark:text-[#a78bfa]">
                    <Lock className="h-5 w-5" />
                </div>
                <DialogTitle className="text-lg font-bold leading-snug text-slate-900 dark:text-white">{title}</DialogTitle>
                <DialogDescription className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{text}</DialogDescription>
                <button
                    type="button"
                    onClick={onClose}
                    className="mt-1 h-12 w-full rounded-2xl bg-[#6b2fe0] text-sm font-semibold text-white active:opacity-90"
                >
                    OK
                </button>
            </DialogContent>
        </Dialog>
    );
}

/** Full-page version, used in place of the pricing and checkout routes. */
export function PlanUnavailablePage() {
    const navigate = useNavigate();
    if (APP_UI) {
        return <Message icon="lock" title={DEFAULT_TITLE} foot={<div className="au-cta"><div><Btn onClick={() => navigate('/mobile/dashboard', { replace: true })}>Back to home</Btn></div></div>}>{DEFAULT_TEXT}</Message>;
    }
    return (
        <div className="flex min-h-screen flex-col items-start justify-center bg-white px-8 dark:bg-slate-950">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#6b2fe0]/10 text-[#6b2fe0] dark:bg-[#a78bfa]/15 dark:text-[#a78bfa]">
                <Lock className="h-5 w-5" />
            </div>
            <h1 className="mt-6 text-2xl font-bold text-slate-900 dark:text-white">{DEFAULT_TITLE}</h1>
            <p className="mt-2 text-base leading-relaxed text-slate-600 dark:text-slate-300">{DEFAULT_TEXT}</p>
            <button
                type="button"
                onClick={() => navigate('/mobile/dashboard', { replace: true })}
                className="mt-8 h-12 rounded-2xl bg-[#6b2fe0] px-7 text-sm font-semibold text-white active:opacity-90"
            >
                Back to home
            </button>
        </div>
    );
}
