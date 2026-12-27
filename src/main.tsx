import { createRoot } from "react-dom/client";
import { HelmetProvider } from 'react-helmet-async';
import App from "./App.tsx";
import { APP_UI, IS_NATIVE_APP, openPlainAddressInApp } from "./lib/nativeApp";
import { swapFirstScreen } from "./lib/firstScreen";
import "./index.css";

openPlainAddressInApp();

// i18n is deferred — React mounts immediately, translations load async in background.
// This prevents 134KB of inline translation data from blocking First Contentful Paint.
import("./i18n.ts");

const mount = () => createRoot(document.getElementById("root")!).render(
    <HelmetProvider>
        <App />
    </HelmetProvider>
);
if (APP_UI) {
    // The Android app has its own look. It waits for the styles so the first screen is never drawn without them.
    document.documentElement.classList.add("au-app");
    const pageStyles = new Promise<void>((done) => {
        const link = document.getElementById("main-css") as HTMLLinkElement | null;
        if (!link || link.sheet) return done();
        link.addEventListener("load", () => done());
        link.addEventListener("error", () => done());
    });
    pageStyles.then(() => Promise.all([import("./components/flight/fonts.css"), import("./app-ui/app.css")])).finally(mount);
} else {
    mount();
}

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
        // Checkout and plans cover the whole screen from outside #root.
        const screens = [document.getElementById("root")!, ...document.querySelectorAll<HTMLElement>(".au-over-all")];
        const ready = screens.some((el) => el.innerText.trim()) && !screens.some((el) => el.querySelector("[data-app-loading]"));
        if (ready || Date.now() - startedAt > 12000) {
            if (!APP_UI || !swapFirstScreen(screens[0])) removePreSkeleton();
        }
        else setTimeout(waitForScreen, 50);
    };
    waitForScreen();
} else {
    requestAnimationFrame(() => requestAnimationFrame(removePreSkeleton));
}
