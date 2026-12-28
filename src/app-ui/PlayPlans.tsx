import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { usePricing } from '@/context/PricingContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { BUY_TEXT, buyOnPlay, courseProduct, loadPlayPrices, manageOnPlay, moneyText, restorePlay, usePlayPrices, type BuyResult, type PlayItem } from '@/lib/playBilling';
import { BuyBar } from './courses';
import { Bar, Btn, Empty, Loading, Page, Row } from './kit';
import { Cover100, planItem, PlansPopup, type PlanItem } from './pay';

/** Buys something with Google Play, tells the student how it went and loads the new plan. */
export function useBuyOnPlay(onBought?: () => void) {
  const { user, refreshProfile } = useAuth() as any;
  const navigate = useNavigate();
  const [busy, setBusy] = useState<string | null>(null);
  const buy = async (item: PlayItem) => {
    if (busy) return;
    if (!user) return navigate('/auth');
    setBusy(item);
    const wait = toast.loading('Opening Google Play');
    try {
      const result = await buyOnPlay(item, user.id, () => toast.loading('Paid. Opening it for you', { id: wait }));
      toast.dismiss(wait);
      if (result === 'done') {
        await refreshProfile();
        toast.success(item.startsWith('course_') ? 'Your course is open' : item.startsWith('book_') ? 'It’s yours. Tap Read to open it.' : 'Your plan is active');
        onBought?.();
      } else tell(result);
    } finally {
      toast.dismiss(wait);
      setBusy(null);
    }
  };
  return { buy, busy };
}
const tell = (result: BuyResult) => { const text = BUY_TEXT[result]; if (text) toast(text[0], { description: text[1], duration: 9000 }); };

/** Whether a plan on this account renews through Google Play, so it can be cancelled there. */
export function useRenewsOnPlay(userId?: string) {
  const [renews, setRenews] = useState(false);
  useEffect(() => {
    if (!PLAY_BILLING || !userId) return;
    let here = true;
    (supabase as any).from('google_purchases').select('token').eq('user_id', userId).eq('state', 'active').eq('renews', true).limit(1)
      .then(({ data }: any) => { if (here) setRenews(Boolean(data?.length)); });
    return () => { here = false; };
  }, [userId]);
  return renews;
}

