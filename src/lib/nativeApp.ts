import { Capacitor } from '@capacitor/core';

/** True inside the Android / iOS app, false on app.italostudy.com. */
export const IS_NATIVE_APP = Capacitor.isNativePlatform();

/**
 * The store apps don't sell anything: students sign in and use whatever plan is
 * already on their account. Every price, checkout, upgrade button and store link
 * checks this flag. Google Play rejects apps that send users to another payment
 * page, so keep new purchase UI behind it too.
 */
export const PURCHASES_ENABLED = !IS_NATIVE_APP;
