import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import CheckoutModal from '@/components/CheckoutModal';
import { useAuth } from '@/lib/auth';
import { useCurrency } from '@/hooks/useCurrency';
import { useExam } from '@/context/ExamContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePricing } from '@/context/PricingContext';
import { PRACTICE_DAILY_LIMIT, MOCK_TOTAL_LIMIT } from '@/hooks/usePlanAccess';
import '@/components/pricing/hub-checkout.css';

const GRADIENT_PALETTES = [
  'linear-gradient(135deg,#0D9488,#14B8A6)',
  'linear-gradient(135deg,#059669,#34D399)',
  'linear-gradient(135deg,#2563EB,#60A5FA)',
  'linear-gradient(135deg,#7C3AED,#A78BFA)',
  'linear-gradient(135deg,#16A34A,#4ADE80)',
  'linear-gradient(135deg,#4338CA,#818CF8)',
];

function getCourseGradient(id: string, themeColor?: string) {
  if (themeColor) {
    return `linear-gradient(135deg, ${themeColor}, ${themeColor}CC)`;
  }
  const idx = id ? id.charCodeAt(0) % GRADIENT_PALETTES.length : 0;
  return GRADIENT_PALETTES[idx];
}

function DoubtsterLogo({ uid }: { uid: string }) {
  const gradId = `hub-dg-${uid}`;
  const clipId = `hub-dc-${uid}`;
  return (
    <svg viewBox="0 0 512 512" width="100%" height="100%" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8DBBFF" />
          <stop offset="1" stopColor="#2F7BFF" />
        </linearGradient>
        <clipPath id={clipId}>
          <rect width="512" height="512" rx="120" />
        </clipPath>
      </defs>
      <rect width="512" height="512" rx="120" fill={`url(#${gradId})`} />
      <g clipPath={`url(#${clipId})`}>
        <ellipse cx="256" cy="-40" rx="380" ry="190" fill="#fff" opacity=".22" />
      </g>
      <rect x="3" y="3" width="506" height="506" rx="117" fill="none" stroke="#1F63D8" strokeWidth="6" />
      <g transform="translate(256 256) scale(1.1) translate(-256 -272)">
        <path
          d="M176 206C176 156 214 120 262 120C312 120 344 152 344 196C344 238 316 256 292 274C270 290 256 302 256 334"
          fill="none"
          stroke="#fff"
          strokeWidth="48"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M232 384L232 438L282 411Z"
          fill="#FFF1A6"
          stroke="#FFF1A6"
          strokeWidth="22"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}

function TelegramBadgeIcon() {
  return (
    <svg className="hub-tg-anim" viewBox="0 0 240 240" width="14" height="14" aria-hidden="true">
      <circle cx="120" cy="120" r="120" fill="#2AABEE" />
      <path fill="#fff" d="M98 175c-3.9 0-3.2-1.5-4.6-5.2L82 132.2 176 80l3.2 2.8-2 3-74 67" />
      <path fill="#fff" d="M98 175c3 0 4.3-1.4 6-3l16-15.6-20-12" />
      <path
        fill="#fff"
        d="M100 144.4l48.4 35.7c5.5 3 9.5 1.5 10.9-5.1L179 82.2c2-8-3-11.6-8.3-9.3L57 121c-7.7 3-7.6 7.3-1.4 9.2l30.6 9.5 71-44.8c3.3-2 6.4-.9 3.9 1.3"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg className="hub-chk" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg className="hub-chk" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M6 6l8 8M14 6l-8 8" />
    </svg>
  );
}

export default function PricingModal() {
  const {
    isPricingModalOpen,
    closePricingModal,
    isCheckoutOpen,
    openCheckout,
    closeCheckout,
    config,
    isLoading,
  } = usePricing();

  const { user, profile, refreshProfile } = useAuth() as any;
  const { formatPrice, currency, getRegionalPrice } = useCurrency();
  const { allExams } = useExam();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>('global');
  const [selectedCycleId, setSelectedCycleId] = useState<string>('');
  const [courses, setCourses] = useState<any[]>([]);
  const [isCoursesLoading, setIsCoursesLoading] = useState<boolean>(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [logoFailed, setLogoFailed] = useState(false);

  const billRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLSpanElement | null>(null);

  // Fetch real active courses from Supabase
  useEffect(() => {
    let active = true;
    async function fetchCourses() {
      setIsCoursesLoading(true);
      try {
        const { data } = await supabase
          .from('courses')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false });
        if (data && active) {
          const isComingSoonDate = (launchDate?: string | null) => {
            if (!launchDate) return false;
            if (launchDate.toLowerCase() === 'coming soon') return true;
            const parsed = Date.parse(launchDate);
            return !isNaN(parsed) && new Date(launchDate) > new Date();
          };
          const sortedData = [...data].sort((a, b) => {
            const aUpcoming = isComingSoonDate(a.launch_date);
            const bUpcoming = isComingSoonDate(b.launch_date);
            if (!aUpcoming && bUpcoming) return -1;
            if (aUpcoming && !bUpcoming) return 1;
            return 0;
          });
          setCourses(sortedData);
        }
      } catch (err) {
        console.error('Failed to fetch courses for pricing modal', err);
      } finally {
        if (active) setIsCoursesLoading(false);
      }
    }
    fetchCourses();
    return () => {
      active = false;
    };
  }, []);

  // Derive visible plans & cycles
  const plans = useMemo(() => config?.plans?.filter((p) => p.isVisible !== false) || [], [config?.plans]);
  const explorerPlan = useMemo(() => plans.find((p) => p.id === 'explorer'), [plans]);
  const globalPlan = useMemo(
    () => plans.find((p) => p.id === 'global') || plans.find((p) => p.id !== 'explorer'),
    [plans]
  );

  // Sort cycles cleanly so Monthly comes before Quarterly
  const orderedCycles = useMemo(() => {
    const raw = globalPlan?.cycles || [];
    if (raw.length === 0) {
      return [
        {
          id: 'monthly',
          name: 'Monthly',
          price: globalPlan?.monthlyPrice ?? 19,
          durationValue: 1,
          durationUnit: 'months' as const,
          regionalPrices: globalPlan?.regionalPrices,
        },
        {
          id: 'quarterly',
          name: 'Quarterly',
          price: globalPlan?.quarterlyPrice ?? 39,
          durationValue: 3,
          durationUnit: 'months' as const,
          regionalPrices: globalPlan?.regionalPrices,
        },
      ];
    }
    return [...raw].sort((a, b) => {
      const aDays = a.durationValue * (a.durationUnit === 'years' ? 365 : a.durationUnit === 'months' ? 30 : 1);
      const bDays = b.durationValue * (b.durationUnit === 'years' ? 365 : b.durationUnit === 'months' ? 30 : 1);
      return aDays - bDays;
    });
  }, [globalPlan]);

  // Ensure selectedCycleId points to a valid cycle (default Monthly)
  useEffect(() => {
    if (orderedCycles.length > 0 && !orderedCycles.some((c) => c.id === selectedCycleId)) {
      setSelectedCycleId(orderedCycles[0].id);
    }
  }, [orderedCycles, selectedCycleId]);

  const currentCycle = useMemo(
    () => orderedCycles.find((c) => c.id === selectedCycleId) || orderedCycles[0],
    [orderedCycles, selectedCycleId]
  );

  // Monthly & Quarterly reference cycles for Save % & comparison calculations
  const monthlyCycle = useMemo(
    () =>
      orderedCycles.find((c) => {
        const n = (c.name || '').toLowerCase();
        return (n.includes('month') && !n.includes('quarter')) || (c.durationValue === 1 && c.durationUnit === 'months');
      }) || orderedCycles[0],
    [orderedCycles]
  );

  const quarterlyCycle = useMemo(
    () =>
      orderedCycles.find((c) => {
        const n = (c.name || '').toLowerCase();
        return n.includes('quarter') || (c.durationValue === 3 && c.durationUnit === 'months');
      }),
    [orderedCycles]
  );

  // Regional price computation
  const monthlyRegional = useMemo(
    () =>
      monthlyCycle
        ? getRegionalPrice(monthlyCycle.price, monthlyCycle.regionalPrices || globalPlan?.regionalPrices)
        : null,
    [monthlyCycle, globalPlan?.regionalPrices, getRegionalPrice]
  );

  const quarterlyRegional = useMemo(
    () =>
      quarterlyCycle
        ? getRegionalPrice(quarterlyCycle.price, quarterlyCycle.regionalPrices || globalPlan?.regionalPrices)
        : null,
    [quarterlyCycle, globalPlan?.regionalPrices, getRegionalPrice]
  );

  const savePct = useMemo(() => {
    if (!monthlyRegional || !quarterlyRegional) return 0;
    const fullQuarter = monthlyRegional.amount * 3;
    if (fullQuarter <= 0 || quarterlyRegional.amount >= fullQuarter) return 0;
    return Math.round((1 - quarterlyRegional.amount / fullQuarter) * 100);
  }, [monthlyRegional, quarterlyRegional]);

  const activeRegional = useMemo(
    () =>
      currentCycle
        ? getRegionalPrice(currentCycle.price, currentCycle.regionalPrices || globalPlan?.regionalPrices)
        : { amount: 0, currency: currency.code, isFixed: false },
    [currentCycle, globalPlan?.regionalPrices, getRegionalPrice, currency.code]
  );

  const isQuarterlySelected =
    currentCycle &&
    ((currentCycle.name || '').toLowerCase().includes('quarter') ||
      (currentCycle.durationValue === 3 && currentCycle.durationUnit === 'months'));

  // Position sliding pill knob under active billing button
  useLayoutEffect(() => {
    if (!isPricingModalOpen) return;
    const placeKnob = () => {
      const container = billRef.current;
      const knob = knobRef.current;
      if (!container || !knob) return;
      const activeBtn = container.querySelector('button.on') as HTMLButtonElement | null;
      if (!activeBtn) return;
      knob.style.width = `${activeBtn.offsetWidth}px`;
      knob.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
    };
    placeKnob();
    const raf = requestAnimationFrame(placeKnob);
    window.addEventListener('resize', placeKnob);
    document.fonts?.ready?.then(placeKnob).catch(() => { });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', placeKnob);
    };
  }, [isPricingModalOpen, selectedCycleId, orderedCycles.length, savePct, isLoading]);

  // Escape key to close Upgrade Hub
  useEffect(() => {
    if (!isPricingModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePricingModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPricingModalOpen, closePricingModal]);

  const handlePlanSelect = async (planId: string) => {
    if (!user) {
      closePricingModal();
      navigate('/auth');
      return;
    }

    if (planId !== 'explorer') {
      setSelectedPlan(planId);
      closePricingModal();
      openCheckout();
      return;
    }

    setIsUpdating('explorer');
    try {
      try {
        await supabase.functions.invoke('cancel-subscription');
      } catch (e) {
        console.error('Failed to cancel gateway subscription during downgrade:', e);
      }

      const { error } = await (supabase as any).rpc('switch_to_explorer_plan');
      if (error) throw error;

      await refreshProfile();
      toast({
        title: 'Plan Updated',
        description: 'Success! You have switched to the Explorer tier.',
      });
      closePricingModal();
    } catch (error: any) {
      toast({
        title: 'Update Failed',
        description: error.message || 'Could not switch to Explorer plan.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(null);
    }
  };

  if (!isPricingModalOpen && !isCheckoutOpen) return null;

  const isCurrentExplorer = profile?.selected_plan === 'explorer';
  const isPaidPlan = Boolean(profile?.selected_plan && profile.selected_plan !== 'explorer');
  const isCurrentGlobal = profile?.selected_plan === 'global';

  const checkoutPlanMeta = plans.find((p) => p.id === selectedPlan) || globalPlan;
  const currencyLabel =
    currency.country && currency.country !== 'XX' && currency.country !== 'MANUAL'
      ? `${currency.country} · ${currency.code}`
      : currency.code;

  return (
    <>
      {isPricingModalOpen && (
        <div
          className="hub-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Upgrade Hub"
          onClick={closePricingModal}
        >
          <div className="hub-modal" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="hub-mhd">
              <div className="hub-mhd-l">
                {!logoFailed ? (
                  <img
                    src="/logo.webp"
                    alt="ItaloStudy"
                    className="hub-logo-img"
                    onError={() => setLogoFailed(true)}
                  />
                ) : (
                  <span className="hub-logo-fallback">
                    <span>italo</span>study
                  </span>
                )}
                <div className="hub-mhd-sep" />
                <span className="hub-mhd-title">Choose your plan</span>
              </div>
              <button type="button" className="hub-close" aria-label="Close" onClick={closePricingModal}>
                <svg viewBox="0 0 16 16">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>

            {isLoading ? (
              <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-[#7664FF]" />
                <span className="text-sm font-medium">Loading personalized pricing…</span>
              </div>
            ) : (
              <>
                <div className="hub-pv">
                  {/* Left rail */}
                  <div className="hub-pv-left">
                    <h2>
                      Go Premium,
                      <br />
                      <span>ace every exam.</span>
                    </h2>
                    <p className="hub-sub">
                      Unlock full access and take your preparation to the next level.
                    </p>
                    <div className="hub-proof">
                      <span className="stu">🔥 1,200+ students</span>
                      <span className="tp">⭐ 4.8 / 5 Trustpilot</span>
                    </div>
                    <ul className="hub-flist">
                      <li>
                        <div className="hub-ic" style={{ background: '#6366F1' }}>
                          <svg viewBox="0 0 24 24">
                            <path d="M4 6h16M4 12h16M4 18h16" />
                          </svg>
                        </div>
                        <span>
                          <b>Unlimited practice</b>
                          <br />
                          Access every question
                        </span>
                      </li>
                      <li>
                        <div className="hub-ic" style={{ background: '#0891B2' }}>
                          <svg viewBox="0 0 24 24">
                            <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                            <rect x="9" y="3" width="6" height="4" rx="1" />
                          </svg>
                        </div>
                        <span>
                          <b>Mock simulations</b>
                          <br />
                          Full-length with analysis
                        </span>
                      </li>
                      <li>
                        <div className="hub-ic" style={{ background: '#059669' }}>
                          <svg viewBox="0 0 24 24">
                            <path d="M12 20V10M6 20V4M18 20v-6" />
                          </svg>
                        </div>
                        <span>
                          <b>Advanced analytics</b>
                          <br />
                          Track performance in detail
                        </span>
                      </li>
                      <li>
                        <div className="hub-ic" style={{ background: '#D97706' }}>
                          <svg viewBox="0 0 24 24">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <path d="M14 2v6h6" />
                          </svg>
                        </div>
                        <span>
                          <b>Notes and PDFs</b>
                          <br />
                          Download study material
                        </span>
                      </li>
                      <li>
                        <div className="hub-ic" style={{ background: '#2AABEE' }}>
                          <svg viewBox="0 0 24 24">
                            <path d="M22 2L11 13" />
                            <path d="M22 2L15 22l-4-9-9-4z" />
                          </svg>
                        </div>
                        <span>
                          <b>24/7 CEnT-S seat tracker</b>
                          <br />
                          Telegram and web alerts
                        </span>
                      </li>
                      <li>
                        <div className="hub-ic" style={{ background: 'var(--hub-blue)' }}>
                          <svg viewBox="0 0 24 24">
                            <rect x="5" y="2" width="14" height="20" rx="3" />
                            <path d="M11 18h2" />
                          </svg>
                        </div>
                        <span>
                          <b>Multi-device</b>
                          <br />
                          Phone, tablet and laptop
                        </span>
                      </li>
                    </ul>
                    <div className="hub-courses-link">
                      <button
                        type="button"
                        onClick={() => {
                          closePricingModal();
                          navigate('/courses');
                        }}
                      >
                        <span>Prefer individual courses?</span>
                        <svg viewBox="0 0 24 24">
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Center: Plans */}
                  <div className="hub-pv-center">
                    <div className="hub-bill" role="tablist" aria-label="Billing period" ref={billRef}>
                      <span className="hub-knob" ref={knobRef} />
                      {orderedCycles.map((cycle) => {
                        const isActive = currentCycle?.id === cycle.id;
                        const label = cycle.name.replace(/\s*Plan$/i, '');
                        const isQuarterCycle =
                          label.toLowerCase().includes('quarter') ||
                          (cycle.durationValue === 3 && cycle.durationUnit === 'months');
                        return (
                          <button
                            key={cycle.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            className={isActive ? 'on' : ''}
                            onClick={() => {
                              setSelectedPlan(globalPlan?.id || 'global');
                              setSelectedCycleId(cycle.id);
                            }}
                          >
                            <span>{label}</span>
                            {isQuarterCycle && savePct > 0 && (
                              <span className="hub-save">Save {savePct}%</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="hub-pcards">
                      {/* Explorer Card */}
                      <div className="hub-pcard">
                        <h3>{explorerPlan?.name || 'Explorer'}</h3>
                        <p className="hub-desc">
                          {explorerPlan?.description || 'Try ItaloStudy and build a daily habit.'}
                        </p>
                        <div className="hub-pr">
                          <b>Free</b>
                        </div>
                        <p className="hub-psub">Free forever</p>
                        <button
                          type="button"
                          className="hub-cta ghost"
                          disabled={Boolean(user && (isCurrentExplorer || isPaidPlan || isUpdating !== null))}
                          onClick={() => handlePlanSelect('explorer')}
                        >
                          {isUpdating === 'explorer' ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : !user ? (
                            'Start for free'
                          ) : isCurrentExplorer ? (
                            'Current Plan'
                          ) : isPaidPlan ? (
                            'Downgrade Unavailable'
                          ) : (
                            'Start for free'
                          )}
                        </button>

                        <button
                          type="button"
                          className="hub-ai-row off"
                          onClick={() => setSelectedPlan(globalPlan?.id || 'global')}
                        >
                          <div className="hub-dlw">
                            <DoubtsterLogo uid="exp" />
                          </div>
                          <div>
                            <div className="hub-t">Doubtster AI</div>
                            <div className="hub-t2">
                              <span className="hub-link">Coming soon · With Global</span>
                            </div>
                          </div>
                        </button>

                        <ul className="hub-fts">
                          <li>
                            <CheckIcon />
                            <span>
                              <b>{PRACTICE_DAILY_LIMIT}</b> daily questions
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>
                              A <b>trial</b> learning module
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>
                              <b>{MOCK_TOTAL_LIMIT}</b> mock simulation
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>Basic analytics</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>Detailed explanations</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>Performance insights</span>
                          </li>
                        </ul>
                      </div>

                      {/* Global Card */}
                      <div className="hub-pcard feat">
                        <span className="hub-tag">{globalPlan?.badge || 'POPULAR'}</span>
                        <h3>{globalPlan?.name || 'Global'}</h3>
                        <p className="hub-desc">
                          {globalPlan?.description || 'Full preparation, plus admission support.'}
                        </p>

                        <div className="hub-pr">
                          <b>
                            {config?.mode === 'beta'
                              ? 'Free'
                              : formatPrice(activeRegional.amount, activeRegional.currency)}
                          </b>
                          {config?.mode === 'beta' && activeRegional.amount > 0 && (
                            <span className="hub-was">
                              {formatPrice(activeRegional.amount, activeRegional.currency)}
                            </span>
                          )}
                          {config?.mode !== 'beta' && isQuarterlySelected && monthlyRegional && monthlyRegional.amount * 3 > activeRegional.amount && (
                            <span className="hub-was">
                              {formatPrice(monthlyRegional.amount * 3, monthlyRegional.currency)}
                            </span>
                          )}
                          {config?.mode !== 'beta' && (
                            <span className="hub-per">
                              {isQuarterlySelected
                                ? '/ 3 months'
                                : currentCycle?.durationUnit === 'years'
                                  ? '/ year'
                                  : '/ month'}
                            </span>
                          )}
                        </div>
                        <p className="hub-psub">
                          {config?.mode === 'beta'
                            ? 'Beta access enabled'
                            : isQuarterlySelected
                              ? `${formatPrice(activeRegional.amount / 3, activeRegional.currency)} a month, billed quarterly`
                              : currentCycle?.durationUnit === 'years'
                                ? `${formatPrice(activeRegional.amount / 12, activeRegional.currency)} a month, billed yearly`
                                : 'Billed monthly'}
                        </p>

                        <button
                          type="button"
                          className="hub-cta solid"
                          disabled={Boolean(user && (isCurrentGlobal || isUpdating !== null))}
                          onClick={() => handlePlanSelect(globalPlan?.id || 'global')}
                        >
                          {!user ? (
                            <>
                              Log in to upgrade
                              <svg className="hub-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4 10h12M11 5l5 5-5 5" />
                              </svg>
                            </>
                          ) : isCurrentGlobal ? (
                            'Current Plan'
                          ) : (
                            <>
                              Upgrade now
                              <svg className="hub-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4 10h12M11 5l5 5-5 5" />
                              </svg>
                            </>
                          )}
                        </button>

                        <div className="hub-ai-row on">
                          <div className="hub-dlw">
                            <DoubtsterLogo uid="glb" />
                          </div>
                          <div>
                            <div className="hub-t">
                              Doubtster AI <em>SOON</em>
                            </div>
                            <div className="hub-t2">
                              <b>Included at launch.</b> Unlimited chat + 10 videos
                            </div>
                          </div>
                        </div>

                        <ul className="hub-fts">
                          <li>
                            <CheckIcon />
                            <span>
                              <b>Everything</b> in Explorer
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>
                              <b>All</b> modules and questions
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>
                              Full <b>mock simulations</b>
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>Detailed explanations</span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>Full analytics</span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>
                              <b>24/7 CEnT-S seat tracker</b> <TelegramBadgeIcon />
                            </span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>University selection support</span>
                          </li>
                          <li>
                            <CheckIcon />
                            <span>Priority support</span>
                          </li>
                        </ul>
                      </div>
                    </div>

                    <div className="hub-oneplan">
                      One plan covers <b>every</b> exam: IMAT, CEnT-S, TIL-I, Bocconi, IELTS, SAT and TOLC.
                    </div>
                  </div>

                  {/* Right: Available courses (real Supabase courses, real images, location pricing) */}
                  <div className="hub-pv-right">
                    <div className="hub-pv-right-head">
                      <h4>Available courses</h4>
                      <span className="hub-loc-badge" title="Prices shown for your location">
                        {currencyLabel}
                      </span>
                    </div>
                    <div className="hub-clist-wrap">
                      <div className="hub-clist">
                        {isCoursesLoading ? (
                          <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                            <Loader2 className="w-5 h-5 animate-spin text-[#7664FF]" />
                            <span>Loading courses…</span>
                          </div>
                        ) : courses.length === 0 ? (
                          <div className="py-12 text-center text-xs text-slate-400">
                            No active courses right now.
                          </div>
                        ) : (
                          courses.map((c) => {
                            const isComingSoon = Boolean(
                              c.launch_date &&
                              (c.launch_date.toLowerCase() === 'coming soon' ||
                                (!isNaN(Date.parse(c.launch_date)) && new Date(c.launch_date) > new Date()))
                            );
                            const imgSrc = !failedImages[c.id] ? c.thumbnail_url || c.banner_url : '';
                            const examMeta =
                              (c.exam_model_id && allExams[c.exam_model_id]?.name) ||
                              c.exam_model_name ||
                              'Preparation Course';

                            // Location-aware pricing matching CourseCard & CourseCheckout
                            const origLocal = getRegionalPrice(c.price_eur || 0, c.regional_prices);
                            const discountKey = `${currency.code}_discount`;
                            const hasRegionalDiscount = Boolean(
                              c.regional_prices &&
                              typeof c.regional_prices[discountKey] === 'number' &&
                              c.regional_prices[discountKey] > 0
                            );
                            const hasDiscount =
                              (typeof c.discount_price_eur === 'number' &&
                                c.discount_price_eur > 0 &&
                                c.discount_price_eur < (c.price_eur || Infinity)) ||
                              hasRegionalDiscount;

                            const finalLocal = hasDiscount
                              ? getRegionalPrice(
                                c.discount_price_eur || c.price_eur || 0,
                                hasRegionalDiscount
                                  ? { [currency.code]: c.regional_prices[discountKey] }
                                  : undefined
                              )
                              : origLocal;

                            const formattedFinal =
                              c.is_free || finalLocal.amount === 0
                                ? 'FREE'
                                : formatPrice(finalLocal.amount, finalLocal.currency);
                            const showOrigStrike =
                              hasDiscount &&
                              !c.is_free &&
                              origLocal.amount > finalLocal.amount;

                            return (
                              <button
                                key={c.id}
                                type="button"
                                className="hub-ccard"
                                onClick={() => {
                                  closePricingModal();
                                  navigate(`/courses/${c.id}`);
                                }}
                              >
                                <div className="hub-cthumb-wrap">
                                  {imgSrc ? (
                                    <img
                                      src={imgSrc}
                                      alt={c.title}
                                      className="hub-cthumb-img"
                                      onError={() =>
                                        setFailedImages((prev) => ({ ...prev, [c.id]: true }))
                                      }
                                    />
                                  ) : (
                                    <div
                                      className="hub-cthumb"
                                      style={{ background: getCourseGradient(c.id, c.theme_color) }}
                                    >
                                      {(c.title || 'C').charAt(0).toUpperCase()}
                                    </div>
                                  )}
                                </div>
                                <div className="hub-cinfo">
                                  <div className="hub-cname">{c.title}</div>
                                  <div className="hub-cmeta">{examMeta}</div>
                                  <div className="hub-cprice-row">
                                    {isComingSoon ? (
                                      <>
                                        <span className="hub-cbtn open">REGISTRATION OPEN</span>
                                        {!c.is_free && finalLocal.amount > 0 && (
                                          <span className="hub-cmeta" style={{ marginTop: 0 }}>
                                            {formattedFinal}
                                          </span>
                                        )}
                                      </>
                                    ) : hasDiscount && showOrigStrike ? (
                                      <>
                                        <span className="hub-cbtn sale">{formattedFinal} SALE</span>
                                        <span className="hub-cwas">
                                          {formatPrice(origLocal.amount, origLocal.currency)}
                                        </span>
                                      </>
                                    ) : c.is_free || finalLocal.amount === 0 ? (
                                      <span className="hub-cbtn open">FREE</span>
                                    ) : (
                                      <span className="hub-cbtn price">{formattedFinal}</span>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>

                    <div className="hub-right-foot">
                      <button
                        type="button"
                        className="hub-right-cta"
                        onClick={() => {
                          closePricingModal();
                          navigate('/courses');
                        }}
                      >
                        <div>
                          <span>Browse all {courses.length > 0 ? `${courses.length} ` : ''}courses</span>
                          <small>Dedicated exam batches, lectures & PDFs</small>
                        </div>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M9 6l6 6-6 6" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="hub-pfoot">
                  <div className="hub-trust">
                    <span>
                      <svg viewBox="0 0 24 24">
                        <rect x="4" y="11" width="16" height="10" rx="2" />
                        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                      </svg>
                      Secure payment
                    </span>
                    <span>
                      <svg viewBox="0 0 24 24">
                        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                      Cancel anytime
                    </span>
                    <span>
                      <svg viewBox="0 0 24 24">
                        <path d="M13 2L3 14h9l-1 8 10-12h-9z" />
                      </svg>
                      Instant access
                    </span>
                    <div className="hub-pfoot-links">
                      <a href="https://italostudy.com/privacy" target="_blank" rel="noopener noreferrer">
                        Privacy
                      </a>
                      <a href="https://italostudy.com/terms" target="_blank" rel="noopener noreferrer">
                        Terms
                      </a>
                      <a href="https://italostudy.com/refund" target="_blank" rel="noopener noreferrer">
                        Refunds
                      </a>
                    </div>
                  </div>
                  <div className="hub-pays" aria-label="Accepted payment methods">
                    <span className="hub-pay-chip" title="Visa">
                      <img src="/payments/visa.webp" alt="Visa" />
                    </span>
                    <span className="hub-pay-chip" title="Mastercard">
                      <img src="/payments/mastercard.webp" alt="Mastercard" />
                    </span>
                    <span className="hub-pay-chip" title="UPI">
                      <img src="/payments/upi.webp" alt="UPI" />
                    </span>
                    <span className="hub-pay-chip" title="PayPal">
                      <img src="/payments/paypal.webp" alt="PayPal" />
                    </span>
                    <span className="hub-pay-chip" title="Apple Pay">
                      <img src="/payments/applepay.webp" alt="Apple Pay" className="tall" />
                    </span>
                    <span className="hub-pay-chip" title="Google Pay">
                      <img src="/payments/googlepay.webp" alt="Google Pay" className="tall" />
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={closeCheckout}
        planId={selectedPlan}
        planName={checkoutPlanMeta?.name || selectedPlan}
        amount={currentCycle?.price || 0}
        currency="EUR"
        regionalPrices={currentCycle?.regionalPrices || checkoutPlanMeta?.regionalPrices}
        billingCycle={currentCycle?.name || 'Monthly'}
        durationValue={currentCycle?.durationValue || (currentCycle as any)?.duration_value}
        durationUnit={currentCycle?.durationUnit || (currentCycle as any)?.duration_unit}
      />
    </>
  );
}
