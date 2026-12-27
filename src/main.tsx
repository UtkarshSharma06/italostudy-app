import { createRoot } from "react-dom/client";
import { HelmetProvider } from 'react-helmet-async';
import App from "./App.tsx";
import { IS_NATIVE_APP, openPlainAddressInApp } from "./lib/nativeApp";
import "./index.css";

openPlainAddressInApp();

// i18n is deferred — React mounts immediately, translations load async in background.
// This prevents 134KB of inline translation data from blocking First Contentful Paint.
import("./i18n.ts");

createRoot(document.getElementById("root")!).render(
    <HelmetProvider>
        <App />
    </HelmetProvider>
);

// Remove the inline pre-JS skeleton after React's first paint.
// Double-rAF ensures the skeleton is removed AFTER React has committed
// its first frame to the screen — seamless handoff, no white flash.
const removePreSkeleton = () => {
    const sk = document.getElementById('app-sk');
    if (!sk) return;
    sk.classList.add('sk-out');
    setTimeout(() => {
        sk.remove();
        // Clear any inline overflow locks without setting overflow:auto (which breaks position:sticky)
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
    }, 200);
};
if (IS_NATIVE_APP) {
    // The app keeps its logo up until there is a real screen behind it, not another loading state.
    const startedAt = Date.now();
    const waitForScreen = () => {
        const root = document.getElementById("root")!;
        const ready = root.innerText.trim() && !root.querySelector("[data-app-loading]");
        if (ready || Date.now() - startedAt > 12000) removePreSkeleton();
        else setTimeout(waitForScreen, 50);
    };
    waitForScreen();
} else {
    requestAnimationFrame(() => requestAnimationFrame(removePreSkeleton));
}
