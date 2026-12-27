import { APP_UI, PLAY_BILLING, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { PlayPlans } from '@/app-ui/PlayPlans';
import { planItem, PlansPopup } from '@/app-ui/pay';
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
    if (PLAY_BILLING) return <PlayPlans />;
    if (!PURCHASES_ENABLED) return null;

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
  const [selectedCheckoutCycle, setSelectedCheckoutCycle] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [isCoursesLoading, setIsCoursesLoading] = useState<boolean>(true);
  const [storeProducts, setStoreProducts] = useState<any[]>([]);
  const [isProductsLoading, setIsProductsLoading] = useState<boolean>(true);
  const [rightTab, setRightTab] = useState<'courses' | 'books'>('courses');
  const [expandedBundles, setExpandedBundles] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [logoFailed, setLogoFailed] = useState(false);

  const billRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLSpanElement | null>(null);
  const coursesTabRef = useRef<HTMLButtonElement | null>(null);
  const booksTabRef = useRef<HTMLButtonElement | null>(null);
  const rightRailRef = useRef<HTMLDivElement | null>(null);
  const [coursesRevealKey, setCoursesRevealKey] = useState(0);
  const [booksRevealKey, setBooksRevealKey] = useState(0);

  // Fetch real active courses and store products from Supabase
  useEffect(() => {
    let active = true;
    async function fetchCatalog() {
      setIsCoursesLoading(true);
      setIsProductsLoading(true);
      try {
        const [coursesRes, productsRes] = await Promise.all([
          supabase
            .from('courses')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false }),
          (supabase as any)
            .from('store_products')
            .select('id, title, slug, price, discount_price, currency, type, images, is_bundle, bundle_items, is_active, metadata')
            .order('title', { ascending: true }),
        ]);

        if (coursesRes.data && active) {
          const isComingSoonDate = (launchDate?: string | null) => {
            if (!launchDate) return false;
            if (launchDate.toLowerCase() === 'coming soon') return true;
            const parsed = Date.parse(launchDate);
            return !isNaN(parsed) && new Date(launchDate) > new Date();
          };
          const sortedData = [...coursesRes.data].sort((a, b) => {
            const aUpcoming = isComingSoonDate(a.launch_date);
            const bUpcoming = isComingSoonDate(b.launch_date);
            if (!aUpcoming && bUpcoming) return -1;
            if (aUpcoming && !bUpcoming) return 1;
            return 0;
          });
          setCourses(sortedData);
        }
        if (productsRes.data && active) {
          setStoreProducts(productsRes.data);
        }
      } catch (err) {
        console.error('Failed to fetch courses/products for pricing modal', err);
      } finally {
        if (active) {
          setIsCoursesLoading(false);
          setIsProductsLoading(false);
        }
      }
    }
    fetchCatalog();
    return () => {
      active = false;
    };
  }, []);

  const detectExamLabel = (title?: string | null, explicit?: string | null): string => {
    const raw = `${explicit || ''} ${title || ''}`.trim();
    if (/cent[-\s]?s/i.test(raw)) return 'CEnT-S';
    if (/\bimat\b/i.test(raw)) return 'IMAT';
    if (/\btil[-\s]?i\b/i.test(raw)) return 'TIL-I';
    if (/bocconi/i.test(raw)) return 'Bocconi';
    if (/\bsat\b/i.test(raw)) return 'SAT';
    if (/tolc/i.test(raw)) return 'TOLC';
    if (/ielts/i.test(raw)) return 'IELTS';
    return 'All Exams';
  };

  const triggerResourceFlyToHeader = (
    sourceEl: HTMLElement | null,
    targetTab: 'courses' | 'books'
  ) => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isStackedLayout = typeof window !== 'undefined' && window.innerWidth <= 1060;

    const switchTab = () => {
      setRightTab(targetTab);
      if (targetTab === 'books') {
        setBooksRevealKey((k) => k + 1);
      } else {
        setCoursesRevealKey((k) => k + 1);
      }
      if (isStackedLayout) {
        rightRailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const tgt = targetTab === 'courses' ? coursesTabRef.current : booksTabRef.current;
    if (prefersReducedMotion || !sourceEl || !tgt) {
      switchTab();
      return;
    }

    const sr = sourceEl.getBoundingClientRect();
    const initialTr = tgt.getBoundingClientRect();
    const isTargetOffscreen =
      initialTr.top < 16 || initialTr.bottom > window.innerHeight - 16;

    if (isStackedLayout && isTargetOffscreen) {
      rightRailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    const sx = sr.left + sr.width * 0.5;
    const sy = sr.top + sr.height * 0.5;
    const ex = Math.max(24, Math.min(window.innerWidth - 24, initialTr.left + initialTr.width * 0.5));
    const ey = Math.max(36, Math.min(window.innerHeight - 44, initialTr.top + initialTr.height * 0.5));
    const isNarrow = window.innerWidth <= 700;
    const startSize = isNarrow ? 38 : 48;
    const endSize = isNarrow ? 24 : 28;

    // Create flying golden Orb (Video icon for courses, Book icon for books)
    const orb = document.createElement('div');
    orb.className = 'hub-fly-orb';
    orb.innerHTML =
      targetTab === 'courses'
        ? '<svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 8.5 16 12 10 15.5 10 8.5" fill="#111827" stroke="none"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';
    Object.assign(orb.style, {
      left: `${sx - startSize / 2}px`,
      top: `${sy - startSize / 2}px`,
      width: `${startSize}px`,
      height: `${startSize}px`,
    });
    document.body.appendChild(orb);

    orb.animate(
      [
        { transform: 'scale(0.35) rotate(-18deg)', opacity: 0.4 },
        { transform: 'scale(1.12) rotate(6deg)', opacity: 1, offset: 0.65 },
        { transform: 'scale(1) rotate(0deg)', opacity: 1 },
      ],
      { duration: 200, easing: 'cubic-bezier(0.2, 1.5, 0.3, 1)', fill: 'forwards' }
    );

    const arcLift = isNarrow ? 55 : 110;
    const mx = sx + (ex - sx) * 0.45;
    const my = Math.max(24, Math.min(sy, ey) - arcLift);
    const steps = 32;
    const frames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const x = u * u * sx + 2 * u * t * mx + t * t * ex;
      const y = u * u * sy + 2 * u * t * my + t * t * ey;
      const sz = startSize + (endSize - startSize) * Math.pow(t, 1.25);
      frames.push({
        left: `${x - sz / 2}px`,
        top: `${y - sz / 2}px`,
        width: `${sz}px`,
        height: `${sz}px`,
        borderRadius: `${Math.round(14 * (sz / startSize))}px`,
        transform: `rotate(${Math.round(t * 360)}deg)`,
      });
    }

    const flightDuration = isNarrow ? 520 : 620;
    const flight = orb.animate(frames, {
      delay: 120,
      duration: flightDuration,
      easing: 'cubic-bezier(0.55, 0, 0.25, 1)',
      fill: 'forwards',
    });

    const startTime = performance.now();
    const trail = window.setInterval(() => {
      if (!document.body.contains(orb)) {
        window.clearInterval(trail);
        return;
      }
      const b = orb.getBoundingClientRect();
      const s = document.createElement('div');
      s.className = 'hub-fly-spark';
      const z = (isNarrow ? 6 : 8) + Math.random() * 12;
      Object.assign(s.style, {
        left: `${b.left + b.width / 2 - z / 2 + (Math.random() - 0.5) * 10}px`,
        top: `${b.top + b.height / 2 - z / 2 + (Math.random() - 0.5) * 10}px`,
        width: `${z}px`,
        height: `${z}px`,
      });
      document.body.appendChild(s);
      s.animate(
        [
          { opacity: 0.92, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(0.18) translateY(8px)' },
        ],
        { duration: 500, easing: 'ease-out', fill: 'forwards' }
      ).finished.then(() => s.remove());

      if (performance.now() - startTime > flightDuration + 100) {
        window.clearInterval(trail);
      }
    }, 26);

    flight.finished.then(() => {
      window.clearInterval(trail);
      orb.remove();
      setRightTab(targetTab);
      if (targetTab === 'books') {
        setBooksRevealKey((k) => k + 1);
      } else {
        setCoursesRevealKey((k) => k + 1);
      }

      // Measure live coordinates after any smooth scroll on mobile
      const landedTr = tgt.getBoundingClientRect();
      const lx = landedTr.left + landedTr.width * 0.5;
      const ly = landedTr.top + landedTr.height * 0.5;

      // Target tab bounce + shine + ripple rings + burst (matching Doubtster close)
      tgt.classList.remove('hub-tab-landed');
      void tgt.offsetWidth;
      tgt.classList.add('hub-tab-landed');
      window.setTimeout(() => tgt.classList.remove('hub-tab-landed'), 950);

      for (let k = 0; k < 2; k++) {
        window.setTimeout(() => {
          const ring = document.createElement('div');
          ring.className = 'hub-fly-ring';
          Object.assign(ring.style, {
            left: `${landedTr.left}px`,
            top: `${landedTr.top}px`,
            width: `${landedTr.width}px`,
            height: `${landedTr.height}px`,
            borderRadius: getComputedStyle(tgt).borderRadius || '8px',
          });
          document.body.appendChild(ring);
          window.setTimeout(() => ring.remove(), 1000);
        }, k * 190);
      }

      const burstRadius = isNarrow ? 28 : 40;
      for (let k = 0; k < 10; k++) {
        const sp = document.createElement('div');
        sp.className = 'hub-fly-spark';
        const z = 7 + Math.random() * 7;
        const a = (k / 10) * Math.PI * 2;
        Object.assign(sp.style, {
          left: `${lx - z / 2}px`,
          top: `${ly - z / 2}px`,
          width: `${z}px`,
          height: `${z}px`,
        });
        document.body.appendChild(sp);
        sp.animate(
          [
            { transform: 'translate(0,0)', opacity: 1 },
            { transform: `translate(${Math.cos(a) * burstRadius}px, ${Math.sin(a) * burstRadius}px) scale(0.25)`, opacity: 0 },
          ],
          { duration: 540, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'forwards' }
        ).finished.then(() => sp.remove());
      }
    });
  };

  // Derive visible plans & cycles
  const plans = useMemo(() => config?.plans?.filter((p) => p.isVisible !== false) || [], [config?.plans]);
  const explorerPlan = useMemo(() => plans.find((p) => p.id === 'explorer'), [plans]);
  const paidPlans = useMemo(() => plans.filter((p) => p.id !== 'explorer'), [plans]);
  const globalPlan = useMemo(
    () => paidPlans.find((p) => p.id === 'global') || paidPlans[0],
    [paidPlans]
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

  const resolvePlanCycle = (plan: any) => {
    const rawCycles = plan?.cycles || [];
    if (rawCycles.length === 0) {
      return {
        id: isQuarterlySelected ? 'quarterly' : 'monthly',
        name: isQuarterlySelected ? 'Quarterly' : 'Monthly',
        price: isQuarterlySelected
          ? plan?.quarterlyPrice ?? plan?.monthlyPrice ?? 0
          : plan?.monthlyPrice ?? plan?.quarterlyPrice ?? 0,
        durationValue: isQuarterlySelected ? 3 : 1,
        durationUnit: 'months' as const,
        isOneTime: false,
        regionalPrices: plan?.regionalPrices,
      };
    }
    if (rawCycles.length === 1) {
      return rawCycles[0];
    }
    const matching = rawCycles.find(
      (c: any) =>
        (currentCycle?.name && c.name?.toLowerCase() === currentCycle.name.toLowerCase()) ||
        (currentCycle &&
          c.durationValue === currentCycle.durationValue &&
          c.durationUnit === currentCycle.durationUnit)
    );
    return matching || rawCycles[0];
  };

  const handlePlanSelect = async (planId: string, cycleOverride?: any) => {
    if (!user) {
      closePricingModal();
      navigate('/auth');
      return;
    }

    if (planId !== 'explorer') {
      setSelectedPlan(planId);
      if (cycleOverride) setSelectedCheckoutCycle(cycleOverride);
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

  const checkoutPlanMeta = plans.find((p) => p.id === selectedPlan) || globalPlan;
  const activeCheckoutCycle = selectedCheckoutCycle || resolvePlanCycle(checkoutPlanMeta) || currentCycle;
  const currencyLabel =
    currency.country && currency.country !== 'XX' && currency.country !== 'MANUAL'
      ? `${currency.country} · ${currency.code}`
      : currency.code;
  const totalCardCount = 1 + (paidPlans.length > 0 ? paidPlans.length : 1);
  const pcardsGridClass =
    totalCardCount === 3
      ? 'hub-pcards cols-3'
      : totalCardCount > 3
        ? 'hub-pcards cols-multi'
        : 'hub-pcards';

  const checkout = (
    <CheckoutModal
      isOpen={isCheckoutOpen}
      onClose={closeCheckout}
      planId={selectedPlan}
      planName={checkoutPlanMeta?.name || selectedPlan}
      amount={activeCheckoutCycle?.price || 0}
      currency="EUR"
      regionalPrices={activeCheckoutCycle?.regionalPrices || checkoutPlanMeta?.regionalPrices}
      billingCycle={activeCheckoutCycle?.name || 'Monthly'}
      durationValue={activeCheckoutCycle?.durationValue || (activeCheckoutCycle as any)?.duration_value}
      durationUnit={activeCheckoutCycle?.durationUnit || (activeCheckoutCycle as any)?.duration_unit}
      isOneTime={Boolean((activeCheckoutCycle as any)?.isOneTime || selectedPlan === 'global_plus')}
    />
  );

  if (APP_UI) {
    const money = { formatPrice, getRegionalPrice, mode: config?.mode, comparison: config?.comparison };
    const leave = isPaidPlan ? 'To cancel your plan, open Settings, then Plan and billing.' : undefined;
    return (
      <>
        {isPricingModalOpen && (
          <PlansPopup
            loading={isLoading} busy={isUpdating} onClose={closePricingModal} first={selectedPlan}
            items={[
              { ...planItem(explorerPlan || { id: 'explorer' }, null, money), current: isCurrentExplorer, off: leave },
              ...(paidPlans.length ? paidPlans : [{ id: 'global', name: 'Global' }]).map((p: any) => ({ ...planItem(p, resolvePlanCycle(p), money), current: Boolean(user && profile?.selected_plan === p.id) })),
            ]}
            cycles={orderedCycles.map((c) => ({ id: c.id, label: c.durationUnit === 'months' && c.durationValue > 1 ? `${c.durationValue} months` : c.name.replace(/\s*Plan$/i, '') }))} cycle={currentCycle?.id}
            setCycle={(id) => { setSelectedPlan(globalPlan?.id || 'global'); setSelectedCycleId(id); setSelectedCheckoutCycle(null); }}
            onBuy={(id) => handlePlanSelect(id, id === 'explorer' ? undefined : resolvePlanCycle(paidPlans.find((p) => p.id === id)))}
            onCourses={() => { closePricingModal(); navigate('/courses'); }}
          />
        )}
        {checkout}
      </>
    );
  }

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
          <div className={`hub-modal${totalCardCount >= 3 ? ' wide' : ''}`} onClick={(e) => e.stopPropagation()}>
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
              {!isLoading && (
                <div className="hub-mhd-exams">
                  One plan covers <b>every</b> exam: IMAT, CEnT-S, TIL-I, Bocconi, IELTS, SAT and TOLC.
                </div>
              )}
              <button type="button" className="hub-close" aria-label="Close" data-android-back onClick={closePricingModal}>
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
                              setSelectedCheckoutCycle(null);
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

                    <div className={pcardsGridClass}>
                      {/* Explorer Card */}
                      <div className="hub-pcard">
                        <h3>{explorerPlan?.name || 'Explorer'}</h3>
                        <p className="hub-desc">
                          {explorerPlan?.description && explorerPlan.description.trim().toLowerCase() !== 'essential daily items.'
                            ? explorerPlan.description
                            : 'Start free with daily practice questions, a trial learning module & 1 full mock simulation.'}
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
                            <span>Full mock simulations</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>Detailed explanations</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>Full exam analytics</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>24/7 CEnT-S seat tracker</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>University selection support</span>
                          </li>
                          <li className="x">
                            <CrossIcon />
                            <span>Priority support</span>
                          </li>
                        </ul>
                      </div>

                      {/* Paid Plans from Admin (Global, Global Plus, and any custom plans) */}
                      {(paidPlans.length > 0
                        ? paidPlans
                        : [
                          {
                            id: 'global',
                            name: 'Global',
                            description: 'Full preparation, plus admission support.',
                            isPopular: true,
                            badge: 'POPULAR',
                          },
                        ]
                      ).map((plan: any, idx: number) => {
                        const planCycle = resolvePlanCycle(plan);
                        const planRegional = getRegionalPrice(
                          planCycle.price,
                          planCycle.regionalPrices || plan.regionalPrices
                        );
                        const isOneTimePlan = Boolean(planCycle.isOneTime || plan.id === 'global_plus');
                        const isCurrentThisPlan = Boolean(user && profile?.selected_plan === plan.id);
                        const planMonthlyRef =
                          plan.cycles?.find((c: any) => {
                            const n = (c.name || '').toLowerCase();
                            return (
                              (n.includes('month') && !n.includes('quarter')) ||
                              (c.durationValue === 1 && c.durationUnit === 'months')
                            );
                          }) || null;
                        const planMonthlyRegional = planMonthlyRef
                          ? getRegionalPrice(planMonthlyRef.price, planMonthlyRef.regionalPrices || plan.regionalPrices)
                          : null;
                        const isPlanQuarter =
                          (planCycle.name || '').toLowerCase().includes('quarter') ||
                          (planCycle.durationValue === 3 && planCycle.durationUnit === 'months');
                        const isFeatured = Boolean(
                          plan.isPopular || plan.badge || (idx === 0 && paidPlans.length === 1)
                        );
                        const isPlusCard = Boolean(
                          plan.id === 'global_plus' ||
                          isOneTimePlan ||
                          plan.autoIncludeAllCourses ||
                          (plan.includedProductIds?.length ?? 0) > 0 ||
                          (plan.includedCourseIds?.length ?? 0) > 0
                        );
                        const durVal = planCycle.durationValue || 1;
                        const durUnit = planCycle.durationUnit || 'months';
                        const perLabel =
                          durUnit === 'months' && durVal === 1
                            ? '/ month'
                            : durUnit === 'months' && durVal === 3
                              ? '/ 3 months'
                              : durUnit === 'years' && durVal === 1
                                ? '/ year'
                                : `/ ${durVal} ${durVal === 1 ? durUnit.replace(/s$/, '') : durUnit}`;

                        const subLabel =
                          config?.mode === 'beta'
                            ? 'Beta access enabled'
                            : isOneTimePlan
                              ? 'One-time payment · No auto-renewal'
                              : isPlanQuarter
                                ? `${formatPrice(planRegional.amount / 3, planRegional.currency)} a month, billed quarterly`
                                : durUnit === 'years'
                                  ? `${formatPrice(planRegional.amount / (12 * durVal), planRegional.currency)} a month, billed yearly`
                                  : 'Billed monthly';

                        const comparisonFeatures = (config?.comparison || [])
                          .map((row: any) => {
                            const val = row[plan.id];
                            if (!val) return null;
                            if (val === true || String(val).toLowerCase() === 'true' || String(val).toLowerCase() === 'unlimited') {
                              return row.name;
                            }
                            return `${row.name}: ${val}`;
                          })
                          .filter(Boolean) as string[];

                        const explicitFeatures =
                          Array.isArray(plan.features) && plan.features.length > 0
                            ? plan.features
                            : comparisonFeatures;

                        const showDefaultGlobalBullets =
                          plan.id === 'global' && explicitFeatures.length === 0;

                        return (
                          <div
                            key={plan.id}
                            className={`hub-pcard${isPlusCard ? ' plus' : isFeatured ? ' feat' : ''}`}
                          >
                            {(plan.badge || plan.isPopular || isPlusCard) && (
                              <span className="hub-tag">
                                {plan.badge || (isPlusCard ? 'ALL-ACCESS PASS' : 'POPULAR')}
                              </span>
                            )}
                            <h3>{plan.name}</h3>
                            <p className="hub-desc">
                              {plan.description && plan.description.trim().toLowerCase() !== 'support to enrollment.'
                                ? plan.description
                                : 'Everything you need to crack the exam — unlimited practice, full mocks & admission support.'}
                            </p>

                            <div className="hub-pr">
                              <b>
                                {config?.mode === 'beta'
                                  ? 'Free'
                                  : formatPrice(planRegional.amount, planRegional.currency)}
                              </b>
                              {config?.mode === 'beta' && planRegional.amount > 0 && (
                                <span className="hub-was">
                                  {formatPrice(planRegional.amount, planRegional.currency)}
                                </span>
                              )}
                              {config?.mode !== 'beta' &&
                                isPlanQuarter &&
                                planMonthlyRegional &&
                                planMonthlyRegional.amount * 3 > planRegional.amount && (
                                  <span className="hub-was">
                                    {formatPrice(planMonthlyRegional.amount * 3, planMonthlyRegional.currency)}
                                  </span>
                                )}
                              {config?.mode !== 'beta' && (
                                <span className="hub-per">{perLabel}</span>
                              )}
                            </div>
                            {isOneTimePlan && config?.mode !== 'beta' ? (
                              <div className="hub-onetime-row">
                                <span className="hub-onetime-tag">One-time payment</span>
                                <span className="hub-onetime-note">No auto-renewal</span>
                              </div>
                            ) : (
                              <p className="hub-psub">{subLabel}</p>
                            )}

                            <button
                              type="button"
                              className={`hub-cta ${isPlusCard ? 'plus-cta' : 'solid'}`}
                              disabled={Boolean(user && (isCurrentThisPlan || isUpdating !== null))}
                              onClick={() => handlePlanSelect(plan.id, planCycle)}
                            >
                              {!user ? (
                                <>
                                  Log in to upgrade
                                  <svg className="hub-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M4 10h12M11 5l5 5-5 5" />
                                  </svg>
                                </>
                              ) : isCurrentThisPlan ? (
                                'Current Plan'
                              ) : (
                                <>
                                  {isPlusCard ? 'Get All-Access Pass' : 'Upgrade now'}
                                  <svg className="hub-arrow" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M4 10h12M11 5l5 5-5 5" />
                                  </svg>
                                </>
                              )}
                            </button>

                            <div className="hub-ai-row on">
                              <div className="hub-dlw">
                                <DoubtsterLogo uid={`plan_${plan.id}`} />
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
                              {isPlusCard && (() => {
                                const planProdIds = Array.isArray(plan.includedProductIds) ? plan.includedProductIds : [];

                                return (
                                  <>
                                    {(plan.autoIncludeAllCourses || (plan.includedCourseIds?.length ?? 0) > 0) && (
                                      <li className="hub-perk-btn-li">
                                        <button
                                          type="button"
                                          className="hub-perk-dropdown-btn"
                                          onClick={(e) => triggerResourceFlyToHeader(e.currentTarget, 'courses')}
                                        >
                                          <span className="hub-perk-dropdown-l">
                                            <CheckIcon />
                                            <span>
                                              {plan.autoIncludeAllCourses ? (
                                                <>
                                                  <b>All Video Courses</b> + Upcoming
                                                </>
                                              ) : (
                                                <>
                                                  <b>{plan.includedCourseIds.length}</b> Video Course(s)
                                                </>
                                              )}
                                            </span>
                                          </span>
                                          <svg
                                            className="hub-perk-chev"
                                            style={{ transform: 'rotate(-90deg)' }}
                                            viewBox="0 0 20 20"
                                            aria-hidden="true"
                                          >
                                            <path d="M5 7.5l5 5 5-5" />
                                          </svg>
                                        </button>
                                      </li>
                                    )}
                                    {planProdIds.length > 0 && (
                                      <li className="hub-perk-btn-li">
                                        <button
                                          type="button"
                                          className="hub-perk-dropdown-btn"
                                          onClick={(e) => triggerResourceFlyToHeader(e.currentTarget, 'books')}
                                        >
                                          <span className="hub-perk-dropdown-l">
                                            <CheckIcon />
                                            <span>
                                              <b>{planProdIds.length}</b> Store Book{planProdIds.length === 1 ? '' : 's'} &amp; Mock Pack{planProdIds.length === 1 ? '' : 's'}
                                            </span>
                                          </span>
                                          <svg
                                            className="hub-perk-chev"
                                            style={{ transform: 'rotate(-90deg)' }}
                                            viewBox="0 0 20 20"
                                            aria-hidden="true"
                                          >
                                            <path d="M5 7.5l5 5 5-5" />
                                          </svg>
                                        </button>
                                      </li>
                                    )}
                                  </>
                                );
                              })()}
                              {showDefaultGlobalBullets ? (
                                <>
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
                                      <TelegramBadgeIcon />
                                      <b>24/7 CEnT-S seat tracker</b>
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
                                </>
                              ) : explicitFeatures.length > 0 ? (
                                explicitFeatures.map((feat: string, fIdx: number) => (
                                  <li key={fIdx}>
                                    <CheckIcon />
                                    <span>
                                      {/telegram|seat\s*tracker/i.test(feat) && <TelegramBadgeIcon />}
                                      {feat}
                                    </span>
                                  </li>
                                ))
                              ) : (
                                <>
                                  <li>
                                    <CheckIcon />
                                    <span>
                                      <b>Everything</b> in Global
                                    </span>
                                  </li>
                                  {(plan.autoIncludeAllCourses || (plan.includedCourseIds?.length ?? 0) > 0) && (
                                    <li>
                                      <CheckIcon />
                                      <span>
                                        {plan.autoIncludeAllCourses
                                          ? 'All video courses + upcoming'
                                          : `${plan.includedCourseIds.length} included video course(s)`}
                                      </span>
                                    </li>
                                  )}
                                  {(plan.includedProductIds?.length ?? 0) > 0 && (
                                    <li>
                                      <CheckIcon />
                                      <span>
                                        {plan.includedProductIds.length} Store book(s) &amp; mock pack(s)
                                      </span>
                                    </li>
                                  )}
                                  <li>
                                    <CheckIcon />
                                    <span>
                                      <TelegramBadgeIcon />
                                      <b>24/7 CEnT-S seat tracker</b>
                                    </span>
                                  </li>
                                  <li>
                                    <CheckIcon />
                                    <span>Priority support</span>
                                  </li>
                                </>
                              )}
                              {!isPlusCard && paidPlans.some((p) => p.id === 'global_plus' || p.autoIncludeAllCourses || (p.includedCourseIds?.length ?? 0) > 0) && (
                                <li className="x">
                                  <CrossIcon />
                                  <span>Video courses (+ upcoming batches)</span>
                                </li>
                              )}
                              {!isPlusCard && paidPlans.some((p) => p.id === 'global_plus' || (p.includedProductIds?.length ?? 0) > 0) && (
                                <li className="x">
                                  <CrossIcon />
                                  <span>Store books &amp; exam mock packs</span>
                                </li>
                              )}
                            </ul>
                          </div>
                        );
                      })}
                    </div>

                    <div className="hub-oneplan">
                      One plan covers <b>every</b> exam: IMAT, CEnT-S, TIL-I, Bocconi, IELTS, SAT and TOLC.
                    </div>
                  </div>

                  {/* Right: Available courses & included books grouped by exam */}
                  <div className="hub-pv-right" ref={rightRailRef}>
                    {(() => {
                      const plusPlans = paidPlans.filter(
                        (p) =>
                          p.id === 'global_plus' ||
                          p.autoIncludeAllCourses ||
                          (p.includedProductIds?.length ?? 0) > 0 ||
                          (p.includedCourseIds?.length ?? 0) > 0
                      );
                      const plusProductIds = new Set<string>(
                        plusPlans.flatMap((p) => (Array.isArray(p.includedProductIds) ? p.includedProductIds : []))
                      );
                      const productMap = new Map<string, any>(storeProducts.map((p) => [p.id, p]));
                      const includedBooksList = storeProducts.filter((p) => plusProductIds.has(p.id));
                      const activeFallbackBooks = storeProducts.filter((p) => p.is_active !== false);
                      const displayBooks = includedBooksList.length > 0 ? includedBooksList : activeFallbackBooks;
                      const booksGroupedByExam = Array.from(
                        displayBooks.reduce((acc, prod) => {
                          const ex = detectExamLabel(prod.title, prod.metadata?.exam);
                          if (!acc.has(ex)) acc.set(ex, []);
                          acc.get(ex)!.push(prod);
                          return acc;
                        }, new Map<string, any[]>())
                      );
                      const primaryPlusName = plusPlans[0]?.name || 'Global Plus';

                      return (
                        <>
                          <div className="hub-pv-right-head">
                            <h4>{rightTab === 'courses' ? 'Available courses' : 'Books by exam'}</h4>
                            <span className="hub-loc-badge" title="Prices shown for your location">
                              {currencyLabel}
                            </span>
                          </div>

                          <div className="hub-rtabs" role="tablist" aria-label="Included resources">
                            <button
                              ref={coursesTabRef}
                              type="button"
                              role="tab"
                              aria-selected={rightTab === 'courses'}
                              className={rightTab === 'courses' ? 'on' : ''}
                              onClick={() => {
                                setRightTab('courses');
                                setCoursesRevealKey((k) => k + 1);
                              }}
                            >
                              Courses ({courses.length})
                            </button>
                            <button
                              ref={booksTabRef}
                              type="button"
                              role="tab"
                              aria-selected={rightTab === 'books'}
                              className={rightTab === 'books' ? 'on' : ''}
                              onClick={() => {
                                setRightTab('books');
                                setBooksRevealKey((k) => k + 1);
                              }}
                            >
                              Books ({displayBooks.length})
                            </button>
                          </div>

                          <div className="hub-clist-wrap">
                            <div className="hub-clist">
                              {rightTab === 'courses' ? (
                                isCoursesLoading ? (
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
                                    const isInPlus = plusPlans.some(
                                      (p) =>
                                        p.autoIncludeAllCourses ||
                                        (Array.isArray(p.includedCourseIds) && p.includedCourseIds.includes(c.id))
                                    );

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
                                        key={`${c.id}_${coursesRevealKey}`}
                                        type="button"
                                        className="hub-ccard hub-books-reveal"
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
                                            {isInPlus && (
                                              <span className="hub-cbtn plus-tag">IN {primaryPlusName.toUpperCase()}</span>
                                            )}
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
                                )
                              ) : isProductsLoading ? (
                                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                                  <Loader2 className="w-5 h-5 animate-spin text-[#7664FF]" />
                                  <span>Loading books…</span>
                                </div>
                              ) : displayBooks.length === 0 ? (
                                <div className="py-12 text-center text-xs text-slate-400">
                                  No books linked yet.
                                </div>
                              ) : (
                                booksGroupedByExam.map(([examName, examBooks]) => (
                                  <Fragment key={`${examName}_${booksRevealKey}`}>
                                    <div className="hub-rgroup-hdr hub-books-reveal">
                                      <strong>{examName}</strong>
                                      <span>{examBooks.length}</span>
                                    </div>
                                    {examBooks.map((prod) => {
                                      const imgSrc = !failedImages[`book_${prod.id}`] ? prod.images?.[0] : '';
                                      const isIncludedInPlus = plusProductIds.has(prod.id);
                                      const storePrice = Number(prod.price || 0);
                                      const localStorePrice = getRegionalPrice(storePrice);
                                      const bundleChildren =
                                        prod.is_bundle && Array.isArray(prod.bundle_items)
                                          ? prod.bundle_items.map((cid: string) => productMap.get(cid)).filter(Boolean)
                                          : [];
                                      const bundleCount = bundleChildren.length || (Array.isArray(prod.bundle_items) ? prod.bundle_items.length : 0);
                                      const isBundleOpen = Boolean(expandedBundles[prod.id]);

                                      return (
                                        <div key={prod.id} className="hub-bwrap hub-books-reveal">
                                          <a
                                            href={`https://store.italostudy.com/${encodeURIComponent((prod.slug || prod.id || '').trim())}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="hub-ccard"
                                          >
                                            <div className="hub-cthumb-wrap">
                                              {imgSrc ? (
                                                <img
                                                  src={imgSrc}
                                                  alt={prod.title}
                                                  loading="lazy"
                                                  className="hub-cthumb-img"
                                                  onError={() =>
                                                    setFailedImages((prev) => ({
                                                      ...prev,
                                                      [`book_${prod.id}`]: true,
                                                    }))
                                                  }
                                                />
                                              ) : (
                                                <div
                                                  className="hub-cthumb"
                                                  style={{ background: getCourseGradient(prod.id) }}
                                                >
                                                  {(prod.title || 'B').charAt(0).toUpperCase()}
                                                </div>
                                              )}
                                            </div>
                                            <div className="hub-cinfo">
                                              <div className="hub-cname">{prod.title}</div>
                                              <div className="hub-cmeta">
                                                {examName} · {prod.is_bundle ? `Bundle${bundleCount > 0 ? ` (${bundleCount} items)` : ''}` : 'Digital Book / Pack'}
                                              </div>
                                              <div className="hub-cprice-row">
                                                {isIncludedInPlus ? (
                                                  <>
                                                    <span className="hub-cbtn plus-tag">
                                                      FREE IN {primaryPlusName.toUpperCase()}
                                                    </span>
                                                    {storePrice > 0 && (
                                                      <span className="hub-cwas">
                                                        {formatPrice(localStorePrice.amount, localStorePrice.currency)}
                                                      </span>
                                                    )}
                                                  </>
                                                ) : (
                                                  <span className="hub-cbtn price">
                                                    {storePrice > 0
                                                      ? formatPrice(localStorePrice.amount, localStorePrice.currency)
                                                      : 'Store'}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </a>

                                          {bundleChildren.length > 0 && (
                                            <>
                                              <button
                                                type="button"
                                                className="hub-bundle-toggle"
                                                aria-expanded={isBundleOpen}
                                                onClick={() =>
                                                  setExpandedBundles((prev) => ({
                                                    ...prev,
                                                    [prod.id]: !prev[prod.id],
                                                  }))
                                                }
                                              >
                                                <span>
                                                  {isBundleOpen ? 'Hide' : 'Show'} {bundleChildren.length} included book{bundleChildren.length === 1 ? '' : 's'}
                                                </span>
                                                <svg className={isBundleOpen ? 'open' : ''} viewBox="0 0 20 20" aria-hidden="true">
                                                  <path d="M5 7.5l5 5 5-5" />
                                                </svg>
                                              </button>

                                              {isBundleOpen && (
                                                <div className="hub-bundle-list">
                                                  {bundleChildren.map((child: any) => {
                                                    const cImg = !failedImages[`book_${child.id}`] ? child.images?.[0] : '';
                                                    return (
                                                      <a
                                                        key={child.id}
                                                        href={`https://store.italostudy.com/${encodeURIComponent((child.slug || child.id || '').trim())}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="hub-bundle-item"
                                                      >
                                                        {cImg ? (
                                                          <img
                                                            src={cImg}
                                                            alt={child.title}
                                                            loading="lazy"
                                                            onError={() =>
                                                              setFailedImages((prev) => ({
                                                                ...prev,
                                                                [`book_${child.id}`]: true,
                                                              }))
                                                            }
                                                          />
                                                        ) : (
                                                          <div
                                                            className="hub-bundle-item-fb"
                                                            style={{ background: getCourseGradient(child.id) }}
                                                          >
                                                            {(child.title || 'B').charAt(0).toUpperCase()}
                                                          </div>
                                                        )}
                                                        <span className="hub-bundle-item-title">{child.title}</span>
                                                        <span className="hub-bundle-item-go">↗</span>
                                                      </a>
                                                    );
                                                  })}
                                                </div>
                                              )}
                                            </>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </Fragment>
                                ))
                              )}
                            </div>
                          </div>

                          <div className="hub-right-foot">
                            {rightTab === 'courses' ? (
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
                            ) : (
                              <a
                                href="https://store.italostudy.com"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hub-right-cta"
                              >
                                <div>
                                  <span>Visit ItaloStudy Store</span>
                                  <small>
                                    {includedBooksList.length > 0
                                      ? `${includedBooksList.length} item(s) included free with ${primaryPlusName}`
                                      : 'Books, theory manuals & mock bundles'}
                                  </small>
                                </div>
                                <svg viewBox="0 0 24 24" aria-hidden="true">
                                  <path d="M9 6l6 6-6 6" />
                                </svg>
                              </a>
                            )}
                          </div>
                        </>
                      );
                    })()}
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

      {checkout}
    </>
  );
}
