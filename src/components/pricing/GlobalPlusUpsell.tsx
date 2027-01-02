import { APP_UI, PLANS_ENABLED, PLAY_BILLING } from '@/lib/nativeApp';
import { usePlayPrices } from '@/lib/playBilling';
import { PlusCard } from '@/app-ui/courses';
import { ArrowRight, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { usePricing } from '@/context/PricingContext';
import { useCurrency } from '@/hooks/useCurrency';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { cn } from '@/lib/utils';

interface GlobalPlusUpsellProps {
  variant?: 'banner' | 'inline';
  subtitle?: string;
  onAction?: () => void;
  onDismiss?: () => void;
  className?: string;
}

/**
 * Minimal Global Plus upsell bar/card promoting the 1-Year Global Plus pass
 * using live regional pricing from PricingContext + useCurrency.
 * Automatically hidden when auth is still resolving or user holds an active Global Plus pass.
 */
export default function GlobalPlusUpsell({
  variant = 'inline',
  subtitle,
  onAction,
  onDismiss,
  className,
}: GlobalPlusUpsellProps) {
    if (!PLANS_ENABLED) return null;

  const { user, profile, loading: authLoading } = useAuth() as any;
  const { config, openPricingModal } = usePricing();
  const { formatPrice, getRegionalPrice } = useCurrency();
  const { isGlobalPlus } = usePlanAccess();
  const { items: play } = usePlayPrices();

  if (authLoading || (user && !profile) || isGlobalPlus) return null;

  const plusPlan = (config?.plans || []).find(
    (p) =>
      p.isVisible !== false &&
      (p.id === 'global_plus' ||
        p.autoIncludeAllCourses ||
        (p.includedProductIds?.length ?? 0) > 0)
  );

  if (!plusPlan) return null;

  const plusCycle =
    plusPlan.cycles?.find((c) => c.isOneTime) || plusPlan.cycles?.[0];
  const basePrice = plusCycle?.price ?? plusPlan.monthlyPrice ?? 109;
  const regMap = plusCycle?.regionalPrices || plusPlan.regionalPrices;
  const regional = getRegionalPrice(basePrice, regMap);
  if (PLAY_BILLING && !play.plus) return null;
  const priceLabel = PLAY_BILLING ? play.plus!.text : formatPrice(regional.amount, regional.currency);
  const planName = plusPlan.name || 'Global Plus';

  const handleClick = () => {
    if (onAction) {
      onAction();
    } else {
      openPricingModal();
    }
  };

  if (APP_UI) return <PlusCard name={planName} price={priceLabel} onClick={handleClick} onClose={onDismiss}>{subtitle || 'Every course, and the CEnT-S and IMAT books, for one year'}</PlusCard>;

  if (variant === 'banner') {
    return (
      <div
        className={cn(
          'relative rounded-2xl bg-[linear-gradient(155deg,#0E1726_0%,#161C36_60%,#1E1848_100%)] text-white border-[1.5px] border-[#F59E0B]/85 shadow-[0_14px_34px_-16px_rgba(245,158,11,0.45)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4',
          className
        )}
      >
        <div className="min-w-0 pr-6 sm:pr-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#FCD34D] uppercase">
            <span>{planName} · 1-Year All-Access Pass</span>
          </div>
          <p className="text-sm sm:text-[15px] font-semibold text-white tracking-tight mt-0.5 leading-snug">
            {subtitle ||
              'All video courses, Store books, and unlimited exam mocks. Pay once, no auto-renewal.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleClick}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] hover:brightness-105 text-[#111827] px-4 py-2 text-xs font-bold tracking-tight transition-all shadow-[0_6px_18px_-6px_rgba(245,158,11,0.55)] whitespace-nowrap"
          >
            <span>Unlock for {priceLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss"
              className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={cn(
        'w-full text-left rounded-2xl bg-[linear-gradient(155deg,#0E1726_0%,#161C36_60%,#1E1848_100%)] hover:brightness-110 border-[1.5px] border-[#F59E0B]/85 shadow-[0_12px_28px_-14px_rgba(245,158,11,0.45)] px-4 py-3.5 flex items-center justify-between gap-3 transition-all group',
        className
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[12.5px] font-bold text-white tracking-tight">
            Included in {planName} ·{' '}
            <span className="text-[#FCD34D]">{priceLabel}</span>{' '}
            <span className="font-medium text-slate-300">/ 1 yr</span>
          </span>
        </div>
        <p className="text-[11.5px] text-slate-300 mt-0.5 leading-snug">
          {subtitle || 'Get all courses, Store books & full mocks in one pass.'}
        </p>
      </div>
      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FCD34D] to-[#F59E0B] text-[#111827] px-3 py-1.5 text-[11px] font-bold tracking-tight group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
        Compare <ArrowRight className="w-3 h-3" />
      </span>
    </button>
  );
}
