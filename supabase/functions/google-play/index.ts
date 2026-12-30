// Checks a Google Play payment with Google and unlocks what was paid for.
//
// Called by the app right after a purchase (with the student's login), and by Google itself for
// renewals, cancellations and refunds (with ?key=GOOGLE_PLAY_WEBHOOK_KEY). It never trusts what it is
// told: it only takes the purchase token and asks Google about it.
//
// Secrets: GOOGLE_PLAY_SERVICE_ACCOUNT (the whole JSON key file), GOOGLE_PLAY_WEBHOOK_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';

const APP = 'com.italostudy.app';
const GOOGLE = Deno.env.get('GOOGLE_API_BASE') || 'https://androidpublisher.googleapis.com';
const API = `${GOOGLE}/androidpublisher/v3/applications/${APP}`;
const HOUR = 3600_000;

/** What each product in Play Console unlocks. Courses are course_ and the course id without dashes, books are book_ and the store product's id. */
const SUBSCRIPTION = 'monthly_1.'; // the Global plan. The id really ends in a dot.
const YEAR_PASS = 'global_plus_1y';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/** A problem to tell the app about. `retry` is false when asking again can't help. */
class Problem extends Error { constructor(public code: string, public status = 400) { super(code); } }

/* ---- talking to Google ---- */
let pass: { token: string; until: number } | null = null;
const b64 = (x: string | ArrayBuffer) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function googleToken() {
  if (pass && pass.until > Date.now() + 60_000) return pass.token;
  const raw = Deno.env.get('GOOGLE_PLAY_SERVICE_ACCOUNT');
  if (!raw) throw new Problem('not_set_up', 503);
  const key = JSON.parse(raw);
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: key.token_uri, iat: now, exp: now + 3600 }))}`;
  const der = Uint8Array.from(atob(key.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const signer = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = `${head}.${b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', signer, new TextEncoder().encode(head)))}`;
  const res = await fetch(key.token_uri, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!res.ok) throw new Error(`Google login ${res.status}: ${await res.text()}`);
  const data = await res.json();
  pass = { token: data.access_token, until: Date.now() + data.expires_in * 1000 };
  return pass.token;
}
async function google(path: string, body?: unknown) {
  const res = await fetch(`${API}${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${await googleToken()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  if (res.ok) return text ? JSON.parse(text) : {};
  // Google doesn't know this token: made up, or from another app.
  if (!body && [400, 404, 410].includes(res.status)) throw new Problem('unknown_purchase');
  throw new Error(`Google ${res.status} on ${path.split('/tokens/')[0]}: ${text.slice(0, 300)}`);
}
const amount = (m?: { units?: string; nanos?: number }) => (m ? Math.round((Number(m.units || 0) + (m.nanos || 0) / 1e9) * 100) / 100 : null);

/* ---- unlocking ---- */
interface Grant { user?: string; product: string; plan: string | null; course: string | null; book?: string | null; state: 'active' | 'ended' | 'refunded'; expires: Date; renews: boolean; order: string | null; amount: number | null; currency: string | null; duration: number; unit: string; test: boolean }

async function save(token: string, user: string, g: Grant) {
  const { data, error } = await db.rpc('google_play_apply', {
    p_token: token, p_user: user, p_product: g.product, p_plan: g.plan, p_course: g.course, p_state: g.state, p_expires: g.expires.toISOString(), p_renews: g.renews,
    p_order: g.order, p_amount: g.amount, p_currency: g.currency, p_duration: g.duration, p_unit: g.unit, p_test: g.test,
    // Left out for everything else, so plans and courses keep working if the SQL is still the older one.
    ...(g.book ? { p_book: g.book } : {}),
  });
  if (error) throw new Error(`Database: ${error.message}`);
  if (data?.error) throw new Problem(data.error, 409);
  if (data?.note) console.error('Purchase unlocked, but not everything was saved:', data.note);
}

/** Whose purchase it is. The app puts the student's id in it, so nobody can use someone else's. */
function owner(inPurchase: string | undefined, caller: string | null) {
  if (!inPurchase) throw new Problem('no_account');
  if (caller && inPurchase !== caller) throw new Problem('other_account', 409);
  return inPurchase;
}

async function subscription(token: string, caller: string | null) {
  const s = await google(`/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`);
  const item = s.lineItems?.[0] || {};
  if (item.productId !== SUBSCRIPTION) throw new Problem('unknown_product');
  const user = owner(s.externalAccountIdentifiers?.obfuscatedExternalAccountId, caller);
  if (/PENDING/.test(s.subscriptionState)) return { state: 'pending' };
  const renews = Boolean(item.autoRenewingPlan?.autoRenewEnabled);
  const running = ['SUBSCRIPTION_STATE_ACTIVE', 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD', 'SUBSCRIPTION_STATE_CANCELED'].includes(s.subscriptionState);
  // Google's message about a renewal can arrive a little after the old end time.
  const expires = new Date(new Date(item.expiryTime).getTime() + (running && renews ? 3 * HOUR : 0));
  const active = running && expires.getTime() > Date.now();
  const months = item.offerDetails?.basePlanId === 'quarterly' ? 3 : 1;
  await save(token, user, {
    product: SUBSCRIPTION, plan: 'global', course: null, state: active ? 'active' : 'ended', expires, renews: active && renews, order: item.latestSuccessfulOrderId || null,
    amount: amount(item.autoRenewingPlan?.recurringPrice), currency: item.autoRenewingPlan?.recurringPrice?.currencyCode || null, duration: months, unit: 'months', test: Boolean(s.testPurchase),
  });
  // Google gives the money back after 3 days if this is never sent, so it comes after the unlocking.
  if (active && s.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') await google(`/purchases/subscriptions/${SUBSCRIPTION}/tokens/${encodeURIComponent(token)}:acknowledge`, {});
  return { state: active ? 'active' : 'ended', user };
}

async function product(token: string, caller: string | null, refunded = false) {
  const p = await google(`/purchases/productsv2/tokens/${encodeURIComponent(token)}`);
  const item = p.productLineItem?.[0] || {};
  const id: string = item.productId || '';
  const uuid = id.match(/^(?:course|book)_([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/);
  if (id !== YEAR_PASS && !uuid) throw new Problem('unknown_product');
  const user = owner(p.obfuscatedExternalAccountId, caller);
  const state = p.purchaseStateContext?.purchaseState;
  if (state === 'PENDING') return { state: 'pending' };
  const back = refunded || state === 'CANCELLED';
  const itemId = uuid ? uuid.slice(1).join('-') : null;
  const course = id.startsWith('course_') ? itemId : null;
  const book = id.startsWith('book_') ? itemId : null;
  let days = 0;
  if (course) {
    const { data, error } = await db.from('courses').select('expiry_days').eq('id', course).maybeSingle();
    if (error) throw new Error(`Database: ${error.message}`);
    if (!data) throw new Problem('unknown_product');
    days = data.expiry_days || 365;
  }
  if (book) {
    const { data, error } = await db.from('store_products').select('id').eq('id', book).maybeSingle();
    if (error) throw new Error(`Database: ${error.message}`);
    if (!data) throw new Problem('unknown_product');
  }
  // Counted from when it was paid, so checking the same purchase twice never adds time.
  const expires = book ? new Date('9999-01-01') : new Date(p.purchaseCompletionTime || Date.now());
  if (book) { /* a book is theirs for good */ } else if (course) expires.setUTCDate(expires.getUTCDate() + days); else expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  const done = back || expires.getTime() <= Date.now();
  // The price is only for the payment history, so a purchase never waits for it.
  const order = done || !p.orderId ? null : await google(`/orders/${encodeURIComponent(p.orderId)}`).catch((e) => (console.error('No price:', e.message), null));
  await save(token, user, {
    product: id, plan: itemId ? null : 'global_plus', course, book, state: back ? 'refunded' : done ? 'ended' : 'active', expires, renews: false, order: p.orderId || null,
    amount: amount(order?.total), currency: order?.total?.currencyCode || null, duration: course ? days : 1, unit: course ? 'days' : book ? 'forever' : 'years', test: Boolean(p.testPurchaseContext),
  });
  if (back) return { state: 'refunded', user };
  // "Consumed" also confirms the sale, and lets the student buy it again when the time is over.
  if (item.productOfferDetails?.consumptionState !== 'CONSUMPTION_STATE_CONSUMED') await google(`/purchases/products/${id}/tokens/${encodeURIComponent(token)}:consume`, {});
  if (!itemId && !done) await stopGlobal(user);
  return { state: done ? 'ended' : 'active', user };
}

/** Global Plus includes Global, so a Global subscription shouldn't charge again after it. */
async function stopGlobal(user: string) {
  const { data } = await db.from('google_purchases').select('token').eq('user_id', user).eq('product_id', SUBSCRIPTION).eq('state', 'active').eq('renews', true);
  for (const row of data || []) {
    try {
      await google(`/purchases/subscriptionsv2/tokens/${encodeURIComponent(row.token)}:cancel`, { cancellationContext: { cancellationType: 'USER_REQUESTED_STOP_RENEWALS' } });
      await subscription(row.token, null);
    } catch (e) { console.error('Global was not stopped after Global Plus:', (e as Error).message); }
  }
}

/* ---- requests ---- */
async function fromGoogle(req: Request) {
  const body = await req.json();
  const note = JSON.parse(atob(body.message?.data || 'e30='));
  if (note.packageName !== APP || note.testNotification) return reply({ ok: true });
  try {
    if (note.subscriptionNotification) await subscription(note.subscriptionNotification.purchaseToken, null);
    else if (note.oneTimeProductNotification) await product(note.oneTimeProductNotification.purchaseToken, null);
    else if (note.voidedPurchaseNotification) {
      const v = note.voidedPurchaseNotification;
      if (v.productType === 1) await subscription(v.purchaseToken, null);
      else if (v.refundType !== 2) await product(v.purchaseToken, null, true);
    }
  } catch (e) {
    // A purchase that isn't ours to handle stays that way, so Google shouldn't send it again.
    if (e instanceof Problem && e.status < 500) { console.warn('Skipped:', e.code); return reply({ ok: true, skipped: e.code }); }
    throw e;
  }
  return reply({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'post_only' }, 405);
  try {
    const key = new URL(req.url).searchParams.get('key');
    if (key !== null) {
      const right = Deno.env.get('GOOGLE_PLAY_WEBHOOK_KEY');
      if (!right || key !== right) return reply({ error: 'wrong_key' }, 401);
      return await fromGoogle(req);
    }
    const { data } = await db.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
    if (!data?.user) return reply({ error: 'login' }, 401);
    const { token, type } = await req.json().catch(() => ({}));
    if (typeof token !== 'string' || !token || token.length > 2000 || !['subs', 'inapp'].includes(type)) return reply({ error: 'bad_request' }, 400);
    const { state } = type === 'subs' ? await subscription(token, data.user.id) : await product(token, data.user.id);
    return reply({ state });
  } catch (e) {
    if (e instanceof Problem) return reply({ error: e.code }, e.status);
    console.error(e);
    return reply({ error: 'try_again' }, 500);
  }
});
