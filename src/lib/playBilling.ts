import { useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { invalidatePlanCache } from '@/hooks/usePlanAccess';
import { PLAY_BILLING } from '@/lib/nativeApp';

/**
 * Google Play payments, for the Google Play version of the app.
 *
 * The phone only starts a payment. Our server (supabase/functions/google-play) asks Google whether it
 * was really paid and then unlocks the plan, so nothing here decides what a student may open.
 *
 * These ids must be exactly the same in Play Console and in the server function.
 */
const GLOBAL = 'monthly_1.'; // the Global subscription, with two base plans, monthly and quarterly. The id really ends in a dot, and Google never lets it change.
const YEAR_PASS = 'global_plus_1y'; // a one-time product
export const courseProduct = (id: string) => `course_${id.replace(/-/g, '')}` as const;
export const bookProduct = (id: string) => `book_${id.replace(/-/g, '')}` as const; // a book, mock pack or bundle from the store

export type PlayItem = 'monthly' | 'quarterly' | 'plus' | `course_${string}` | `book_${string}`;
export interface PlayPrice { text: string; amount: number; currency: string }
interface Prices { state: 'idle' | 'loading' | 'ready' | 'failed'; items: Partial<Record<PlayItem, PlayPrice>> }

let prices: Prices = { state: 'idle', items: {} };
const listeners = new Set<() => void>();
const setPrices = (next: Prices) => { prices = next; listeners.forEach((f) => f()); };
// Always the module, never the plugin itself: awaiting a Capacitor plugin calls "then" on the phone and fails.
const plugin = () => import('@capgo/native-purchases');

/** €19 instead of €19.00. */
const short = (s: string) => s.replace(/[.,]00(?!\d)/, '');
const toPrice = (p: any): PlayPrice => ({ text: short(p.priceString), amount: p.price, currency: p.currencyCode });
export const moneyText = (amount: number, currency: string) => short(new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount));

/** Prices come from Google, in the currency of the student's Google account. `products` are courses and books. */
export function loadPlayPrices(products: PlayItem[] = [], again = false) {
  if (!PLAY_BILLING) return;
  // One at a time, and nothing is skipped: two screens can ask for different products.
  queue = queue.then(() => load(products, again));
}
let queue: Promise<void> = Promise.resolve();
async function load(products: PlayItem[], again: boolean) {
  if (!again && prices.state === 'ready' && products.every((id) => asked.has(id))) return;
  const known = prices.state === 'ready' && !again;
  setPrices({ ...prices, state: known ? 'ready' : 'loading' });
  try {
    const { NativePurchases: store } = await plugin();
    // One after the other: the plugin keeps a single connection to Google Play.
    const plans = known ? [] : (await store.getProducts({ productIdentifiers: [GLOBAL], productType: 'subs' as any })).products as any[];
    const wanted = [...(known ? [] : [YEAR_PASS]), ...products.filter((id) => again || !asked.has(id))];
    const once: any[] = [];
    // Google answers for at most 20 products at a time.
    for (let i = 0; i < wanted.length; i += 20) once.push(...(await store.getProducts({ productIdentifiers: wanted.slice(i, i + 20), productType: 'inapp' as any })).products as any[]);
    const items = { ...prices.items };
    for (const p of plans) if (!p.offerId && (p.identifier === 'monthly' || p.identifier === 'quarterly')) items[p.identifier as PlayItem] = toPrice(p);
    for (const p of once) items[p.identifier === YEAR_PASS ? 'plus' : (p.identifier as PlayItem)] ??= toPrice(p);
    products.forEach((id) => asked.add(id));
    setPrices({ state: 'ready', items });
  } catch (error) {
    console.warn('Google Play prices did not load:', error);
    setPrices({ ...prices, state: known ? 'ready' : 'failed' });
  }
}
const asked = new Set<string>();
export const usePlayPrices = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => prices);

export type BuyResult = 'done' | 'closed' | 'waiting' | 'unlocking' | 'other_account' | 'failed';

/** Asks our server to check a purchase with Google and unlock it. */
async function confirm(token: string, type: 'subs' | 'inapp', tries = 3): Promise<BuyResult> {
  for (let i = 0; i < tries; i++) {
    if (i) await new Promise((r) => setTimeout(r, 1500 * i));
    const { data, error } = await supabase.functions.invoke('google-play', { body: { token, type } });
    if (!error) {
      if (data?.state === 'active') { invalidatePlanCache(); window.dispatchEvent(new Event('books-changed')); }
      return data?.state === 'active' ? 'done' : data?.state === 'pending' ? 'waiting' : 'failed';
    }
    const why = await (error as any).context?.json?.().catch(() => null);
    if (why?.error === 'other_account') return 'other_account';
  }
  return 'unlocking';
}

/** Opens Google's payment window. Resolves once the plan, course or book is open, or says why it isn't. */
export async function buyOnPlay(item: PlayItem, userId: string, onPaid?: () => void): Promise<BuyResult> {
  const type = item === 'monthly' || item === 'quarterly' ? 'subs' : 'inapp';
  try {
    const bought = await (await plugin()).NativePurchases.purchaseProduct({
      productIdentifier: type === 'subs' ? GLOBAL : item === 'plus' ? YEAR_PASS : item,
      planIdentifier: type === 'subs' ? item : undefined,
      productType: type as any,
      // Ties the payment to this student, so it can't be used on another account.
      appAccountToken: userId,
      // Our server confirms the sale after unlocking it. If that never happens, Google gives the money back.
      autoAcknowledgePurchases: false,
    });
    onPaid?.();
    return await confirm((bought as any).purchaseToken, type);
  } catch (error: any) {
    if (error?.code === 'USER_CANCELED') return 'closed';
    if (error?.code === 'PURCHASE_PENDING') return 'waiting';
    // Paid before, but not unlocked yet, for example because the internet dropped.
    if (error?.code === 'ITEM_ALREADY_OWNED') {
      const found = await restorePlay(userId).catch(() => 'unlocking' as const);
      return found === 'none' ? 'other_account' : found;
    }
    console.warn('Google Play purchase failed:', error);
    return 'failed';
  }
}

/** What to tell the student. Nothing when it worked or they closed the window. */
export const BUY_TEXT: Partial<Record<BuyResult, [string, string]>> = {
  waiting: ['Waiting for your payment', 'It opens by itself when Google Play has received the money.'],
  unlocking: ['You’ve paid, we’re still opening it', 'Check your internet. It opens the next time you start the app. You won’t pay twice.'],
  other_account: ['This Google account already has it', 'It belongs to another ItaloStudy account. Log in with that one, or write to info@italostudy.com.'],
  failed: ['The payment didn’t work', 'You haven’t been charged. Try again in a moment.'],
};

/**
 * Finds what this student bought on Google Play and unlocks what isn't open yet.
 * `everything` also checks purchases that were already confirmed, for "Restore purchases".
 */
export async function restorePlay(userId: string, everything = true): Promise<BuyResult | 'none'> {
  if (!PLAY_BILLING) return 'none';
  const { purchases } = await (await plugin()).NativePurchases.getPurchases({ appAccountToken: userId });
  let result: BuyResult | 'none' = 'none';
  for (const p of purchases as any[]) {
    if (p.purchaseState !== '1' || (p.isAcknowledged && !everything)) continue;
    const one = await confirm(p.purchaseToken, p.productType === 'inapp' ? 'inapp' : 'subs', 1);
    if (result !== 'done') result = one;
  }
  return result;
}

export const manageOnPlay = async () => (await plugin()).NativePurchases.manageSubscriptions();
