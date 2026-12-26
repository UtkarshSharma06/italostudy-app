import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { toast } from 'sonner';
import { IS_NATIVE_APP } from '@/lib/nativeApp';

const ROOT_PATHS = ['/', '/auth', '/mobile/auth', '/mobile/dashboard'];

// Timed exams with no way back in once left.
const EXAM_PATHS = /\/(sectioned-test|speaking)\/(?!history)[^/]+$/;

/**
 * Android back: closes an open dialog, then goes back a screen, then leaves the app.
 * A screen can mark its own back button with data-android-back, e.g. to ask before leaving a test.
 */
export function NativeBackButton() {
    const navigate = useNavigate();
    const { pathname, state } = useLocation();
    // Setup screens share one address; only the ones after the first have somewhere to go back to.
    const atSetupStart = /^\/(start|(mobile\/)?onboarding)$/.test(pathname) && !(state as any)?.step;

    useEffect(() => {
        if (!IS_NATIVE_APP) return;
        const listener = CapApp.addListener('backButton', ({ canGoBack }) => {
            const screenBack = document.querySelector<HTMLElement>('[data-android-back]');
            if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) {
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            } else if (screenBack) {
                screenBack.click();
            } else if (EXAM_PATHS.test(pathname)) {
                toast('Your exam is still running. Submit it to leave.');
            } else if (canGoBack && !atSetupStart && !ROOT_PATHS.includes(pathname)) {
                navigate(-1);
            } else {
                CapApp.minimizeApp();
            }
        });
        return () => { listener.then(handle => handle.remove()); };
    }, [navigate, pathname, atSetupStart]);

    return null;
}
