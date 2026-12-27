import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlanChoice, usePlanCheckout, usePlanOffers } from '@/components/flight/usePlanOffers';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { PlanEnded } from '@/app-ui/pay';

/** Covers the app once a paid plan has run out: renew, or carry on for free. */
export const Lockout = () => {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth() as any;
  const { toast } = useToast();
  const offers = usePlanOffers();
  const { openCheckout, checkoutModal } = usePlanCheckout(offers);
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
    ...(offers.plus ? [{ id: 'plus', name: offers.plus.name, text: 'Global, every course and every book', price: offers.plus.total, per: offers.plus.renews ? offers.plus.length : 'once, for one year', features: [] }] : []),
  ];
  const pick = items.find((p) => p.id === choice) || items[0];
  return <PlanEnded plan={planName} items={items} value={choice} onPick={(id) => setPicked(id as PlanChoice)} buy={`Get ${pick.name}, ${pick.price} ${choice === 'plus' ? 'once' : pick.per}`} onBuy={() => openCheckout(choice, 'quarterly')} busy={busy} onFree={continueFree} onSignOut={() => signOut()}>{checkoutModal}</PlanEnded>;
};
