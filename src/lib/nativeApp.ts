import { Capacitor } from '@capacitor/core';

/** True inside the Android / iOS app, false on app.italostudy.com. */
export const IS_NATIVE_APP = Capacitor.isNativePlatform();

/**
 * The app has its own look (src/app-ui). This is decided when the build is made, not on the phone, so the
 * website's files don't contain the app's screens at all. The pages keep one copy of their logic: they load
 * data and handle taps as before, and only the last step, what gets drawn, differs in the app.
 */
export const APP_UI = import.meta.env.MODE === 'android' || import.meta.env.MODE === 'android-full';

/**
 * There are two Android builds of the same code:
 *
 * - `npm run build:android` is for Google Play. It sells nothing: students use whatever plan is
 *   already on their account. Google Play rejects apps that only offer another payment page.
 * - `npm run build:android:full` has everything the website has, with the website's checkout.
 *   It is for downloads from our own site and for testing, never for Google Play.
 *
 * Every price, checkout, upgrade button and store link checks PURCHASES_ENABLED, so keep new
 * purchase UI behind it too.
 */
const SELLS_IN_APP = import.meta.env.MODE === 'android-full';
export const PURCHASES_ENABLED = !IS_NATIVE_APP || SELLS_IN_APP;

/** Lets Razorpay open the student's UPI app from inside our app. */
export const RAZORPAY_APP_OPTIONS = IS_NATIVE_APP ? { webview_intent: true } : {};

/**
 * The app keeps its pages behind a #. Payment windows and full page loads come back to plain
 * addresses like /payment/callback?order_id=1, so this turns those into the app's own.
 */
export function openPlainAddressInApp() {
  const { pathname, search } = window.location;
  if (IS_NATIVE_APP && pathname !== '/' && pathname !== '/index.html') {
    window.history.replaceState(null, '', `/#${pathname}${search}`);
  }
}
