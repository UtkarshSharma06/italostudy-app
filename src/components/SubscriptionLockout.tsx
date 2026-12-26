import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cloud, volo, GOLD, INK, VIOLET } from '@/components/flight/art';
import { splitName } from '@/components/flight/flightPlan';
import { Art, Cta, Radio } from '@/components/flight/parts';
import { PlanChoice, usePlanCheckout, usePlanOffers } from '@/components/flight/usePlanOffers';
import { PRACTICE_DAILY_LIMIT } from '@/hooks/usePlanAccess';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';

const SKY = `<circle cx="195" cy="236" r="250" fill="#ffae83"/><circle cx="195" cy="236" r="165" fill="#ffc6a6"/>${cloud(-30, 226, 0.8, '#fff', 0.9)}${cloud(304, 132, 0.8, '#fff', 0.9)}
<rect x="-900" y="330" width="2200" height="20" fill="#22094f"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${-320 + i * 70}" y="337" width="28" height="4" rx="2" fill="#fff" opacity=".8"/>`).join('')}${volo({ x: 195, y: 252, s: 0.9, mood: 'hmm', look: [0, 2] })}`;

/** Covers the app once a paid plan has run out: renew, or carry on for free. */
export const SubscriptionLockout = () => {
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

  const { first } = splitName(profile?.first_name || profile?.display_name || '');
  const planName = String(profile?.selected_plan || '').replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const { quarterly, name } = offers.global;

  return (
    <>
      <div className="fl-ended" role="dialog" aria-modal="true" aria-labelledby="plan-ended">
        <div className="fl-ended-in">
          <div className="fl-ended-sky">
            <Art box="0 0 390 350" fit="xMidYMax meet" svg={SKY} />
            <h1 id="plan-ended">Time to refuel{first && `, ${first}`}</h1>
            <p>Your {planName} plan has ended. Your results and saved questions are safe.</p>
          </div>
          <div className="fl-ended-pick">
            {PURCHASES_ENABLED && (
              <>
                <button type="button" className="fl-ended-opt" role="radio" aria-checked={choice === 'global'} onClick={() => setPicked('global')}>
                  <Radio on={choice === 'global'} color={VIOLET} /><span><b>{name}</b><small>{quarterly.total} every 3 months</small></span><strong>{quarterly.perMonth} <small>a month</small></strong>
                </button>
                {offers.plus && (
                  <button type="button" className="fl-ended-opt is-plus" role="radio" aria-checked={choice === 'plus'} onClick={() => setPicked('plus')}>
                    <Radio on={choice === 'plus'} color={GOLD} tick={INK} /><span><b>{offers.plus.name}</b><small>{offers.plus.length}, with video courses</small></span><strong>{offers.plus.total}{!offers.plus.renews && <small> once</small>}</strong>
                  </button>
                )}
                <Cta tone="sun" disabled={busy} onClick={() => openCheckout(choice, 'quarterly')}>
                  Get {choice === 'plus' && offers.plus ? `${offers.plus.name} for ${offers.plus.total}` : `${name} for ${quarterly.total}`}
                </Cta>
              </>
            )}
            <button type="button" className="fl-free" disabled={busy} onClick={continueFree}><b>Continue for free</b>Explorer plan: {PRACTICE_DAILY_LIMIT} questions a day</button>
            <button type="button" className="fl-link" onClick={() => signOut()}>Sign out</button>
          </div>
        </div>
      </div>
      {checkoutModal}
    </>
  );
};
