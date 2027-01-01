import { Onboarding as DeskOnboarding } from '@/desk/onboarding';
import { Loading as DeskLoading } from '@/desk/kit';
import { useMoney } from '@/desk/shop';
import { isDesk } from '@/desk/on';
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Mail, Phone } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
import { useCurrency } from '@/hooks/useCurrency';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import CheckoutModal from '@/components/CheckoutModal';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  BillKey,
  COUNTRY_BY_ISO,
  CountryMeta,
  examKeyFromSlug,
  GOAL_META,
  GoalKey,
  guessIsoFromTimezone,
  LEVEL_META,
  LevelKey,
  ONBOARDING_CONFIG,
  ONBOARDING_COUNTRIES,
  ONBOARDING_EXAMS,
  resolveOnboardingExam,
  SeatKey,
  TIME_META,
  TimeKey,
  WHEN_META,
  WhenKey,
} from './onboardingData';
import { EXAMS } from '@/config/exams';
import './onboarding-flow.css';

type StepId =
  | 'exam'
  | 'goal'
  | 'when'
  | 'seat'
  | 'proof'
  | 'level'
  | 'time'
  | 'quiz'
  | 'profile'
  | 'building'
  | 'plan'
  | 'free';

interface DraftState {
  exam?: string;
  goal?: GoalKey;
  when?: WhenKey;
  seat?: SeatKey;
  level?: LevelKey;
  time?: TimeKey;
  committed?: boolean;
  quiz?: number[];
  quizDone?: boolean;
  first?: string;
  last?: string;
  username?: string;
  iso?: string;
  phone?: string;
  bill?: BillKey;
}

interface OnboardingExperienceProps {
  isMobileView?: boolean;
}

function trackEvent(event: string, props?: Record<string, unknown>) {
  try {
    const w = window as any;
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event, ...(props || {}) });
  } catch {
    // ignore analytics errors
  }
}

function TrustStars({ size = 15, count = 5 }: { size?: number; count?: number }) {
  return (
    <span className="onb-stars" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={i < count ? '#00b67a' : '#d4d4dc'}>
          <path d="M12 2.5l2.8 6.6 7.2.6-5.5 4.7 1.7 7L12 17.7l-6.2 3.7 1.7-7L2 9.7l7.2-.6z" />
        </svg>
      ))}
    </span>
  );
}

function slugifyName(s: string) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function nameValid(v: string) {
  const trimmed = v.trim();
  return /^[\p{L}][\p{L}' .-]{0,39}$/u.test(trimmed) && trimmed.length >= 2;
}

function userFormatValid(v: string) {
  return /^[a-z0-9_.]{3,20}$/.test(v);
}

function renderOnboardingExamIcon(slug: string) {
  const s = slug.toLowerCase();
  if (s.includes('imat')) {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 3v6a6 6 0 0 0 12 0V3" />
        <path d="M12 15v2a4 4 0 0 0 8 0v-1" />
        <circle cx="20" cy="14" r="2" />
      </svg>
    );
  }
  if (s.includes('til-i')) {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 20h20" />
        <path d="M4 20V10l8-6 8 6v10" />
        <path d="M9 20v-6h6v6" />
      </svg>
    );
  }
  if (s.includes('tolc')) {
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="4" y="2" width="16" height="20" rx="2" />
        <path d="M8 6h8M8 10h8M8 14h2M14 14h2M8 18h2M14 18h2" />
      </svg>
    );
  }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 10 12 5 2 10l10 5 10-5z" />
      <path d="M6 12v5c3 2 9 2 12 0v-5" />
    </svg>
  );
}