/** The plans, with the prices Google Play charges this student. */
export function PlayPlans({ onClose }: { onClose?: () => void }) {
  const { closePricingModal, config, isLoading } = usePricing();
  const { user, profile, refreshProfile } = useAuth() as any;
  const { isGlobalPlus, isGlobal, isSubscriptionExpired } = usePlanAccess();
  const navigate = useNavigate();
  const { state, items: prices } = usePlayPrices();
  const [cycle, setCycle] = useState<'quarterly' | 'monthly'>('quarterly');
  const [restoring, setRestoring] = useState(false);
  const renews = useRenewsOnPlay(user?.id);
  const close = onClose || closePricingModal;
  const { buy, busy } = useBuyOnPlay(close);
  useEffect(() => { loadPlayPrices(); }, []);

  const onSale = Boolean(prices.monthly || prices.quarterly || prices.plus);
  if (isLoading || state === 'idle' || (state === 'loading' && !onSale)) return <Cover100 label="Plans" bar={<Bar title="Plans" onBack={close} close />}><Loading /></Cover100>;

  const running = !isSubscriptionExpired;
  const money = { formatPrice: () => '', getRegionalPrice: () => ({ amount: 0, currency: 'EUR' }), comparison: config?.comparison };
  const list = (config?.plans || []).filter((p) => p.isVisible !== false);
  const global = list.find((p) => p.id === 'global');
  const plus = list.find((p) => p.id === 'global_plus');
  const price = prices[cycle] || prices.quarterly || prices.monthly;
  const months = price && price === prices.quarterly ? 3 : 1;
  const plans: PlanItem[] = [];
  if (global && price) plans.push({
    ...planItem(global, { durationValue: months, durationUnit: 'months' }, money), price: price.text, current: running && isGlobal && !isGlobalPlus, off: isGlobalPlus ? 'Your Global Plus includes everything in Global.' : undefined,
    sub: months === 3 ? `${moneyText(Math.round((price.amount / 3) * 100) / 100, price.currency)} a month, paid every 3 months until you cancel` : 'Renews every month until you cancel',
  });
  if (plus && prices.plus) plans.push({ ...planItem(plus, { durationValue: 1, durationUnit: 'years', isOneTime: true }, money), price: prices.plus.text, current: running && isGlobalPlus });

  if (!plans.length) {
    return (
      <Cover100 label="Plans" bar={<Bar title="Plans" onBack={close} close />}>
        <Page><Empty icon="bag" title="Plans aren’t available right now" action={<Btn onClick={() => loadPlayPrices([], true)}>Try again</Btn>}>Check your internet, and that you’re signed in to Google Play on this device.</Empty></Page>
      </Cover100>
    );
  }

  const restore = async () => {
    if (!user) return navigate('/auth');
    setRestoring(true);
    const result = await restorePlay(user.id).catch(() => 'failed' as const);
    setRestoring(false);
    if (result === 'done') { await refreshProfile(); toast.success('Your purchase is open'); close(); }
    else if (result === 'none') toast('Nothing to restore', { description: 'We found no purchase for this ItaloStudy account on this Google account.' });
    else toast('We couldn’t check your purchases', { description: 'Check your internet and try again.' });
  };
  const paidElsewhere = running && isGlobal && !isGlobalPlus && !renews && Boolean(profile?.subscription_expiry_date);
  return (
    <PlansPopup
      loading={false} busy={busy === 'plus' ? 'global_plus' : busy ? 'global' : null} onClose={close} items={plans}
      cycles={prices.monthly && prices.quarterly ? [{ id: 'quarterly', label: '3 months' }, { id: 'monthly', label: 'Monthly' }] : undefined} cycle={cycle} setCycle={(id) => setCycle(id as 'quarterly' | 'monthly')}
      onBuy={(id) => buy(id === 'global_plus' ? 'plus' : months === 3 ? 'quarterly' : 'monthly')} onCourses={() => { close(); navigate('/courses'); }} onBooks={() => { close(); navigate('/bookstore'); }}
      more={<>
        <div className="au-list">
          <Row icon="refresh" title="Restore purchases" sub={restoring ? 'Checking Google Play' : undefined} onClick={restore} />
          {renews && <Row icon="card" title="Manage or cancel in Google Play" onClick={manageOnPlay} />}
        </div>
        {paidElsewhere && prices.plus && <p className="au-mut au-gap-s">Global Plus replaces your Global plan. If that one renews, cancel it where you bought it.</p>}
      </>}
    />
  );
}
/** The same plans at their own address. */
export function PlayPlansPage() {
  const navigate = useNavigate();
  const { key } = useLocation();
  return <PlayPlans onClose={() => (key === 'default' ? navigate('/mobile/dashboard', { replace: true }) : navigate(-1))} />;
}

/** Price and button of something the student doesn't have yet. `none` is for when it isn't sold in Play Console but comes with a plan. */
export function PlayBuyBar({ item, label, none, onPlans, onBought }: { item: PlayItem; label: string; none?: string; onPlans: () => void; onBought?: () => void }) {
  const { state, items } = usePlayPrices();
  const { buy, busy } = useBuyOnPlay(onBought);
  useEffect(() => { loadPlayPrices([item]); }, [item]);
  if (items[item]) return <BuyBar price={items[item]!.text}><Btn busy={busy === item} onClick={() => buy(item)}>{label}</Btn></BuyBar>;
  if (state === 'loading' || state === 'idle') return <BuyBar><Btn busy>{label}</Btn></BuyBar>;
  if (none) return <BuyBar note={none}><Btn onClick={onPlans}>See plans</Btn></BuyBar>;
  return <BuyBar note="We couldn’t get the price from Google Play."><Btn onClick={() => loadPlayPrices([item], true)}>Try again</Btn></BuyBar>;
}
export function PlayCourseBar({ courseId, onBought }: { courseId: string; onBought: () => void }) {
  const { openPricingModal } = usePricing();
  return <PlayBuyBar item={courseProduct(courseId)} label="Buy course" none="This course comes with Global Plus." onPlans={openPricingModal} onBought={onBought} />;
}

/** Runs once per start: opens anything that was paid for but not unlocked, and picks up renewals. */
export default function PlaySync() {
  const { user, profile, refreshProfile } = useAuth() as any;
  const checked = useRef<string>();
  useEffect(() => {
    if (!user?.id || !profile || checked.current === user.id) return;
    checked.current = user.id;
    const ended = Boolean(profile.subscription_expiry_date) && new Date(profile.subscription_expiry_date) < new Date();
    // The app's first seconds are for the first screen.
    const timer = window.setTimeout(() => {
      loadPlayPrices();
      restorePlay(user.id, ended).then((result) => { if (result === 'done') refreshProfile(); }).catch(() => { /* no Google Play on this device */ });
    }, ended ? 0 : 3000);
    return () => { window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, Boolean(profile)]);
  return null;
}
