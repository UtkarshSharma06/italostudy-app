import { useMemo, useState } from 'react';
import CheckoutModal from '@/components/CheckoutModal';
import { ONBOARDING_CONFIG } from '@/components/flight/onboardingData';
import { usePricing } from '@/context/PricingContext';
import { useCurrency } from '@/hooks/useCurrency';
import { useBuyOnPlay } from '@/app-ui/PlayPlans';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { moneyText, usePlayPrices } from '@/lib/playBilling';

export type PlanChoice = 'global' | 'plus';
export type Bill = 'quarterly' | 'monthly';

/** Global and Global Plus with today's prices, in the student's currency. */
export function usePlanOffers() {
  const { config, isLoading } = usePricing();
  const { currency, formatPrice, getRegionalPrice } = useCurrency();
  const { items: play } = usePlayPrices();

  return useMemo(() => {
    const money = (p: { amount: number; currency: string }) => formatPrice(p.amount, p.currency).replace(/[.,]00(?!\d)/, '');
    const plans = config?.plans || [];
    const plan = plans.find((p) => p.id === 'global');
    const cycles = plan?.cycles || [];
    const fallback = ONBOARDING_CONFIG.fallbackPrices[currency.code] ? currency.code : 'EUR';

    const cycle = (bill: Bill) => {
      const months = bill === 'quarterly' ? 3 : 1;
      const found = cycles.find((c) => !c.isOneTime && c.durationValue === months && c.durationUnit === 'months');
      const price = found
        ? getRegionalPrice(found.price, found.regionalPrices || plan?.regionalPrices)
        : { amount: ONBOARDING_CONFIG.fallbackPrices[fallback][bill === 'quarterly' ? 'q' : 'm'], currency: fallback };
      // Google Play has its own prices, in the currency of the student's Google account.
      const google = PLAY_BILLING && play[bill];
      if (google) return { found, price: google, months, total: google.text, perMonth: moneyText(Math.round((google.amount / months) * 100) / 100, google.currency) };
      return { found, price, months, total: money(price), perMonth: money({ ...price, amount: Math.round((price.amount / months) * 100) / 100 }) };
    };
    const quarterly = cycle('quarterly');
    const monthly = cycle('monthly');

    const plus = plans.find((p) => p.isVisible !== false && (p.id === 'global_plus' || p.id.toLowerCase().includes('plus')));
    const plusCycle = plus?.cycles?.find((c) => c.isOneTime) || plus?.cycles?.[0];
    const plusPrice = plus && getRegionalPrice(plusCycle?.price ?? plus.monthlyPrice, plusCycle?.regionalPrices || plus.regionalPrices);

    return {
      isLoading,
      global: { name: plan?.name || 'Global', quarterly, monthly, save: Math.max(0, Math.round((1 - quarterly.price.amount / (monthly.price.amount * 3)) * 100)) },
      plus: plus && plusPrice && !(PLAY_BILLING && !play.plus) && {
        name: plus.name || 'Global Plus',
        total: PLAY_BILLING ? play.plus!.text : money(plusPrice),
        length: plusCycle && !(plusCycle.durationUnit === 'years' && plusCycle.durationValue === 1) ? `${plusCycle.durationValue} ${plusCycle.durationUnit}` : '1 full year',
        renews: !(plusCycle?.isOneTime || plus.id === 'global_plus'),
        perks: [
          'Everything in Global',
          plus.autoIncludeAllCourses !== false ? 'All video courses, new ones included' : 'Selected video courses',
          ...((plus.includedProductIds?.length ?? 0) > 0 ? ['Included store books and mock packs'] : []),
        ],
      },
      /** Props for the existing checkout, the same ones the pricing page sends. */
      checkout: (choice: PlanChoice, bill: Bill) =>
        choice === 'plus' && plus
          ? {
              planId: plus.id, planName: plus.name || 'Global Plus', amount: plusCycle?.price ?? plus.monthlyPrice, billingCycle: plusCycle?.name || '1 Year Pass',
              durationValue: plusCycle?.durationValue, durationUnit: plusCycle?.durationUnit, regionalPrices: plusCycle?.regionalPrices || plus.regionalPrices,
              isOneTime: Boolean(plusCycle?.isOneTime || plus.id === 'global_plus'),
            }
          : (() => {
              const c = (bill === 'quarterly' ? quarterly : monthly).found;
              return {
                planId: plan?.id || 'global', planName: plan?.name || 'Global Plan', amount: c?.price ?? (bill === 'quarterly' ? 39 : 19), billingCycle: bill,
                durationValue: c?.durationValue ?? (bill === 'quarterly' ? 3 : 1), durationUnit: c?.durationUnit ?? 'months',
                regionalPrices: c?.regionalPrices || plan?.regionalPrices,
              };
            })(),
    };
  }, [config?.plans, currency.code, formatPrice, getRegionalPrice, isLoading, play]);
}
export type PlanOffers = ReturnType<typeof usePlanOffers>;

/**
 * Opens the real checkout for a chosen plan. The modal is only mounted once a student asks for it,
 * because it logs an abandoned checkout whenever it is on the page and closed.
 */
export function usePlanCheckout(offers: PlanOffers, onBought?: () => void) {
  const { buy } = useBuyOnPlay(onBought);
  const [picked, setPicked] = useState<{ choice: PlanChoice; bill: Bill } | null>(null);
  const [open, setOpen] = useState(false);
  return {
    openCheckout: (choice: PlanChoice, bill: Bill) => {
      if (PLAY_BILLING) return void buy(choice === 'plus' ? 'plus' : bill);
      setPicked({ choice, bill });
      setOpen(true);
    },
    checkoutModal: picked && (
      <CheckoutModal key={`${picked.choice}-${picked.bill}`} isOpen={open} onClose={() => setOpen(false)} currency="EUR" {...offers.checkout(picked.choice, picked.bill)} />
    ),
  };
}