export default function OnboardingExperience({ isMobileView = false }: OnboardingExperienceProps) {
  const { user, profile, loading: authLoading, refreshProfile } = useAuth() as any;
  const { allExams, setActiveExam, refreshExams } = useExam();
  const { config, isLoading: isConfigLoading } = usePricing();
  const { currency, formatPrice, getRegionalPrice } = useCurrency();
  const navigate = useNavigate();
  const { toast } = useToast();
  const desk = !isMobileView && isDesk();
  const deskMoney = useMoney();
  const [offer, setOffer] = useState('global_plus');

  const draftStorageKey = user?.id ? `italostudy_onb3_${user.id}` : 'italostudy_onb3';

  const [draft, setDraft] = useState<DraftState>(() => {
    try {
      const raw = localStorage.getItem(draftStorageKey);
      return raw ? JSON.parse(raw) || {} : {};
    } catch {
      return {};
    }
  });

  const [cur, setCur] = useState<StepId>('exam');
  const [stack, setStack] = useState<StepId[]>([]);
  const [qi, setQi] = useState(0);
  const [isSyncing, setIsSyncing] = useState(true);
  const [examsReady, setExamsReady] = useState(false);
  const didRefreshExamsRef = useRef(false);

  // Profile form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneStripped, setPhoneStripped] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const userTouchedRef = useRef(false);
  const suffixRef = useRef(String(Math.floor(100 + Math.random() * 900)));

  // Username DB check
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');

  // Country picker state
  const [selectedCountry, setSelectedCountry] = useState<CountryMeta>(() => {
    const guessed = guessIsoFromTimezone(currency.code);
    return COUNTRY_BY_ISO[guessed] || COUNTRY_BY_ISO.IT;
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerActiveIdx, setPickerActiveIdx] = useState(-1);
  const [popDirectionUp, setPopDirectionUp] = useState(false);

  // Building animation state
  const [buildPct, setBuildPct] = useState(0);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isFinalizingFree, setIsFinalizingFree] = useState(false);

  // Checkout Modal
  const [showCheckout, setShowCheckout] = useState(false);

  // Refs
  const headingRef = useRef<HTMLHeadingElement>(null);
  const autoNextTimerRef = useRef<number | null>(null);
  const ccBtnRef = useRef<HTMLButtonElement>(null);
  const ccPopRef = useRef<HTMLDivElement>(null);
  const ccSearchRef = useRef<HTMLInputElement>(null);
  const ccListRef = useRef<HTMLUListElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const profileSavedInSessionRef = useRef(false);
  const initializedRef = useRef(false);

  const persistDraft = useCallback(
    (updater: DraftState | ((prev: DraftState) => DraftState)) => {
      setDraft((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        try {
          localStorage.setItem(draftStorageKey, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [draftStorageKey]
  );

  // Sync auth / profile state on mount (smart-jump if only profile details missing)
  useEffect(() => {
    if (authLoading || initializedRef.current) return;

    const alreadyOnboarded =
      profile?.selected_exam &&
      profile?.selected_plan &&
      profile?.phone_number &&
      profile?.study_hours;

    const inProgressFlag =
      typeof window !== 'undefined' && sessionStorage.getItem('italostudy_onboarding_in_progress') === '1';

    if (alreadyOnboarded && !profileSavedInSessionRef.current && !inProgressFlag) {
      navigate(isMobileView ? '/mobile/dashboard' : '/dashboard', { replace: true });
      return;
    }

    try {
      sessionStorage.setItem('italostudy_onboarding_in_progress', '1');
    } catch {
      // ignore storage errors
    }

    // Load user-scoped draft if available
    let initialDraft: DraftState = draft;
    if (user?.id) {
      try {
        const raw = localStorage.getItem(`italostudy_onb3_${user.id}`);
        if (raw) {
          initialDraft = JSON.parse(raw) || {};
          setDraft(initialDraft);
        }
      } catch {
        // ignore
      }
    }

    // Pre-fill from profile / auth metadata
    const metaName = user?.user_metadata?.full_name || user?.user_metadata?.display_name || '';
    const nameParts = metaName ? String(metaName).trim().split(/\s+/) : [];
    const initFirst = (initialDraft.first || profile?.first_name || nameParts[0] || '').replace(/[0-9]/g, '');
    const initLast = (
      initialDraft.last ||
      profile?.last_name ||
      (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '')
    ).replace(/[0-9]/g, '');

    setFirstName(initFirst);
    setLastName(initLast);

    if (initialDraft.username || profile?.username) {
      setUsername((initialDraft.username || profile?.username || '').toLowerCase());
      userTouchedRef.current = true;
    } else if (initFirst) {
      const s = slugifyName(initFirst) + (initLast ? `.${slugifyName(initLast).slice(0, 1)}` : '');
      const cleanS = s.replace(/^\./, '');
      setUsername(cleanS ? `${cleanS}${suffixRef.current}`.slice(0, 20) : '');
    }

    if (initialDraft.iso && COUNTRY_BY_ISO[initialDraft.iso]) {
      setSelectedCountry(COUNTRY_BY_ISO[initialDraft.iso]);
    }

    if (initialDraft.phone) {
      setPhone(initialDraft.phone);
    }

    // Smart jump if user already saved profile details and only needs to pick a plan on the Plan/Checkout step
    const mappedExam = examKeyFromSlug(profile?.selected_exam);
    if (
      (profile?.selected_exam && profile?.phone_number && profile?.study_hours && !profile?.selected_plan) ||
      (inProgressFlag && initialDraft.first && initialDraft.username && initialDraft.phone)
    ) {
      if ((mappedExam || profile?.selected_exam) && !initialDraft.exam) {
        persistDraft((prev) => ({ ...prev, exam: profile?.selected_exam || mappedExam }));
      }
      setCur('plan');
    } else if (profile?.selected_exam && profile?.study_hours && (!profile?.phone_number || !profile?.username)) {
      if ((mappedExam || profile?.selected_exam) && !initialDraft.exam) {
        persistDraft((prev) => ({ ...prev, exam: profile?.selected_exam || mappedExam }));
      }
      setCur('profile');
    } else if ((mappedExam || profile?.selected_exam) && !initialDraft.exam) {
      persistDraft((prev) => ({ ...prev, exam: profile?.selected_exam || mappedExam }));
    }

    initializedRef.current = true;
    setTimeout(() => setIsSyncing(false), 200);
    // Always bypass 1h localStorage cache on onboarding mount so exam is_live/is_soon status reflects live DB
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, profile, user, isMobileView, navigate, draft, persistDraft]);

  useEffect(() => {
    if (didRefreshExamsRef.current) return;
    didRefreshExamsRef.current = true;
    refreshExams().finally(() => {
      setExamsReady(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const launchedExams = useMemo(() => {
    const dbList = Object.values(allExams || {});
    if (dbList.length === 0) {
      return [resolveOnboardingExam(EXAMS['cent-s-prep'])];
    }
    const active = dbList.filter((e) => e.isLive !== false && !e.isSoon);
    const sorted = [...active].sort((a, b) => {
      const score = (id: string) =>
        id.includes('cent-s') ? 0 : id.includes('imat') ? 1 : id.includes('til-i') ? 2 : 3;
      return score(a.id.toLowerCase()) - score(b.id.toLowerCase()) || a.name.localeCompare(b.name);
    });
    return sorted.map((ex) => resolveOnboardingExam(ex));
  }, [allExams]);

  const selectedLaunchedExam = useMemo(() => {
    if (!draft.exam) return undefined;
    return launchedExams.find(
      (ex) => ex.slug === draft.exam || ex.key === draft.exam || examKeyFromSlug(ex.slug) === draft.exam
    );
  }, [launchedExams, draft.exam]);

  useEffect(() => {
    if (!examsReady || Object.keys(allExams || {}).length === 0) return;
    if (draft.exam && !selectedLaunchedExam) {
      persistDraft((prev) => {
        const next = { ...prev };
        delete next.exam;
        delete next.seat;
        next.quiz = [];
        next.quizDone = false;
        return next;
      });
    }
  }, [examsReady, allExams, draft.exam, selectedLaunchedExam, persistDraft]);

  // IP country detection if user has not manually picked a country yet
  useEffect(() => {
    if (draft.iso && COUNTRY_BY_ISO[draft.iso]) return;
    let active = true;
    fetch('https://api.country.is/')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const iso = String(data?.country || '').toUpperCase();
        if (iso && COUNTRY_BY_ISO[iso]) {
          setSelectedCountry(COUNTRY_BY_ISO[iso]);
        }
      })
      .catch(() => {
        // fallback already set via timezone
      });
    return () => {
      active = false;
    };
  }, [draft.iso]);

  // Debounced real Supabase username uniqueness check
  useEffect(() => {
    const clean = username.trim().toLowerCase();
    if (!clean || !userFormatValid(clean)) {
      setUsernameStatus('idle');
      return;
    }
    if (profile?.username && clean === profile.username.toLowerCase()) {
      setUsernameStatus('available');
      return;
    }

    setUsernameStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        let query = (supabase.from('profiles') as any).select('id').eq('username', clean);
        if (user?.id) {
          query = query.neq('id', user.id);
        }
        const { data, error } = await query.maybeSingle();
        if (error) {
          setUsernameStatus('available');
          return;
        }
        setUsernameStatus(data ? 'taken' : 'available');
      } catch {
        setUsernameStatus('available');
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [username, profile?.username, user?.id]);

  const currentExam = selectedLaunchedExam || launchedExams[0] || ONBOARDING_EXAMS.cents;
  const isCentsActive = (selectedLaunchedExam?.slug || '').toLowerCase().includes('cent-s');

  const flowSteps = useMemo<StepId[]>(() => {
    const f: StepId[] = ['exam', 'goal', 'when'];
    if (isCentsActive) f.push('seat');
    if (desk) return [...f, 'level', 'time', 'quiz', 'profile', 'building', 'plan'];
    return [...f, 'proof', 'level', 'time', 'quiz', 'profile', 'building', 'plan', 'free'];
  }, [isCentsActive, desk]);

  const showStep = useCallback(
    (step: StepId, isBack = false) => {
      if (autoNextTimerRef.current) {
        window.clearTimeout(autoNextTimerRef.current);
        autoNextTimerRef.current = null;
      }
      if (!isBack && cur && cur !== step && cur !== 'building') {
        setStack((prev) => [...prev, cur]);
      }
      setCur(step);
      setPickerOpen(false);
      window.scrollTo(0, 0);
      trackEvent('onboarding_step_view', { step });
      if (step === 'quiz') {
        setQi(Math.min((draft.quiz || []).length, 2));
      }
    },
    [cur, draft.quiz]
  );

  const goNext = useCallback(() => {
    const idx = flowSteps.indexOf(cur);
    if (idx >= 0 && idx + 1 < flowSteps.length) {
      showStep(flowSteps[idx + 1]);
    }
  }, [flowSteps, cur, showStep]);

  // Tapping the answer that is already chosen changes nothing, so it has to move on by itself.
  const againNext = (chosen: boolean) => {
    if (!chosen) return;
    if (autoNextTimerRef.current) window.clearTimeout(autoNextTimerRef.current);
    autoNextTimerRef.current = window.setTimeout(goNext, 280);
  };

  const goBack = useCallback(() => {
    setStack((prev) => {
      if (!prev.length) return prev;
      const nextStack = [...prev];
      const target = nextStack.pop()!;
      showStep(target, true);
      return nextStack;
    });
  }, [showStep]);

  // Focus heading on step change for accessibility
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [cur]);

  // Cleanup auto-next timer on unmount
  useEffect(() => {
    return () => {
      if (autoNextTimerRef.current) window.clearTimeout(autoNextTimerRef.current);
    };
  }, []);

  // Phone helpers matching onboarding (7).html
  const maxPhoneLen = useMemo(() => Math.max(...selectedCountry.lens), [selectedCountry]);

  const cleanPhone = useCallback(
    (v: string, c: CountryMeta = selectedCountry) => {
      let d = (v || '').replace(/\D/g, '');
      const max = Math.max(...c.lens);
      let stripped = false;
      if (c.np && d.indexOf(c.np) === 0 && (c.np === '0' || d.length > max)) {
        d = d.slice(c.np.length);
        stripped = true;
      }
      if (d.length > max) d = d.slice(0, max);
      return { digits: d, stripped };
    },
    [selectedCountry]
  );

  const phoneValid = selectedCountry.lens.includes(phone.length);
  const firstValid = nameValid(firstName);
  const lastValid = nameValid(lastName);
  const userValid =
    userFormatValid(username) && usernameStatus !== 'taken' && usernameStatus !== 'checking';
  const profileValid = firstValid && lastValid && userValid && phoneValid;

  const lensText =
    selectedCountry.lens.length === 1
      ? `${selectedCountry.lens[0]}-digit`
      : `${selectedCountry.lens[0]} to ${selectedCountry.lens[selectedCountry.lens.length - 1]}-digit`;

  // Auto-generate username while user hasn't manually edited it
  const maybeAutoUser = (f: string, l: string) => {
    if (userTouchedRef.current) return;
    const s = slugifyName(f) + (l ? `.${slugifyName(l).slice(0, 1)}` : '');
    const cleanS = s.replace(/^\./, '');
    setUsername(cleanS ? `${cleanS}${suffixRef.current}`.slice(0, 20) : '');
  };

  // Country picker filtering & keyboard navigation
  const filteredCountries = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase().replace(/^\+/, '');
    if (!q) {
      const guessed = guessIsoFromTimezone(currency.code);
      const suggIsos = [guessed, 'IN', 'PK', 'BD', 'IT'].filter(
        (v, i, a) => COUNTRY_BY_ISO[v] && a.indexOf(v) === i
      );
      return {
        suggested: suggIsos.map((iso) => COUNTRY_BY_ISO[iso]),
        all: ONBOARDING_COUNTRIES,
        hits: null as CountryMeta[] | null,
      };
    }
    const hits = ONBOARDING_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.dial.indexOf(q) === 0 ||
        c.iso.toLowerCase() === q
    ).sort((a, b) => {
      const as = a.name.toLowerCase().indexOf(q) === 0 ? 0 : 1;
      const bs = b.name.toLowerCase().indexOf(q) === 0 ? 0 : 1;
      return as - bs || a.name.localeCompare(b.name);
    });
    return { suggested: [], all: [], hits };
  }, [pickerSearch, currency.code]);

  const flatCountries = useMemo(() => {
    if (filteredCountries.hits) return filteredCountries.hits;
    return [...filteredCountries.suggested, ...filteredCountries.all];
  }, [filteredCountries]);

  useEffect(() => {
    setPickerActiveIdx(pickerSearch.trim() ? 0 : -1);
  }, [pickerSearch]);

  useEffect(() => {
    if (!pickerOpen) return;
    if (window.innerWidth > 560 && ccBtnRef.current) {
      const r = ccBtnRef.current.getBoundingClientRect();
      setPopDirectionUp(window.innerHeight - r.bottom < 420 && r.top > 420);
    } else {
      setPopDirectionUp(false);
    }
    window.setTimeout(() => {
      ccSearchRef.current?.focus();
      const sel = ccListRef.current?.querySelector('[aria-selected="true"]') as HTMLElement | null;
      if (sel && ccListRef.current) {
        ccListRef.current.scrollTop = sel.offsetTop - ccListRef.current.clientHeight / 2;
      }
    }, 20);
  }, [pickerOpen]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        window.innerWidth > 560 &&
        ccPopRef.current &&
        !ccPopRef.current.contains(e.target as Node) &&
        ccBtnRef.current &&
        !ccBtnRef.current.contains(e.target as Node)
      ) {
        setPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [pickerOpen]);

  const handleSelectCountry = (c: CountryMeta) => {
    setSelectedCountry(c);
    persistDraft((prev) => ({ ...prev, iso: c.iso }));
    const cleaned = cleanPhone(phone, c);
    setPhone(cleaned.digits);
    setPhoneStripped(cleaned.stripped);
    if (cleaned.digits) {
      setTouched((prev) => ({ ...prev, phone: true }));
    }
    setPickerOpen(false);
    trackEvent('country_select', { iso: c.iso });
    window.setTimeout(() => phoneInputRef.current?.focus(), 20);
  };

  // Building animation effect
  useEffect(() => {
    if (cur !== 'building') return;
    setBuildPct(0);
    let rafId = 0;
    let t0: number | null = null;
    const dur = 2600;
    let doneTimeout: number | null = null;

    const frame = (ts: number) => {
      if (!t0) t0 = ts;
      const p = Math.min(1, (ts - t0) / dur);
      const e = 1 - Math.pow(1 - p, 2);
      setBuildPct(Math.round(e * 100));
      if (p < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        doneTimeout = window.setTimeout(() => {
          showStep('plan');
        }, 350);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      if (doneTimeout) window.clearTimeout(doneTimeout);
    };
  }, [cur, showStep]);

  // Quiz calculations
  const quizAnswers = draft.quiz || [];
  const quizScore = useMemo(
    () => quizAnswers.filter((r, i) => currentExam.quiz[i] && r === currentExam.quiz[i].a).length,
    [quizAnswers, currentExam.quiz]
  );

  // Plan computation (exact math from onboarding (7).html)
  const planSummary = useMemo(() => {
    const w = WHEN_META[draft.when || 'tbd'];
    const mins = parseInt(draft.time || '60', 10);
    const weeks = w.weeks;
    const qpw = Math.round(((mins * 0.6 * 7) / 1.5) / 10) * 10;
    const perWeek = draft.level === 'ready' ? 2 : 1;
    const mocks =
      Math.min(40, Math.max(2, Math.round(weeks * (draft.level === 'start' ? 0.5 : 0.7))) * perWeek);
    const ready = new Date();
    ready.setDate(ready.getDate() + weeks * 7);
    const wrong: string[] = [];
    if (draft.quizDone) {
      quizAnswers.forEach((r, i) => {
        if (currentExam.quiz[i] && r !== currentExam.quiz[i].a) {
          wrong.push(currentExam.quiz[i].subject);
        }
      });
    }
    return {
      ex: currentExam,
      weeks,
      mins,
      qpw,
      mocks,
      ready,
      wrong,
      recommend: (weeks <= 4 ? 'monthly' : 'quarterly') as BillKey,
    };
  }, [currentExam, draft.when, draft.time, draft.level, draft.quizDone, quizAnswers]);

  const focusOfPlan = planSummary.wrong.length
    ? planSummary.wrong.join(', ').replace(/, ([^,]*)$/, ' and $1')
    : planSummary.ex.subjects.slice(0, 2).join(' and ');

  const phases = useMemo(() => {
    const w = planSummary.weeks;
    const a = Math.max(1, Math.round(w * (draft.level === 'ready' ? 0.15 : 0.3)));
    const c = Math.max(1, Math.round(w * 0.25));
    const b = Math.max(1, w - a - c);
    const rng = (s: number, e: number) => (s >= e ? `Week ${s}` : `Weeks ${s} to ${e}`);
    return [
      {
        when: rng(1, a),
        t: draft.level === 'ready' ? 'Diagnostic mock' : 'Foundations',
        s:
          (draft.level === 'ready'
            ? `A full ${planSummary.ex.name} mock to find weak spots, then `
            : 'Core theory, starting with ') +
          focusOfPlan +
          '.',
      },
      {
        when: rng(a + 1, a + b),
        t: 'Daily drills and weekly mocks',
        s: `Topic practice across all ${planSummary.ex.subjects.length} ${planSummary.ex.name} subjects, with explanations and a timed mock every week.`,
      },
      {
        when: rng(a + b + 1, w),
        t: 'Exam mode',
        s: `Full ${planSummary.ex.name} mocks under real timing and focused revision.`,
      },
    ];
  }, [planSummary, draft.level, focusOfPlan]);

  // Resolve real Global plan & regional pricing from PricingContext + fallback to onboarding (7).html table
  const pricingDetails = useMemo(() => {
    const globalPlan = config?.plans?.find((p) => p.id === 'global');
    const cycles = globalPlan?.cycles || [];

    const findCycle = (kind: BillKey) => {
      const byName = cycles.find((c) => {
        const n = (c.name || '').toLowerCase();
        return kind === 'quarterly' ? n.includes('quarter') : n.includes('month') && !n.includes('quarter');
      });
      if (byName) return byName;
      const byDur = cycles.find((c) =>
        kind === 'quarterly'
          ? c.durationValue === 3 && c.durationUnit === 'months'
          : c.durationValue === 1 && c.durationUnit === 'months'
      );
      if (byDur) return byDur;
      return kind === 'monthly' ? cycles[0] : cycles[1];
    };

    const mCycle = findCycle('monthly');
    const qCycle = findCycle('quarterly');

    const fb = ONBOARDING_CONFIG.fallbackPrices[currency.code] || ONBOARDING_CONFIG.fallbackPrices.EUR;

    const mReg = mCycle
      ? getRegionalPrice(mCycle.price, mCycle.regionalPrices || globalPlan?.regionalPrices)
      : { amount: fb.m, currency: currency.code in ONBOARDING_CONFIG.fallbackPrices ? currency.code : 'EUR', isFixed: true };

    const qReg = qCycle
      ? getRegionalPrice(qCycle.price, qCycle.regionalPrices || globalPlan?.regionalPrices)
      : { amount: fb.q, currency: currency.code in ONBOARDING_CONFIG.fallbackPrices ? currency.code : 'EUR', isFixed: true };

    const fullQuarterFromMonthly = mReg.amount * 3;
    const saveQ =
      fullQuarterFromMonthly > 0
        ? Math.max(0, Math.round((1 - qReg.amount / fullQuarterFromMonthly) * 100))
        : 0;

    return {
      globalPlan,
      mCycle,
      qCycle,
      mReg,
      qReg,
      fullQuarterFromMonthly,
      saveQ,
    };
  }, [config?.plans, currency.code, getRegionalPrice]);

  const selectedBill: BillKey = draft.bill || planSummary.recommend;

  // Save real profile + study plan to Supabase when user submits Profile step
  const handleProfileSubmit = async () => {
    setTouched({ first: true, last: true, user: true, phone: true });
    if (!profileValid || !user) return;

    setIsSavingProfile(true);
    try {
      const cleanUser = username.trim().toLowerCase();

      // Double-check username uniqueness on submit
      if (!profile?.username || cleanUser !== profile.username.toLowerCase()) {
        const { data: existing } = await (supabase.from('profiles') as any)
          .select('id')
          .eq('username', cleanUser)
          .neq('id', user.id)
          .maybeSingle();
        if (existing) {
          setUsernameStatus('taken');
          toast({
            title: 'Username taken',
            description: 'Please pick a different username.',
            variant: 'destructive',
          });
          setIsSavingProfile(false);
          return;
        }
      }

      const targetExamSlug =
        selectedLaunchedExam?.slug || profile?.selected_exam || launchedExams[0]?.slug || 'cent-s-prep';
      const studyHoursBucket = TIME_META[draft.time || '60'].studyHoursBucket;
      const e164Phone = `+${selectedCountry.dial}${phone}`;
      const trimmedFirst = firstName.trim();
      const trimmedLast = lastName.trim();
      const targetScore = targetExamSlug.includes('imat') ? 50 : 35;

      try {
        sessionStorage.setItem('italostudy_onboarding_in_progress', '1');
      } catch {
        // ignore storage errors
      }

      const { error } = await supabase
        .from('profiles')
        .update({
          selected_exam: targetExamSlug,
          target_score: targetScore,
          study_hours: studyHoursBucket,
          first_name: trimmedFirst,
          last_name: trimmedLast,
          username: cleanUser,
          display_name: `${trimmedFirst} ${trimmedLast}`.trim(),
          phone_number: e164Phone,
        })
        .eq('id', user.id);

      if (error) throw error;

      // Save StudyPlanner config locally + best-effort DB sync
      const readyDate = new Date();
      readyDate.setDate(readyDate.getDate() + planSummary.weeks * 7);
      const subjectLevels: Record<string, 'weak' | 'medium' | 'strong'> = {};
      currentExam.subjects.forEach((subj) => {
        subjectLevels[subj.toLowerCase()] = planSummary.wrong.includes(subj) ? 'weak' : 'medium';
      });
      const studyPlanPayload = {
        exam: currentExam.studyPlanSlug,
        examDate: readyDate.toISOString().split('T')[0],
        hoursPerDay: Number((planSummary.mins / 60).toFixed(1)),
        targetScore,
        subjectLevels,
        createdAt: new Date().toISOString(),
      };
      try {
        localStorage.setItem(`activeExamId`, targetExamSlug);
        if (currentExam.studyPlanSlug) {
          localStorage.setItem(`study_plan_${targetExamSlug}_${user.id}`, JSON.stringify(studyPlanPayload));
          await (supabase as any).from('profiles').update({ study_plan_config: studyPlanPayload }).eq('id', user.id);
        }
      } catch {
        // study_plan_config column is optional; ignore if absent
      }

      profileSavedInSessionRef.current = true;
      persistDraft((prev) => ({
        ...prev,
        first: trimmedFirst,
        last: trimmedLast,
        username: cleanUser,
        phone,
        iso: selectedCountry.iso,
      }));

      trackEvent('profile_complete', { iso: selectedCountry.iso });
      showStep('building');
    } catch (err: any) {
      toast({
        title: 'Could not save profile',
        description: err?.message || 'Please check your details and try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Start Free Explorer -> finalize Explorer plan via secure RPC, sync AuthContext + ExamContext and enter app
  const handleStartFreeExplorer = async () => {
    setIsFinalizingFree(true);
    try {
      const targetExamSlug =
        selectedLaunchedExam?.slug || profile?.selected_exam || launchedExams[0]?.slug || 'cent-s-prep';
      if (!profile?.selected_plan || profile.selected_plan === 'initiate' || profile.selected_plan === 'free') {
        const { error: planErr } = await (supabase as any).rpc('switch_to_explorer_plan');
        if (planErr) {
          console.warn('switch_to_explorer_plan failed:', planErr.message || planErr);
        }
      }
      try {
        sessionStorage.removeItem('italostudy_onboarding_in_progress');
        localStorage.removeItem(draftStorageKey);
      } catch {
        // ignore
      }
      await setActiveExam(targetExamSlug);
      await refreshProfile();

      const storeRedirect = sessionStorage.getItem('post_login_redirect');
      const pendingDownload = sessionStorage.getItem('pending_resource_download');
      if (storeRedirect) {
        sessionStorage.removeItem('post_login_redirect');
        navigate(storeRedirect);
        return;
      }
      if (pendingDownload) {
        navigate(`/resources/${pendingDownload}`);
        return;
      }

      navigate(isMobileView ? '/mobile/practice' : '/practice');
    } catch {
      navigate(isMobileView ? '/mobile/dashboard' : '/dashboard');
    } finally {
      setIsFinalizingFree(false);
    }
  };

  // Open real CheckoutModal for Global
  const handleStartGlobalCheckout = (source: 'card' | 'mobile_bar') => {
    trackEvent('checkout_click', {
      plan: selectedBill,
      currency: pricingDetails.qReg.currency,
      exam: draft.exam,
      source,
    });
    setShowCheckout(true);
  };

  // Progress bar percent
  const progressPct = useMemo(() => {
    const end = flowSteps.indexOf('building');
    const i = flowSteps.indexOf(cur);
    if (i < 0 || end <= 0) return 0;
    return Math.min(100, Math.round((Math.max(0, i) / end) * 100));
  }, [flowSteps, cur]);

  // Sidebar steps active/done state
  const sidebarOrder = ['exam', 'goal', 'routine', 'warmup', 'profile', 'plan'] as const;
  const groupMap: Record<StepId, (typeof sidebarOrder)[number]> = {
    exam: 'exam',
    goal: 'goal',
    when: 'goal',
    seat: 'goal',
    proof: 'goal',
    level: 'routine',
    time: 'routine',
    quiz: 'warmup',
    profile: 'profile',
    building: 'plan',
    plan: 'plan',
    free: 'plan',
  };
  const currentGroupIdx = sidebarOrder.indexOf(groupMap[cur]);

  const sidebarValues: Record<string, string> = {
    exam: selectedLaunchedExam ? selectedLaunchedExam.name : '',
    goal: draft.when ? WHEN_META[draft.when].label : draft.goal ? GOAL_META[draft.goal].label : '',
    routine: draft.committed && draft.time ? `${TIME_META[draft.time].label} a day` : '',
    warmup: draft.quizDone ? `${quizScore}/3 correct` : '',
    profile: draft.first || firstName.trim() || '',
  };

  const isCentsQuote = !selectedLaunchedExam || isCentsActive;
  const quoteText = isCentsQuote ? '“Similar and accurate to actual CEnT‑S exams.”' : '“Love this website.”';
  const quoteDate = isCentsQuote ? 'Trustpilot review, June 2026' : 'Trustpilot review, April 2026';

  const isWide = cur === 'plan' || cur === 'free' || cur === 'building';

  // Mobile action bar config
  const mobileBarConfig = useMemo(() => {
    if (cur === 'proof') {
      return { visible: true, label: 'Continue', disabled: false, showPrice: false, onClick: goNext };
    }
    if (cur === 'time') {
      return {
        visible: true,
        label: draft.time ? `I commit to ${TIME_META[draft.time].label} a day` : 'Choose a daily goal',
        disabled: !draft.time,
        showPrice: false,
        onClick: () => {
          if (!draft.time) return;
          persistDraft((prev) => ({ ...prev, committed: true }));
          trackEvent('daily_goal_commit', { minutes: draft.time });
          goNext();
        },
      };
    }
    if (cur === 'quiz') {
      const answered = quizAnswers[qi] !== undefined;
      return {
        visible: true,
        label: qi === 2 ? 'See my results' : 'Next question',
        disabled: !answered,
        showPrice: false,
        onClick: () => {
          if (qi < 2) {
            setQi((n) => n + 1);
          } else {
            persistDraft((prev) => ({ ...prev, quizDone: true }));
            goNext();
          }
        },
      };
    }
    if (cur === 'profile') {
      return {
        visible: true,
        label: isSavingProfile ? 'Saving...' : 'Show my plan',
        disabled: !profileValid || isSavingProfile,
        showPrice: false,
        onClick: handleProfileSubmit,
      };
    }
    if (cur === 'plan') {
      return {
        visible: true,
        label: 'Start Global',
        disabled: false,
        showPrice: true,
        onClick: () => handleStartGlobalCheckout('mobile_bar'),
      };
    }
    return { visible: false, label: '', disabled: false, showPrice: false, onClick: () => {} };
  }, [
    cur,
    goNext,
    draft.time,
    persistDraft,
    quizAnswers,
    qi,
    profileValid,
    isSavingProfile,
    handleProfileSubmit,
  ]);

  if ((isSyncing || authLoading || isConfigLoading || !examsReady) && desk) return <div className="dk"><DeskLoading /></div>;
  if (isSyncing || authLoading || isConfigLoading || !examsReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white text-[#16161a]">
        <Loader2 className="w-8 h-8 animate-spin text-[#6b2fe0]" />
        <p className="mt-3 text-sm font-semibold text-[#5f5f6b]">Loading your setup…</p>
      </div>
    );
  }

  // Chart calculations for Plan view
  const chartTotal = planSummary.qpw * planSummary.weeks;
  const chartFree = ONBOARDING_CONFIG.free.perDay * 7 * planSummary.weeks;
  const chartFreePct = chartTotal > 0 ? Math.round((chartFree / chartTotal) * 100) : 0;
  const chartW = 560;
  const chartH = 220;
  const chartL = 8;
  const chartR = 92;
  const chartT = 18;
  const chartB = 34;
  const chartPW = chartW - chartL - chartR;
  const chartPH = chartH - chartT - chartB;
  const cx = (wk: number) => chartL + (chartPW * wk) / planSummary.weeks;
  const cy = (v: number) => chartT + chartPH * (1 - v / Math.max(1, chartTotal));

  const readyMonth = planSummary.ready.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const selectedReg = selectedBill === 'quarterly' ? pricingDetails.qReg : pricingDetails.mReg;
  const activeCheckoutCycle = selectedBill === 'quarterly' ? pricingDetails.qCycle : pricingDetails.mCycle;
  const activeGlobalFallbackEur = selectedBill === 'quarterly' ? 39 : 19;

  if (desk) {
    const plus = config?.plans?.find((p) => p.id === 'global_plus' && p.isVisible !== false);
    const plusCycle = plus?.cycles?.find((c) => c.isOneTime) || plus?.cycles?.[0];
    const isPlus = offer === 'global_plus' && !!plusCycle;
    const first = Math.max(1, Math.round(planSummary.weeks * (draft.level === 'ready' ? 0.15 : 0.3)));
    const last = Math.max(1, Math.round(planSummary.weeks * 0.25));
    const middle = Math.max(1, planSummary.weeks - first - last);
    const focus = focusOfPlan.toLowerCase();
    const typing = document.activeElement === phoneInputRef.current;
    const answer = (key: 'goal' | 'when' | 'seat' | 'level' | 'time', id: string) => {
      persistDraft((prev) => ({ ...prev, [key]: id, ...(key === 'time' ? { committed: false } : {}) }));
      trackEvent('onboarding_answer', { question: key, answer: id });
    };
    return (
      <DeskOnboarding
        step={cur} at={flowSteps.indexOf(cur) + 1} of={flowSteps.indexOf('building')} onBack={stack.length ? goBack : undefined} free={ONBOARDING_CONFIG.free.perDay}
        next={() => {
          if (cur === 'time') {
            persistDraft((prev) => ({ ...prev, committed: true }));
            trackEvent('daily_goal_commit', { minutes: draft.time });
          }
          goNext();
        }}
        exams={launchedExams.map((e) => ({ slug: e.slug, name: e.name, subtitle: e.subtitle, questions: allExams[e.slug]?.totalQuestions, minutes: allExams[e.slug]?.durationMinutes }))} exam={selectedLaunchedExam?.slug}
        onExam={(slug) => {
          const changed = Boolean(selectedLaunchedExam) && selectedLaunchedExam!.slug !== slug;
          persistDraft((prev) => {
            const next: DraftState = { ...prev, exam: slug };
            if (!slug.toLowerCase().includes('cent-s')) delete next.seat;
            if (changed) { next.quiz = []; next.quizDone = false; }
            return next;
          });
          trackEvent('onboarding_answer', { question: 'exam', answer: slug });
        }}
        goal={draft.goal} when={draft.when} seat={draft.seat} level={draft.level} time={draft.time} pick={answer}
        quiz={currentExam.quiz} qi={qi} answers={quizAnswers}
        onAnswer={(k) => {
          const nextQuiz = [...quizAnswers];
          nextQuiz[qi] = k;
          persistDraft((prev) => ({ ...prev, quiz: nextQuiz }));
          trackEvent('warmup_answer', { exam: currentExam.key, q: qi + 1, correct: k === currentExam.quiz[qi].a });
        }}
        onQuiz={() => { if (qi < currentExam.quiz.length - 1) setQi((n) => n + 1); else { persistDraft((prev) => ({ ...prev, quizDone: true })); goNext(); } }}
        onSkip={() => { persistDraft((prev) => ({ ...prev, quizDone: false, quiz: [] })); trackEvent('warmup_skip'); goNext(); }}
        first={firstName} last={lastName} user={username}
        setFirst={(x) => { const v = x.replace(/[0-9]/g, ''); setFirstName(v); maybeAutoUser(v, lastName); }} setLast={(x) => { const v = x.replace(/[0-9]/g, ''); setLastName(v); maybeAutoUser(firstName, v); }}
        setUser={(v) => { userTouchedRef.current = true; setUsername(v.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20)); }} left={(k) => setTouched((prev) => ({ ...prev, [k]: true }))}
        bad={{ first: !!touched.first && !firstValid, last: !!touched.last && !lastValid, user: !!touched.user && !userFormatValid(username), phone: !!touched.phone && !!phone.length && !phoneValid && !typing && !phoneStripped }}
        taken={usernameStatus === 'taken'} checking={usernameStatus === 'checking'} userOk={userFormatValid(username) && usernameStatus === 'available'} ready={profileValid} saving={isSavingProfile} onSave={handleProfileSubmit}
        land={selectedCountry} lands={flatCountries} hit={pickerActiveIdx} open={pickerOpen} setOpen={setPickerOpen} search={pickerSearch} setSearch={setPickerSearch} box={ccPopRef} opener={ccBtnRef} onLand={handleSelectCountry}
        onKey={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setPickerActiveIdx((i) => Math.min(i + 1, flatCountries.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setPickerActiveIdx((i) => Math.max(-1, i - 1)); }
          else if (e.key === 'Enter') { e.preventDefault(); if (flatCountries[pickerActiveIdx]) handleSelectCountry(flatCountries[pickerActiveIdx]); }
          else if (e.key === 'Escape') { e.preventDefault(); setPickerOpen(false); ccBtnRef.current?.focus(); }
        }}
        phone={phone} setPhone={(v) => { const c = cleanPhone(v); setPhone(c.digits); setPhoneStripped(c.stripped); }} phoneRef={phoneInputRef} phoneOk={phoneValid}
        phoneNote={phoneStripped && !phoneValid ? `No need for the ${selectedCountry.np} in front. We removed it.` : `${lensText.replace('-digit', ' digits')} for ${selectedCountry.name}. We use it for account recovery and exam alerts.`}
        built={buildPct} examName={planSummary.ex.name} weeks={planSummary.weeks} daily={TIME_META[draft.time || '60'].label.replace('30 min', '30 minutes')} until={planSummary.ready.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
        phases={[
          { when: phases[0].when, t: draft.level === 'ready' ? `A first full mock, then ${focus}` : `Theory, starting with ${focus}` },
          { when: phases[1].when, t: 'Daily questions and a mock each week' }, { when: phases[2].when, t: 'Full mocks and corrections' },
        ]}
        focus={focus} share={[first, middle, last].map((n) => n / Math.max(first, middle, last))} seatNote={isCentsActive && (draft.seat === 'no' || draft.seat === 'unknown')}
        examDb={selectedLaunchedExam && allExams[selectedLaunchedExam.slug]?.dbId} plus={plus}
        offers={[
          ...(plus && plusCycle ? [{ id: 'global_plus', name: plus.name.replace(/ plan$/i, ''), price: deskMoney.text(plusCycle.price, plusCycle.regionalPrices || plus.regionalPrices), per: 'for a year' }] : []),
          { id: 'quarterly', name: 'Global', price: deskMoney.sum(pricingDetails.qReg.amount, pricingDetails.qReg.currency), per: 'for 3 months' },
          { id: 'monthly', name: 'Global, monthly', price: deskMoney.sum(pricingDetails.mReg.amount, pricingDetails.mReg.currency), per: 'a month' },
          { id: 'explorer', name: 'Explorer', price: deskMoney.text(0), per: '' },
        ]}
        offer={isPlus || offer !== 'global_plus' ? offer : 'quarterly'}
        setOffer={(id) => { setOffer(id); if (id === 'quarterly' || id === 'monthly') persistDraft((prev) => ({ ...prev, bill: id })); trackEvent('plan_toggle', { plan: id }); }}
        note={isPlus ? 'One payment for a year. It doesn’t renew.' : offer === 'monthly' ? 'Renews every month.' : 'Renews every 3 months.'}
        onBuy={() => (isPlus ? (trackEvent('checkout_click', { plan: 'global_plus', exam: draft.exam, source: 'card' }), setShowCheckout(true)) : handleStartGlobalCheckout('card'))}
        onFree={() => { trackEvent('continue_free', { exam: draft.exam }); handleStartFreeExplorer(); }} busy={isFinalizingFree}
      >
        <CheckoutModal
          isOpen={showCheckout} onClose={() => setShowCheckout(false)} currency="EUR"
          {...(isPlus ? {
            planId: plus!.id, planName: plus!.name, amount: plusCycle!.price, billingCycle: plusCycle!.name, durationValue: plusCycle!.durationValue, durationUnit: plusCycle!.durationUnit, regionalPrices: plusCycle!.regionalPrices || plus!.regionalPrices, isOneTime: true,
          } : {
            planId: pricingDetails.globalPlan?.id || 'global', planName: pricingDetails.globalPlan?.name || 'Global Plan', amount: activeCheckoutCycle?.price ?? activeGlobalFallbackEur, billingCycle: selectedBill,
            durationValue: activeCheckoutCycle?.durationValue ?? (selectedBill === 'quarterly' ? 3 : 1), durationUnit: activeCheckoutCycle?.durationUnit ?? 'months', regionalPrices: activeCheckoutCycle?.regionalPrices || pricingDetails.globalPlan?.regionalPrices,
          })}
        />
      </DeskOnboarding>
    );
  }

  return (
    <>
      <div className="onb-root">
      <div className={`onb-shell${isWide ? ' wide' : ''}`}>
        {/* Sidebar */}
        <aside className="onb-side" aria-label="Your progress">
          <div className="onb-logo">
            <span>italo</span>study
          </div>
          <p className="onb-side-title">Your personal plan</p>
          <ol className="onb-steps">
            {[
              { g: 'exam', label: 'Exam' },
              { g: 'goal', label: 'Goal and timeline' },
              { g: 'routine', label: 'Daily routine' },
              { g: 'warmup', label: 'Warm-up' },
              { g: 'profile', label: 'Save your plan' },
              { g: 'plan', label: 'Your plan' },
            ].map((item, idx) => {
              const isDone = idx < currentGroupIdx;
              const isNow = idx === currentGroupIdx;
              const val = sidebarValues[item.g] || '';
              return (
                <li key={item.g} className={isDone ? 'done' : isNow ? 'now' : ''}>
                  <span className="c">
                    {isDone ? (
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#0c0b10"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    ) : (
                      String(idx + 1)
                    )}
                  </span>
                  {item.label}
                  {item.g !== 'plan' && val && (
                    <span className="v" key={`${item.g}-${val}`}>
                      {val}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="onb-side-foot">
            <div className="onb-quote">
              <TrustStars size={15} />
              <p>{quoteText}</p>
              <span>{quoteDate}</span>
            </div>
            <div className="onb-trustrow">
              <span>
                <b>{ONBOARDING_CONFIG.rating}</b> on Trustpilot
              </span>
              <span>
                <b>{ONBOARDING_CONFIG.students}</b> students
              </span>
            </div>
          </div>
        </aside>

        {/* Main Panel */}
        <div className="onb-main">
          <header className="onb-topbar">
            <button
              className="onb-back"
              type="button"
              hidden={!stack.length || cur === 'building' || cur === 'exam'}
              onClick={goBack}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
              Back
            </button>
            <div className="onb-logo">
              <span>italo</span>study
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className="onb-help">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
                    <path d="M21 19a2 2 0 0 1-2 2h-1v-6h3zM3 19a2 2 0 0 0 2 2h1v-6H3z" />
                  </svg>
                  <span className="lbl">Need help?</span>
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-2 rounded-xl border-slate-200 shadow-xl bg-white text-[#16161a]" align="end">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText('info@italostudy.com');
                      toast({ title: 'Email copied', description: 'info@italostudy.com copied to clipboard.' });
                    }}
                    className="w-full flex items-center gap-3 p-3 hover:bg-slate-50 rounded-lg transition-colors text-slate-700 font-medium text-sm text-left"
                  >
                    <Mail className="w-4 h-4 text-[#6b2fe0]" />
                    Email Us
                  </button>
                  <a
                    href="https://chat.whatsapp.com/JZxQCS4A4ZO8k7bOEMYtTz"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 hover:bg-[#25D366]/10 rounded-lg transition-colors text-slate-700 font-medium text-sm"
                  >
                    <Phone className="w-4 h-4 text-[#25D366]" />
                    WhatsApp
                  </a>
                </div>
              </PopoverContent>
            </Popover>
          </header>

          <div
            className="onb-pbar"
            role="progressbar"
            aria-label="Onboarding progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
          >
            <i style={{ width: `${progressPct}%` }} />
          </div>

          <main className="onb-stage">
            {/* STEP: exam */}
            {cur === 'exam' && (
              <section className="onb-step" aria-labelledby="h-exam">
                <p className="onb-kicker">Welcome to ItaloStudy</p>
                <h1 id="h-exam" ref={headingRef} tabIndex={-1}>
                  Which exam are you preparing for?
                </h1>
                <p className="onb-lead">
                  Answer a few questions and we’ll build a study plan around your exam, your goal and your schedule.
                </p>
                <fieldset className="onb-opts">
                  <legend className="sr">Exam</legend>
                  {launchedExams.length === 0 ? (
                    <div className="onb-note">
                      <span>No exams are currently live. Please check back shortly.</span>
                    </div>
                  ) : (
                    launchedExams.map((item) => {
                      const isSelected =
                        selectedLaunchedExam?.slug === item.slug ||
                        draft.exam === item.slug ||
                        draft.exam === item.key;
                      const isCents = item.slug.toLowerCase().includes('cent-s');
                      return (
                        <label key={item.slug} className="onb-opt">
                          <input
                            type="radio"
                            name="exam"
                            value={item.slug}
                            checked={isSelected}
                            onClick={() => againNext(isSelected)}
                            onChange={() => {
                              const changed =
                                Boolean(draft.exam) && draft.exam !== item.slug && draft.exam !== item.key;
                              persistDraft((prev) => {
                                const next: DraftState = { ...prev, exam: item.slug };
                                if (!isCents) delete next.seat;
                                if (changed) {
                                  next.quiz = [];
                                  next.quizDone = false;
                                }
                                return next;
                              });
                              trackEvent('onboarding_answer', { question: 'exam', answer: item.slug });
                              autoNextTimerRef.current = window.setTimeout(() => {
                                showStep('goal');
                              }, 280);
                            }}
                          />
                          <span className="ic">{renderOnboardingExamIcon(item.slug)}</span>
                          <span className="b">
                            <span className="t">{item.name}</span>
                            <span className="s">{item.subtitle}</span>
                          </span>
                          <span className="dot" />
                        </label>
                      );
                    })
                  )}
                </fieldset>
              </section>
            )}

            {/* STEP: goal */}
            {cur === 'goal' && (
              <section className="onb-step" aria-labelledby="h-goal">
                <p className="onb-kicker">Your {currentExam.name} goal</p>
                <h1 id="h-goal" ref={headingRef} tabIndex={-1}>
                  What matters most to you?
                </h1>
                <p className="onb-lead">We’ll shape your plan around it.</p>
                <fieldset className="onb-opts">
                  <legend className="sr">Goal</legend>
                  {[
                    {
                      val: 'first' as GoalKey,
                      title: 'Get into my first-choice university',
                      icon: (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M4 21V4h11l-1 4h6v9h-9l1-4H4" />
                        </svg>
                      ),
                    },
                    {
                      val: 'pass' as GoalKey,
                      title: 'Pass on my first attempt',
                      icon: (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" />
                          <path d="m8 12 3 3 5-6" />
                        </svg>
                      ),
                    },
                    {
                      val: 'rank' as GoalKey,
                      title: 'Score high and rank well',
                      icon: (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
                          <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
                        </svg>
                      ),
                    },
                    {
                      val: 'calm' as GoalKey,
                      title: 'Walk in confident on test day',
                      icon: (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M12 21s-7-4.5-7-11a7 7 0 0 1 14 0c0 6.5-7 11-7 11z" />
                          <circle cx="12" cy="10" r="2.5" />
                        </svg>
                      ),
                    },
                  ].map((item) => (
                    <label key={item.val} className="onb-opt">
                      <input
                        type="radio"
                        name="goal"
                        value={item.val}
                        checked={draft.goal === item.val}
                        onClick={() => againNext(draft.goal === item.val)}
                        onChange={() => {
                          persistDraft((prev) => ({ ...prev, goal: item.val }));
                          trackEvent('onboarding_answer', { question: 'goal', answer: item.val });
                          autoNextTimerRef.current = window.setTimeout(goNext, 280);
                        }}
                      />
                      <span className="ic">{item.icon}</span>
                      <span className="b">
                        <span className="t">{item.title}</span>
                      </span>
                      <span className="dot" />
                    </label>
                  ))}
                </fieldset>
              </section>
            )}

            {/* STEP: when */}
            {cur === 'when' && (
              <section className="onb-step" aria-labelledby="h-when">
                <p className="onb-kicker">Your timeline</p>
                <h1 id="h-when" ref={headingRef} tabIndex={-1}>
                  When will you take the exam?
                </h1>
                <p className="onb-lead">We’ll pace your plan so you peak on test day.</p>
                <fieldset className="onb-opts">
                  <legend className="sr">Exam timing</legend>
                  {[
                    { val: '1m' as WhenKey, title: 'Within a month', sub: 'Final sprint' },
                    { val: '3m' as WhenKey, title: 'In 1 to 3 months', sub: 'Time to cover everything and take weekly mocks' },
                    { val: '6m' as WhenKey, title: 'In 3 to 6 months', sub: 'Build strong foundations first' },
                    { val: 'tbd' as WhenKey, title: 'Not decided yet', sub: 'We’ll plan for 12 weeks' },
                  ].map((item) => (
                    <label key={item.val} className="onb-opt">
                      <input
                        type="radio"
                        name="when"
                        value={item.val}
                        checked={draft.when === item.val}
                        onClick={() => againNext(draft.when === item.val)}
                        onChange={() => {
                          persistDraft((prev) => ({ ...prev, when: item.val }));
                          trackEvent('onboarding_answer', { question: 'when', answer: item.val });
                          autoNextTimerRef.current = window.setTimeout(goNext, 280);
                        }}
                      />
                      <span className="b">
                        <span className="t">{item.title}</span>
                        <span className="s">{item.sub}</span>
                      </span>
                      <span className="dot" />
                    </label>
                  ))}
                </fieldset>
              </section>
            )}

            {/* STEP: seat (CEnT-S only) */}
            {cur === 'seat' && (
              <section className="onb-step" aria-labelledby="h-seat">
                <p className="onb-kicker">Your CEnT&#8209;S seat</p>
                <h1 id="h-seat" ref={headingRef} tabIndex={-1}>
                  Have you booked your CEnT&#8209;S seat?
                </h1>
                <fieldset className="onb-opts">
                  <legend className="sr">Seat booking</legend>
                  {[
                    { val: 'yes' as SeatKey, title: 'Yes, it’s booked' },
                    { val: 'no' as SeatKey, title: 'Not yet' },
                    { val: 'unknown' as SeatKey, title: 'I don’t know how booking works' },
                  ].map((item) => (
                    <label key={item.val} className="onb-opt">
                      <input
                        type="radio"
                        name="seat"
                        value={item.val}
                        checked={draft.seat === item.val}
                        onClick={() => againNext(draft.seat === item.val)}
                        onChange={() => {
                          persistDraft((prev) => ({ ...prev, seat: item.val }));
                          trackEvent('onboarding_answer', { question: 'seat', answer: item.val });
                          autoNextTimerRef.current = window.setTimeout(goNext, 280);
                        }}
                      />
                      <span className="b">
                        <span className="t">{item.title}</span>
                      </span>
                      <span className="dot" />
                    </label>
                  ))}
                </fieldset>
                <p className="onb-tip">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5f5f6b" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 11v5M12 8h.01" />
                  </svg>
                  Seats are booked on the CISIA portal and popular dates fill quickly.
                </p>
              </section>
            )}

            {/* STEP: proof */}
            {cur === 'proof' && (
              <section className="onb-step" aria-labelledby="h-proof">
                <p className="onb-kicker">You’re in good company</p>
                <h1 id="h-proof" ref={headingRef} tabIndex={-1}>
                  Students like you are already preparing here
                </h1>
                <div className="onb-bigstat">
                  <b>{ONBOARDING_CONFIG.students}</b>
                  <span>
                    students preparing
                    <br />
                    for Italian admission tests
                  </span>
                </div>
                <div className="onb-rating">
                  <TrustStars size={18} />
                  <span>
                    <b>{ONBOARDING_CONFIG.rating}</b> out of 5 on Trustpilot from 100+ reviews
                  </span>
                </div>
                <div className="onb-note">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  <span>{WHEN_META[draft.when || 'tbd'].note}</span>
                </div>
                <div className="onb-revs">
                  <div className="onb-rev">
                    <TrustStars size={13} />
                    <p>{quoteText}</p>
                    <span>{quoteDate}</span>
                  </div>
                  <div className="onb-rev">
                    <TrustStars size={13} />
                    <p>{isCentsQuote ? '“Great app for preparing Cent‑S.”' : '“Very useful.”'}</p>
                    <span>{isCentsQuote ? 'Trustpilot review, July 2026' : 'Trustpilot review, April 2026'}</span>
                  </div>
                </div>
                <div className="onb-actions onb-desk-cta">
                  <button className="onb-btn onb-btn-dark" type="button" onClick={goNext}>
                    Continue
                  </button>
                </div>
              </section>
            )}

            {/* STEP: level */}
            {cur === 'level' && (
              <section className="onb-step" aria-labelledby="h-level">
                <p className="onb-kicker">Your starting point</p>
                <h1 id="h-level" ref={headingRef} tabIndex={-1}>
                  How prepared do you feel right now?
                </h1>
                <fieldset className="onb-opts">
                  <legend className="sr">Preparation level</legend>
                  {[
                    { val: 'start' as LevelKey, title: 'Just starting', sub: 'I haven’t studied for it yet' },
                    { val: 'some' as LevelKey, title: 'Some revision done', sub: 'I know the syllabus but have gaps' },
                    { val: 'ready' as LevelKey, title: 'Nearly ready', sub: 'I mainly need mocks and polish' },
                  ].map((item) => (
                    <label key={item.val} className="onb-opt">
                      <input
                        type="radio"
                        name="level"
                        value={item.val}
                        checked={draft.level === item.val}
                        onClick={() => againNext(draft.level === item.val)}
                        onChange={() => {
                          persistDraft((prev) => ({ ...prev, level: item.val }));
                          trackEvent('onboarding_answer', { question: 'level', answer: item.val });
                          autoNextTimerRef.current = window.setTimeout(goNext, 280);
                        }}
                      />
                      <span className="b">
                        <span className="t">{item.title}</span>
                        <span className="s">{item.sub}</span>
                      </span>
                      <span className="dot" />
                    </label>
                  ))}
                </fieldset>
              </section>
            )}

            {/* STEP: time */}
            {cur === 'time' && (
              <section className="onb-step" aria-labelledby="h-time">
                <p className="onb-kicker">Your daily goal</p>
                <h1 id="h-time" ref={headingRef} tabIndex={-1}>
                  How much can you study each day?
                </h1>
                <fieldset className="onb-opts onb-grid2">
                  <legend className="sr">Daily study time</legend>
                  {[
                    { val: '30' as TimeKey, big: '30 min', sub: 'Light and steady' },
                    { val: '60' as TimeKey, big: '1 hour', sub: 'Most students' },
                    { val: '120' as TimeKey, big: '2 hours', sub: 'Serious push' },
                    { val: '180' as TimeKey, big: '3+ hours', sub: 'Full-time prep' },
                  ].map((item) => (
                    <label key={item.val} className="onb-opt">
                      <input
                        type="radio"
                        name="time"
                        value={item.val}
                        checked={draft.time === item.val}
                        onChange={() => {
                          persistDraft((prev) => ({ ...prev, time: item.val, committed: false }));
                          trackEvent('onboarding_answer', { question: 'time', answer: item.val });
                        }}
                      />
                      <span className="big">{item.big}</span>
                      <span className="s">{item.sub}</span>
                      <span className="dot" />
                    </label>
                  ))}
                </fieldset>
                <div className="onb-commit" hidden={!draft.time}>
                  <span className="flame">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z" />
                    </svg>
                  </span>
                  <p>
                    {draft.time && (
                      <>
                        <b>{TIME_META[draft.time].label} a day, every day. </b>
                        Students who study a little each day remember more than those who cram. We’ll help you keep a daily streak.
                      </>
                    )}
                  </p>
                </div>
                <div className="onb-actions onb-desk-cta">
                  <button
                    className="onb-btn onb-btn-primary"
                    type="button"
                    disabled={!draft.time}
                    onClick={() => {
                      if (!draft.time) return;
                      persistDraft((prev) => ({ ...prev, committed: true }));
                      trackEvent('daily_goal_commit', { minutes: draft.time });
                      goNext();
                    }}
                  >
                    {draft.time ? `I commit to ${TIME_META[draft.time].label} a day` : 'Choose a daily goal'}
                  </button>
                </div>
              </section>
            )}

            {/* STEP: quiz */}
            {cur === 'quiz' && (() => {
              const qItem = currentExam.quiz[qi];
              const answered = quizAnswers[qi] !== undefined;
              const isCorrect = answered && quizAnswers[qi] === qItem.a;
              const singleCol = qItem.opts.some((o) => o.length > 14);
              return (
                <section className="onb-step" aria-labelledby="h-quiz">
                  <p className="onb-kicker">{currentExam.name} warm-up</p>
                  <h1 id="h-quiz" ref={headingRef} tabIndex={-1}>
                    Try 3 real-style {currentExam.name} questions
                  </h1>
                  <p className="onb-lead">No pressure. Your answers decide where your plan starts.</p>
                  <div className="onb-qhead">
                    <span className="onb-qtag">
                      Question {qi + 1} of 3 · {qItem.subject}
                    </span>
                    <div className="onb-qdots">
                      {currentExam.quiz.map((q, k) => {
                        const cls =
                          quizAnswers[k] !== undefined
                            ? quizAnswers[k] === q.a
                              ? 'ok'
                              : 'no'
                            : k === qi
                              ? 'on'
                              : '';
                        return <i key={k} className={cls} />;
                      })}
                    </div>
                  </div>
                  <div className="onb-qcard">
                    <p className="onb-qtext" aria-live="polite">
                      {qItem.q}
                    </p>
                    <div className={`onb-answers${singleCol ? ' one' : ''}`}>
                      {qItem.opts.map((opt, k) => {
                        const cls = answered
                          ? k === qItem.a
                            ? ' right'
                            : k === quizAnswers[qi]
                              ? ' wrong'
                              : ' fade'
                          : '';
                        return (
                          <button
                            key={k}
                            type="button"
                            className={`onb-ans${cls}`}
                            disabled={answered}
                            onClick={() => {
                              const nextQuiz = [...quizAnswers];
                              nextQuiz[qi] = k;
                              persistDraft((prev) => ({ ...prev, quiz: nextQuiz }));
                              trackEvent('warmup_answer', {
                                exam: currentExam.key,
                                q: qi + 1,
                                correct: k === qItem.a,
                              });
                            }}
                          >
                            <span className="k" aria-hidden="true">
                              {'ABCDE'[k]}
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                    {answered && (
                      <div className="onb-explain">
                        <div className={`verdict ${isCorrect ? 'ok' : 'no'}`}>
                          {isCorrect ? 'Correct.' : `Not quite. The answer is ${qItem.opts[qItem.a]}.`}
                        </div>
                        <p className="first">{qItem.first}</p>
                        <div className="onb-lockwrap">
                          <div className="blur" aria-hidden="true">
                            {qItem.rest}
                          </div>
                          <div className="lock">
                            <span>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <rect x="4" y="11" width="16" height="10" rx="2" />
                                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                              </svg>
                              Full explanation in Global
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="onb-actions onb-desk-cta">
                    <button
                      className="onb-btn onb-btn-dark"
                      type="button"
                      disabled={!answered}
                      onClick={() => {
                        if (qi < 2) {
                          setQi((n) => n + 1);
                        } else {
                          persistDraft((prev) => ({ ...prev, quizDone: true }));
                          goNext();
                        }
                      }}
                    >
                      {qi === 2 ? 'See my results' : 'Next question'}
                    </button>
                    <button
                      className="onb-btn onb-btn-link"
                      type="button"
                      onClick={() => {
                        persistDraft((prev) => ({ ...prev, quizDone: false, quiz: [] }));
                        trackEvent('warmup_skip');
                        goNext();
                      }}
                    >
                      Skip warm-up
                    </button>
                  </div>
                </section>
              );
            })()}

            {/* STEP: profile */}
            {cur === 'profile' && (
              <section className="onb-step" aria-labelledby="h-profile">
                <p className="onb-kicker">Almost there</p>
                <h1 id="h-profile" ref={headingRef} tabIndex={-1}>
                  Save your plan to your account
                </h1>
                <p className="onb-lead">Your plan, progress and exam alerts stay with you on every device.</p>
                <form
                  className="onb-form"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleProfileSubmit();
                  }}
                >
                  <div className="onb-row2">
                    <div className="onb-field">
                      <label htmlFor="fFirst">First name</label>
                      <input
                        className={`onb-inp${firstValid ? ' ok' : touched.first ? ' bad' : ''}`}
                        id="fFirst"
                        autoComplete="given-name"
                        required
                        maxLength={40}
                        value={firstName}
                        onChange={(e) => {
                          const v = e.target.value.replace(/[0-9]/g, '');
                          setFirstName(v);
                          maybeAutoUser(v, lastName);
                        }}
                        onBlur={() => setTouched((prev) => ({ ...prev, first: true }))}
                      />
                      <div className={`onb-msg${touched.first && !firstValid ? ' err' : ''}`}>
                        {touched.first && !firstValid ? 'Enter your first name (at least 2 letters).' : ''}
                      </div>
                    </div>

                    <div className="onb-field">
                      <label htmlFor="fLast">Last name</label>
                      <input
                        className={`onb-inp${lastValid ? ' ok' : touched.last ? ' bad' : ''}`}
                        id="fLast"
                        autoComplete="family-name"
                        required
                        maxLength={40}
                        value={lastName}
                        onChange={(e) => {
                          const v = e.target.value.replace(/[0-9]/g, '');
                          setLastName(v);
                          maybeAutoUser(firstName, v);
                        }}
                        onBlur={() => setTouched((prev) => ({ ...prev, last: true }))}
                      />
                      <div className={`onb-msg${touched.last && !lastValid ? ' err' : ''}`}>
                        {touched.last && !lastValid ? 'Enter your last name (at least 2 letters).' : ''}
                      </div>
                    </div>
                  </div>

                  <div className="onb-field">
                    <label htmlFor="fUser">
                      Username <small>(shown on leaderboards)</small>
                    </label>
                    <div className="onb-pre">
                      <span>@</span>
                      <input
                        className={`onb-inp${
                          userFormatValid(username) && usernameStatus === 'available'
                            ? ' ok'
                            : (touched.user && !userFormatValid(username)) || usernameStatus === 'taken'
                              ? ' bad'
                              : ''
                        }`}
                        id="fUser"
                        autoComplete="username"
                        required
                        maxLength={20}
                        value={username}
                        onChange={(e) => {
                          userTouchedRef.current = true;
                          setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 20));
                        }}
                        onBlur={() => setTouched((prev) => ({ ...prev, user: true }))}
                      />
                    </div>
                    <div
                      className={`onb-msg${
                        (touched.user && !userFormatValid(username)) || usernameStatus === 'taken'
                          ? ' err'
                          : usernameStatus === 'available'
                            ? ' good'
                            : ''
                      }`}
                    >
                      {touched.user && !userFormatValid(username)
                        ? 'Use 3 to 20 lowercase letters, numbers, dots or underscores.'
                        : usernameStatus === 'taken'
                          ? 'This username is already taken. Try another.'
                          : usernameStatus === 'checking'
                            ? 'Checking availability...'
                            : usernameStatus === 'available'
                              ? 'Username is available.'
                              : '3 to 20 characters: letters, numbers, dots or underscores.'}
                    </div>
                  </div>

                  <div className="onb-field">
                    <span className="lbl" id="phoneLbl">
                      Phone number
                    </span>
                    <div className="onb-phone">
                      <button
                        ref={ccBtnRef}
                        type="button"
                        className="onb-cc"
                        aria-haspopup="listbox"
                        aria-expanded={pickerOpen}
                        aria-labelledby="phoneLbl"
                        onClick={() => setPickerOpen((o) => !o)}
                      >
                        <img
                          className="onb-flag"
                          src={`https://flagcdn.com/w40/${selectedCountry.iso.toLowerCase()}.png`}
                          srcSet={`https://flagcdn.com/w80/${selectedCountry.iso.toLowerCase()}.png 2x`}
                          alt=""
                        />
                        <span>+{selectedCountry.dial}</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5f5f6b" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </button>
                      <input
                        ref={phoneInputRef}
                        className={`onb-inp${
                          phoneValid
                            ? ' ok'
                            : touched.phone && !phoneValid && document.activeElement !== phoneInputRef.current
                              ? ' bad'
                              : ''
                        }`}
                        id="fPhone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        aria-labelledby="phoneLbl"
                        placeholder={selectedCountry.ex || ''}
                        required
                        value={phone}
                        onChange={(e) => {
                          const cleaned = cleanPhone(e.target.value);
                          setPhone(cleaned.digits);
                          setPhoneStripped(cleaned.stripped);
                        }}
                        onKeyDown={(e) => {
                          if (e.key.length === 1 && !/\d/.test(e.key) && !e.ctrlKey && !e.metaKey) {
                            e.preventDefault();
                          }
                        }}
                        onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}
                      />

                      {pickerOpen && (
                        <div
                          ref={ccPopRef}
                          className="onb-pop"
                          style={popDirectionUp ? { top: 'auto', bottom: '64px' } : undefined}
                        >
                          <div className="onb-pop-head">
                            <span>Choose country</span>
                            <button type="button" aria-label="Close" onClick={() => setPickerOpen(false)}>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                                <path d="M18 6 6 18M6 6l12 12" />
                              </svg>
                            </button>
                          </div>
                          <div className="onb-search">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8a8a96" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                              <circle cx="11" cy="11" r="7" />
                              <path d="m20 20-3.5-3.5" />
                            </svg>
                            <input
                              ref={ccSearchRef}
                              placeholder="Search country or code"
                              aria-label="Search country or code"
                              autoComplete="off"
                              value={pickerSearch}
                              onChange={(e) => setPickerSearch(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'ArrowDown') {
                                  e.preventDefault();
                                  setPickerActiveIdx((i) => Math.min(i + 1, flatCountries.length - 1));
                                } else if (e.key === 'ArrowUp') {
                                  e.preventDefault();
                                  setPickerActiveIdx((i) => Math.max(-1, i - 1));
                                } else if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (flatCountries[pickerActiveIdx]) {
                                    handleSelectCountry(flatCountries[pickerActiveIdx]);
                                  }
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  setPickerOpen(false);
                                  ccBtnRef.current?.focus();
                                }
                              }}
                            />
                          </div>
                          <ul ref={ccListRef} className="onb-list" role="listbox" aria-label="Countries">
                            {filteredCountries.hits ? (
                              filteredCountries.hits.length === 0 ? (
                                <li className="empty">No country matches “{pickerSearch.trim()}”.</li>
                              ) : (
                                filteredCountries.hits.map((c, idx) => (
                                  <li
                                    key={`hit-${c.iso}`}
                                    role="option"
                                    aria-selected={c.iso === selectedCountry.iso}
                                    className={`it${idx === pickerActiveIdx ? ' act' : ''}`}
                                    onClick={() => handleSelectCountry(c)}
                                  >
                                    <img
                                      className="onb-flag"
                                      src={`https://flagcdn.com/w40/${c.iso.toLowerCase()}.png`}
                                      alt=""
                                      loading="lazy"
                                    />
                                    <span className="n">{c.name}</span>
                                    <span className="d">+{c.dial}</span>
                                  </li>
                                ))
                              )
                            ) : (
                              <>
                                <li className="grp" role="presentation">
                                  Suggested
                                </li>
                                {filteredCountries.suggested.map((c, idx) => (
                                  <li
                                    key={`s-${c.iso}`}
                                    role="option"
                                    aria-selected={c.iso === selectedCountry.iso}
                                    className={`it${idx === pickerActiveIdx ? ' act' : ''}`}
                                    onClick={() => handleSelectCountry(c)}
                                  >
                                    <img
                                      className="onb-flag"
                                      src={`https://flagcdn.com/w40/${c.iso.toLowerCase()}.png`}
                                      alt=""
                                      loading="lazy"
                                    />
                                    <span className="n">{c.name}</span>
                                    <span className="d">+{c.dial}</span>
                                  </li>
                                ))}
                                <li className="grp" role="presentation">
                                  All countries
                                </li>
                                {filteredCountries.all.map((c, idx) => {
                                  const flatIdx = filteredCountries.suggested.length + idx;
                                  return (
                                    <li
                                      key={`a-${c.iso}`}
                                      role="option"
                                      aria-selected={c.iso === selectedCountry.iso}
                                      className={`it${flatIdx === pickerActiveIdx ? ' act' : ''}`}
                                      onClick={() => handleSelectCountry(c)}
                                    >
                                      <img
                                        className="onb-flag"
                                        src={`https://flagcdn.com/w40/${c.iso.toLowerCase()}.png`}
                                        alt=""
                                        loading="lazy"
                                      />
                                      <span className="n">{c.name}</span>
                                      <span className="d">+{c.dial}</span>
                                    </li>
                                  );
                                })}
                              </>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                    <div
                      className={`onb-msg${
                        phoneValid
                          ? ' good'
                          : touched.phone && phone.length && document.activeElement !== phoneInputRef.current && !phoneStripped
                            ? ' err'
                            : ''
                      }`}
                    >
                      <span>
                        {phoneValid
                          ? 'Looks good.'
                          : phoneStripped
                            ? `No need for the leading ${selectedCountry.np}. We removed it.`
                            : touched.phone && phone.length && document.activeElement !== phoneInputRef.current
                              ? `Enter a ${lensText} number for ${selectedCountry.name}.`
                              : `Enter your ${lensText} mobile number. For account recovery and exam alerts. No spam.`}
                      </span>
                      <span className="cnt">
                        {phone.length}/{maxPhoneLen}
                      </span>
                    </div>
                  </div>
                </form>

                <div className="onb-actions onb-desk-cta">
                  <button
                    className="onb-btn onb-btn-primary"
                    type="button"
                    disabled={!profileValid || isSavingProfile}
                    onClick={handleProfileSubmit}
                  >
                    {isSavingProfile ? 'Saving plan...' : 'Show my plan'}
                  </button>
                </div>
              </section>
            )}

            {pickerOpen && <div className="onb-scrim" onClick={() => setPickerOpen(false)} />}

            {/* STEP: building */}
            {cur === 'building' && (
              <section className="onb-step onb-build" aria-labelledby="h-build">
                <div className="onb-pct" aria-hidden="true">
                  <svg width="120" height="120" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#ececf2" strokeWidth="8" />
                    <circle
                      cx="60"
                      cy="60"
                      r="52"
                      fill="none"
                      stroke="#6b2fe0"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray="326.7"
                      strokeDashoffset={(326.7 * (1 - buildPct / 100)).toFixed(1)}
                    />
                  </svg>
                  <b>{buildPct}%</b>
                </div>
                <h1 id="h-build" ref={headingRef} tabIndex={-1} style={{ fontSize: '32px' }}>
                  Building your plan
                </h1>
                <ul className="onb-checks" aria-live="polite">
                  {[
                    'Mapping your timeline',
                    draft.quizDone
                      ? `Ranking ${currentExam.name} topics from your warm-up`
                      : `Ranking ${currentExam.name} topics`,
                    'Scheduling practice and mocks',
                  ].map((label, i) => (
                    <li key={i} className={buildPct / 100 > (i + 1) / 3.4 ? 'ok' : ''}>
                      <span className="c" />
                      <span>{label}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* STEP: plan */}
            {cur === 'plan' && (
              <section className="onb-step" aria-labelledby="h-plan">
                <div className="onb-plan">
                  <div>
                    <p className="onb-kicker">Your plan is ready</p>
                    <h1 id="h-plan" ref={headingRef} tabIndex={-1}>
                      {firstName.trim() ? `${firstName.trim()}, your ` : 'Your '}
                      {planSummary.ex.name} plan is ready
                    </h1>
                    <p className="onb-lead">
                      {planSummary.weeks} weeks at {TIME_META[draft.time || '60'].label} a day to{' '}
                      {GOAL_META[draft.goal || 'pass'].phrase}. Exam-ready by {readyMonth}.
                    </p>

                    <div className="onb-cards3">
                      <div className="onb-kpi">
                        <b>{planSummary.mocks}</b>
                        <span>full mock exams</span>
                      </div>
                      <div className="onb-kpi">
                        <b>~{planSummary.qpw}</b>
                        <span>questions a week</span>
                      </div>
                      <div className="onb-kpi">
                        <b>{planSummary.weeks}</b>
                        <span>weeks to exam-ready</span>
                      </div>
                    </div>

                    {draft.quizDone && (
                      <div className="onb-scorebox">
                        <div
                          className="onb-ring2"
                          style={{ '--p': Math.round((quizScore / 3) * 100) } as React.CSSProperties}
                        >
                          <i>{quizScore}/3</i>
                        </div>
                        <p>
                          <b>
                            {quizScore === 3
                              ? 'Strong start. '
                              : quizScore === 0
                                ? 'Good to know early. '
                                : 'Solid start. '}
                          </b>
                          {planSummary.wrong.length
                            ? `Your plan starts with ${planSummary.wrong.join(' and ')}, where the warm-up showed a gap.`
                            : 'You aced the warm-up, so your plan moves you to harder questions and timed mocks sooner.'}
                        </p>
                      </div>
                    )}

                    <div className="onb-chart onb-after">
                      <h3>Your practice, week by week</h3>
                      <p id="chartDesc">
                        Your plan has about {chartTotal.toLocaleString('en-US')} practice questions. On Explorer’s{' '}
                        {ONBOARDING_CONFIG.free.perDay} a day you’d reach {chartFree.toLocaleString('en-US')}, about{' '}
                        {chartFreePct}% of your plan, by exam day.
                      </p>
                      <svg viewBox="0 0 560 220" role="img" aria-labelledby="chartDesc">
                        <defs>
                          <linearGradient id="onbGfill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#6b2fe0" stopOpacity=".16" />
                            <stop offset="1" stopColor="#6b2fe0" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <line
                          x1={chartL}
                          y1={cy(chartTotal)}
                          x2={chartW - chartR + 6}
                          y2={cy(chartTotal)}
                          stroke="#d4d4dc"
                          strokeDasharray="4 5"
                        />
                        <line
                          x1={chartL}
                          y1={chartH - chartB}
                          x2={chartW - chartR}
                          y2={chartH - chartB}
                          stroke="#e6e6ec"
                        />
                        <path
                          className="onb-draw"
                          d={`M${cx(0)} ${cy(0)} L${cx(planSummary.weeks)} ${cy(chartFree)}`}
                          stroke="#b5b5c0"
                          strokeWidth="3"
                          fill="none"
                          strokeLinecap="round"
                        />
                        <path
                          d={`M${cx(0)} ${cy(0)} L${cx(planSummary.weeks)} ${cy(chartTotal)} L${cx(planSummary.weeks)} ${cy(0)}Z`}
                          fill="url(#onbGfill)"
                          opacity=".9"
                        />
                        <path
                          className="onb-draw"
                          d={`M${cx(0)} ${cy(0)} L${cx(planSummary.weeks)} ${cy(chartTotal)}`}
                          stroke="#6b2fe0"
                          strokeWidth="3.5"
                          fill="none"
                          strokeLinecap="round"
                        />
                        <circle
                          cx={cx(planSummary.weeks)}
                          cy={cy(chartTotal)}
                          r="6"
                          fill="#6b2fe0"
                          stroke="#fff"
                          strokeWidth="3"
                        />
                        <circle
                          cx={cx(planSummary.weeks)}
                          cy={cy(chartFree)}
                          r="5"
                          fill="#b5b5c0"
                          stroke="#fff"
                          strokeWidth="3"
                        />
                        <text
                          x={cx(planSummary.weeks) + 12}
                          y={cy(chartTotal) + 5}
                          fontSize="14"
                          fontWeight="700"
                          fill="#16161a"
                        >
                          {chartTotal.toLocaleString('en-US')}
                        </text>
                        <text x={cx(planSummary.weeks) + 12} y={cy(chartTotal) + 22} fontSize="11.5" fill="#5f5f6b">
                          questions
                        </text>
                        <text
                          x={cx(planSummary.weeks) + 12}
                          y={cy(chartFree) + 5}
                          fontSize="14"
                          fontWeight="700"
                          fill="#8a8a96"
                        >
                          {chartFree.toLocaleString('en-US')}
                        </text>
                        <text x={chartL} y={chartH - 10} fontSize="12" fill="#8a8a96">
                          Today
                        </text>
                        <text x={chartW - chartR} y={chartH - 10} fontSize="12" fill="#8a8a96" textAnchor="end">
                          Week {planSummary.weeks}
                        </text>
                      </svg>
                      <div className="legend">
                        <span>
                          <i style={{ background: '#6b2fe0' }} />
                          With Global
                        </span>
                        <span>
                          <i style={{ background: '#b5b5c0' }} />
                          Explorer only
                        </span>
                      </div>
                    </div>

                    <div className="onb-phases onb-after">
                      {phases.map((ph, idx) => (
                        <div key={idx} className="onb-phase">
                          <em>{ph.when}</em>
                          <div>
                            <b>{ph.t}</b>
                            <span>{ph.s}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="onb-vs onb-after">
                      <table>
                        <caption className="sr">What your plan needs, Explorer compared with Global</caption>
                        <thead>
                          <tr>
                            <th scope="col">Your plan needs</th>
                            <th scope="col">Explorer (free)</th>
                            <th scope="col">Global</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td>~{planSummary.qpw} questions a week</td>
                            <td>{ONBOARDING_CONFIG.free.perDay * 7} a week</td>
                            <td>Unlimited</td>
                          </tr>
                          <tr>
                            <td>{planSummary.mocks} full mocks</td>
                            <td>{ONBOARDING_CONFIG.free.mocks} mock</td>
                            <td>Unlimited</td>
                          </tr>
                          <tr>
                            <td>Explanations to fix mistakes</td>
                            <td>Answers only</td>
                            <td>Step-by-step AI</td>
                          </tr>
                          <tr>
                            <td>All learning modules</td>
                            <td>Trial module</td>
                            <td>Included</td>
                          </tr>
                          {isCentsActive && (
                            <tr>
                              <td>CEnT&#8209;S seat alerts</td>
                              <td>Not included</td>
                              <td>24/7 on Telegram</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {isCentsActive && (draft.seat === 'no' || draft.seat === 'unknown') && (
                      <div className="onb-callout onb-after">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6b2fe0" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                        </svg>
                        <span>
                          You haven’t booked your CEnT&#8209;S seat yet. With Global, our tracker messages you on Telegram the moment seats open, so you don’t miss your preferred date.
                        </span>
                      </div>
                    )}

                    <div className="onb-reviews onb-after">
                      <div className="onb-rv">
                        <TrustStars size={13} />
                        <p>“Great app for preparing Cent‑S.”</p>
                        <span>Trustpilot review, July 2026</span>
                      </div>
                      <div className="onb-rv">
                        <TrustStars size={13} count={4} />
                        <p>“Good for mock test and prep.”</p>
                        <span>Trustpilot review, April 2026</span>
                      </div>
                    </div>

                    <div className="onb-faq onb-after">
                      <details>
                        <summary>What if Global isn’t right for me?</summary>
                        <p>Ask for a refund within 7 days of your first payment and you get your money back in full.</p>
                      </details>
                      <details>
                        <summary>Can I cancel anytime?</summary>
                        <p>Yes. Cancel from your account whenever you like.</p>
                      </details>
                      <details>
                        <summary>How can I pay?</summary>
                        <p>
                          Cards, PayPal, Apple Pay and Google Pay everywhere, UPI in India, and local methods like iDEAL and Pix where available.
                        </p>
                      </details>
                    </div>
                  </div>

                  {/* Sticky Dark Paywall Card */}
                  <aside className="onb-pay" aria-labelledby="h-pay">
                    <p className="tag">Recommended for your plan</p>
                    <h2 id="h-pay">Everything you need to {GOAL_META[draft.goal || 'pass'].phrase}</h2>
                    <p className="sub">
                      {planSummary.recommend === 'quarterly'
                        ? `3 months covers ${
                            planSummary.weeks <= 13
                              ? `your whole ${planSummary.weeks}-week plan`
                              : 'the first 13 weeks of your plan'
                          } and costs ${pricingDetails.saveQ}% less than paying monthly.`
                        : `Your exam is close, so one month covers it. Switch to 3 months anytime to save ${pricingDetails.saveQ}%.`}
                    </p>

                    <fieldset className="onb-plans">
                      <legend className="sr">Billing</legend>
                      <label className="onb-pl">
                        <input
                          type="radio"
                          name="bill"
                          value="quarterly"
                          checked={selectedBill === 'quarterly'}
                          onChange={() => {
                            persistDraft((prev) => ({ ...prev, bill: 'quarterly' }));
                            trackEvent('plan_toggle', { plan: 'quarterly' });
                          }}
                        />
                        <span className="dot" />
                        <span className="b">
                          <span className="t">
                            3 months{' '}
                            <span className="onb-badge">
                              {planSummary.recommend === 'quarterly'
                                ? 'Recommended'
                                : `Save ${pricingDetails.saveQ}%`}
                            </span>
                          </span>
                          <span className="s">
                            {formatPrice(pricingDetails.qReg.amount / 3, pricingDetails.qReg.currency)} a month, billed every 3 months
                          </span>
                        </span>
                        <span className="p">
                          <b>{formatPrice(pricingDetails.qReg.amount, pricingDetails.qReg.currency)}</b>
                          {pricingDetails.fullQuarterFromMonthly > pricingDetails.qReg.amount && (
                            <s>
                              {formatPrice(pricingDetails.fullQuarterFromMonthly, pricingDetails.qReg.currency)}
                            </s>
                          )}
                        </span>
                      </label>

                      <label className="onb-pl">
                        <input
                          type="radio"
                          name="bill"
                          value="monthly"
                          checked={selectedBill === 'monthly'}
                          onChange={() => {
                            persistDraft((prev) => ({ ...prev, bill: 'monthly' }));
                            trackEvent('plan_toggle', { plan: 'monthly' });
                          }}
                        />
                        <span className="dot" />
                        <span className="b">
                          <span className="t">
                            Monthly{' '}
                            {planSummary.recommend === 'monthly' && (
                              <span className="onb-badge">Fits your exam</span>
                            )}
                          </span>
                          <span className="s">Cancel anytime</span>
                        </span>
                        <span className="p">
                          <b>{formatPrice(pricingDetails.mReg.amount, pricingDetails.mReg.currency)}</b>
                        </span>
                      </label>
                    </fieldset>

                    <button
                      type="button"
                      className="onb-btn onb-btn-primary onb-btn-block"
                      onClick={() => handleStartGlobalCheckout('card')}
                    >
                      Start Global for {formatPrice(selectedReg.amount, selectedReg.currency)}
                      {selectedBill === 'quarterly' ? '' : ' a month'}
                    </button>
                    <p className="onb-fine">7-day money-back guarantee. Cancel anytime.</p>

                    <ol className="onb-how" aria-label="What happens next">
                      <li>
                        <span className="i">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                        </span>
                        <div>
                          <b>Today</b>
                          <span>
                            Global unlocks instantly. Your plan starts with{' '}
                            <span style={{ display: 'inline', margin: 0, color: '#e9e3ff' }}>{focusOfPlan}</span>.
                          </span>
                        </div>
                      </li>
                      <li>
                        <span className="i">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                            <path d="M3 3v5h5" />
                          </svg>
                        </span>
                        <div>
                          <b>Within 7 days</b>
                          <span>Not for you? Get a full refund, no questions asked.</span>
                        </div>
                      </li>
                      <li>
                        <span className="i">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="16" rx="2" />
                            <path d="M16 3v4M8 3v4M3 10h18" />
                          </svg>
                        </span>
                        <div>
                          <b>{selectedBill === 'quarterly' ? 'Every 3 months' : 'Every month'}</b>
                          <span>
                            Renews at {formatPrice(selectedReg.amount, selectedReg.currency)}. Cancel anytime from your account.
                          </span>
                        </div>
                      </li>
                    </ol>

                    <ul className="onb-feat">
                      <li>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        Unlimited questions and mock exams
                      </li>
                      <li>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        Step-by-step AI explanations
                      </li>
                      <li>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        All learning modules and full analytics
                      </li>
                      {isCentsActive && (
                        <li>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 12.5l4.5 4.5L19 7.5" />
                          </svg>
                          24/7 CEnT&#8209;S seat tracker
                        </li>
                      )}
                      <li>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        University selection support
                      </li>
                    </ul>

                    <p className="onb-paytrust">
                      <TrustStars size={13} count={4} />
                      <span>
                        {ONBOARDING_CONFIG.rating} on Trustpilot · {ONBOARDING_CONFIG.students} students
                      </span>
                    </p>
                    <p className="onb-methods">
                      Secure checkout · Cards · UPI · PayPal · Apple Pay · Google Pay
                    </p>
                  </aside>
                </div>

                <button
                  className="onb-btn onb-btn-link onb-free-link"
                  type="button"
                  onClick={() => {
                    trackEvent('continue_free', { exam: draft.exam });
                    showStep('free');
                  }}
                >
                  Continue with free Explorer
                </button>
              </section>
            )}

            {/* STEP: free */}
            {cur === 'free' && (() => {
              const firstSubject = planSummary.wrong[0] || planSummary.ex.subjects[0];
              return (
                <section className="onb-step" aria-labelledby="h-free">
                  <p className="onb-kicker">You’re on Explorer</p>
                  <h1 id="h-free" ref={headingRef} tabIndex={-1}>
                    Your first session is ready.
                  </h1>
                  <p className="onb-lead">
                    Explorer gives you {ONBOARDING_CONFIG.free.perDay} questions a day and{' '}
                    {ONBOARDING_CONFIG.free.mocks} {planSummary.ex.name} mock exam, with answers shown after each
                    question.
                  </p>
                  <div className="onb-firstbox">
                    <b>
                      Today: {ONBOARDING_CONFIG.free.perDay} {firstSubject} questions
                    </b>
                    <p>
                      About 10 minutes. Upgrade to Global from your dashboard whenever you want mocks and full
                      explanations.
                    </p>
                  </div>
                  <div className="onb-actions">
                    <button
                      type="button"
                      className="onb-btn onb-btn-dark"
                      disabled={isFinalizingFree}
                      onClick={handleStartFreeExplorer}
                    >
                      {isFinalizingFree ? 'Starting...' : 'Start today’s questions'}
                    </button>
                    <button
                      className="onb-btn onb-btn-link"
                      type="button"
                      onClick={() => {
                        trackEvent('free_back_to_plans');
                        showStep('plan');
                      }}
                    >
                      See Global again
                    </button>
                  </div>
                </section>
              );
            })()}
          </main>
        </div>
      </div>

      {/* Mobile Sticky Action Bar */}
      {mobileBarConfig.visible && (
        <div className="onb-bar">
          {mobileBarConfig.showPrice && (
            <div className="bp">
              <b>{formatPrice(selectedReg.amount, selectedReg.currency)}</b>
              <span>{selectedBill === 'quarterly' ? 'for 3 months' : 'per month'}</span>
            </div>
          )}
          <button
            className="onb-btn onb-btn-primary"
            type="button"
            disabled={mobileBarConfig.disabled}
            onClick={mobileBarConfig.onClick}
          >
            {mobileBarConfig.label}
          </button>
        </div>
      )}
      </div>

      {/* Real Checkout Hub (opened directly from Onboarding, bypassing Pricing Hub) */}
      <CheckoutModal
        isOpen={showCheckout}
        onClose={() => setShowCheckout(false)}
        planId={pricingDetails.globalPlan?.id || 'global'}
        planName={pricingDetails.globalPlan?.name || 'Global Plan'}
        amount={activeCheckoutCycle?.price ?? activeGlobalFallbackEur}
        currency="EUR"
        billingCycle={selectedBill}
        durationValue={activeCheckoutCycle?.durationValue ?? (selectedBill === 'quarterly' ? 3 : 1)}
        durationUnit={activeCheckoutCycle?.durationUnit ?? 'months'}
        regionalPrices={activeCheckoutCycle?.regionalPrices || pricingDetails.globalPlan?.regionalPrices}
      />
    </>
  );
}
