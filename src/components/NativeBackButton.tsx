import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { toast } from 'sonner';
import { IS_NATIVE_APP } from '@/lib/nativeApp';

const ROOT_PATHS = ['/', '/auth', '/mobile/auth', '/mobile/dashboard'];

// Timed exams with no way back in once left.
const EXAM_PATHS = /\/(sectioned-test|bocconi-test|speaking)\/(?!history)[^/]+$/;

// Razorpay and Dodo draw these over the page. Going back behind them would lose the payment.
const PAYMENT_WINDOWS = '.razorpay-container, #dodo-checkout-outer-div';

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
            // The last one belongs to whatever opened on top.
            const screenBack = [...document.querySelectorAll<HTMLElement>('[data-android-back]')].pop();
            const payment = document.querySelector<HTMLElement>(PAYMENT_WINDOWS);
            if (payment?.getClientRects().length) {
                toast('Close the payment window first, or finish paying.');
            } else if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], .sti-wrap')) {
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
