import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlanChoice, usePlanCheckout, usePlanOffers } from '@/components/flight/usePlanOffers';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { PlanEnded } from '@/app-ui/pay';
import { usePricing } from '@/context/PricingContext';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { usePlayPrices } from '@/lib/playBilling';

/** Covers the app once a paid plan has run out: renew, or carry on for free. */
export const Lockout = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth() as any;
  const { toast } = useToast();
  const offers = usePlanOffers();
  const { openCheckout, checkoutModal } = usePlanCheckout(offers);
  const { openPricingModal } = usePricing();
  const { items: play } = usePlayPrices();
  // Until Google has sent its prices, the button opens the plans page, which can ask again.
  const noPrices = PLAY_BILLING && !play.quarterly;
  const hadPlus = /plus/i.test(profile?.selected_plan || '');
  const [picked, setPicked] = useState<PlanChoice>();
  const [busy, setBusy] = useState(false);
  // Offer the plan they had, once it is known to still be on sale.
  const choice: PlanChoice = offers.plus ? picked || (hadPlus ? 'plus' : 'global') : 'global';

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);

  const continueFree = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const { error } = await (supabase as any).rpc('switch_to_explorer_plan');
      if (error) throw error;
      await refreshProfile();
      navigate('/dashboard');
    } catch (error: any) {
      toast({ title: 'We couldn’t switch your plan', description: error?.message || 'Check your connection and try again.', variant: 'destructive' });
      setBusy(false);
    }
  };

  const planName = String(profile?.selected_plan || '').replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const { quarterly, name } = offers.global;

  const items = [
    { id: 'global', name, text: 'Unlimited practice and mocks', price: quarterly.total, per: 'for 3 months', features: [] },
    ...(offers.plus ? [{ id: 'plus', name: offers.plus.name, text: 'Global, every course, and the CEnT-S and IMAT books', price: offers.plus.total, per: offers.plus.renews ? offers.plus.length : 'once, for one year', features: [] }] : []),
  ];
  const pick = items.find((p) => p.id === choice) || items[0];
  return <PlanEnded plan={planName} items={noPrices ? [] : items} value={choice} onPick={(id) => setPicked(id as PlanChoice)} buy={noPrices ? 'See plans' : `Get ${pick.name}, ${pick.price} ${choice === 'plus' ? 'once' : pick.per}`} onBuy={() => (noPrices ? openPricingModal() : openCheckout(choice, 'quarterly'))} terms={PLAY_BILLING && !noPrices ? (choice === 'plus' ? 'Global Plus is one payment. It doesn’t renew.' : 'Global renews every 3 months until you cancel.') : undefined} busy={busy} onFree={continueFree} onSignOut={() => signOut()}>{checkoutModal}</PlanEnded>;
};
