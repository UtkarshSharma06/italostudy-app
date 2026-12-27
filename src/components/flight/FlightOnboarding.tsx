import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
import { toast } from 'sonner';
import { MOCK_TOTAL_LIMIT, PRACTICE_DAILY_LIMIT } from '@/hooks/usePlanAccess';
import { useCurrency } from '@/hooks/useCurrency';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import {
  COUNTRY_BY_ISO, ONBOARDING_CONFIG, ONBOARDING_COUNTRIES, examKeyFromSlug, guessIsoFromTimezone, resolveOnboardingExam,
} from '@/components/onboarding/onboardingData';
import AccountStep from './AccountStep';
import {
  GOLD, GREEN, INK, ORANGE, PINK, SKY, SUN, VIOLET, bologna, cloud, cypress, face, milan, naples, pine, rome, signpost, turin, volo,
} from './art';
import {
  CITIES, CityId, Draft, StepId, TIMES, TimeId, WorryId, buildPlan, cityName, clearDraft, fallbackExams, firstOpenStep, hasActivePaidPlan,
  loadDraft, monthOptions, nameOk, plannerLevels, routeStops, saveDraft, sectionFor, splitName, suggestUsername, suggestedDate,
} from './flightPlan';
import { Art, Barcode, BoardingPass, Cell, Cta, Plane, Radio, Stage, Tick, Title, TopBar, Week } from './parts';
import { Bill, PlanChoice, usePlanCheckout, usePlanOffers } from './usePlanOffers';

const IN_PROGRESS = 'italostudy_onboarding_in_progress';

function track(event: string, props: Record<string, unknown> = {}) {
  try {
    const w = window as any;
    if (typeof w.gtag === 'function') w.gtag('event', event, props);
  } catch {
    // Analytics must never stop a student.
  }
}

/* ---- scenery, drawn once ---- */
const WELCOME = `<rect y="-400" width="390" height="1244" fill="#6b2fe0"/><circle cx="195" cy="470" r="400" fill="#8345ee"/><circle cx="195" cy="470" r="300" fill="#a35cf0"/><circle cx="195" cy="470" r="215" fill="#d56bd8"/><circle cx="195" cy="470" r="145" fill="${ORANGE}"/><circle cx="195" cy="470" r="88" fill="${SUN}"/>
${cloud(-46, 212, 1, '#fff', 0.95)}${cloud(300, 300, 0.9, '#fff', 0.9)}${cloud(24, 392, 0.55, '#fff', 0.7)}
<path d="M-20 330 C60 330 70 230 40 215 C5 200 0 262 60 262 C120 262 130 226 182 226" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="1 12" stroke-linecap="round"/>
<path d="M-200 560 Q60 500 130 530 T290 515 T590 530 V844 H-200Z" fill="#7a2bb8"/>
<g transform="translate(78 600) scale(.78)">${milan('#ffd9c4', '#fff', '#8a3fae')}</g><g transform="translate(300 604) scale(.72)">${rome('#ffc08f', '#ffe0c2', '#7d2f8f')}</g><g transform="translate(196 612) scale(.86)">${bologna('#fff0dc', '#ffd9b0', '#ffb98a', '#5a1c86')}</g>
<path d="M0 596 Q90 572 200 598 T390 588 V844 H0Z" fill="#34107c"/>
${cypress(20, 612, 86, '#1f0957')}${cypress(44, 614, 62, '#1f0957')}${cypress(366, 606, 96, '#1f0957')}${cypress(341, 608, 66, '#1f0957')}${pine(120, 612, 50, '#1f0957', '#1f0957')}${pine(268, 612, 46, '#1f0957', '#1f0957')}
<g class="fl-float">${volo({ x: 262, y: 212, s: 0.68, r: -10, mood: 'grin', look: [-2, 1] })}</g>`;

const poster = (ground: string, art: string) => `<circle cx="62" cy="150" r="44" fill="${SUN}"/>${cloud(158, 116, 0.6, '#fff', 0.9)}${cloud(-26, 196, 0.5, '#fff', 0.7)}${art}<rect y="350" width="260" height="60" fill="${ground}"/>`;
const at = (x: number, y: number, s: number, art: string) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const POSTERS: Record<CityId, { bg: string; art: string }> = {
  milano: { bg: '#1e9e8a', art: poster('#0d5e56', at(130, 352, 1.02, milan('#fff', SUN, '#0d5e56'))) },
  bologna: { bg: ORANGE, art: poster('#7a1f3d', `<path d="M0 318 Q60 280 130 306 T260 292 V380 H0Z" fill="#c23f22"/>${at(122, 352, 0.86, bologna('#ffe3c2', '#ffd0a0', '#fff0dc', '#7a1f3d'))}${cypress(18, 354, 84, '#4d1030')}${cypress(243, 354, 96, '#4d1030')}`) },
  roma: { bg: '#e5383b', art: poster('#8c1530', at(130, 352, 1, rome('#ffd9b0', '#fff', '#8c1530')) + pine(232, 356, 92, '#5e0d22', '#5e0d22')) },
  torino: { bg: '#2f7fe0', art: poster('#123f80', `<path d="M0 300 L54 236 L92 276 L150 214 L206 268 L260 226 V380 H0Z" fill="#1f5fb4"/><path d="M54 236 L70 253 L58 262 L46 254 L38 255Z M150 214 L172 235 L158 246 L146 236 L132 233Z" fill="#fff"/>${at(130, 352, 0.76, turin('#fff', '#ffe0b0', '#123f80'))}`) },
  napoli: { bg: '#f06a9b', art: poster('#234a9c', at(130, 352, 0.92, naples('#fff0dc', '#ffd0a0', '#a92f63', '#5b1a48'))) },
  unsure: { bg: '#7a4be8', art: poster('#33137a', at(130, 354, 0.94, signpost(SUN, ORANGE, '#fff', '#33137a'))) },
};
const TILT: Record<string, string> = { milano: '-4deg', roma: '4deg', torino: '-3deg', napoli: '3deg', unsure: '-3deg', bologna: '2deg' };

const FACES = [
  { skin: '#e8b48c', hair: '#2b1a14', shirt: ORANGE, st: 0, bg: SKY }, { skin: '#8d5a3b', hair: '#1a1010', shirt: SUN, st: 3, bg: '#ffc9a8' }, { skin: '#f3cba9', hair: '#5b2a86', shirt: '#5b2a86', st: 2, bg: '#ffe39a' },
  { skin: '#c98a5e', hair: '#1f1410', shirt: '#fff', st: 1, bg: '#c9f2e0' }, null, { skin: '#f7d3b5', hair: '#a4532a', shirt: GREEN, st: 4, bg: SKY },
];

const CONFETTI = ([[40, 150, SUN, 20], [340, 170, PINK, -30], [62, 300, '#fff', 50], [352, 330, SUN, 10], [26, 236, VIOLET, -20], [322, 120, SKY, 35], [110, 118, '#fff', -12], [250, 104, VIOLET, 18], [372, 250, '#fff', 60], [18, 360, PINK, 30]] as const)
  .map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="16" height="8" rx="2" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`).join('');

const NIGHT = (() => {
  let stars = '';
  for (let i = 0, q = 11; i < 46; i++) {
    q = (q * 137 + 91) % 9973;
    const x = q % 390;
    q = (q * 137 + 91) % 9973;
    stars += `<circle cx="${x}" cy="${q % 520}" r="${1 + (q % 3) * 0.6}" fill="#fff" opacity="${0.35 + (q % 5) * 0.13}"/>`;
  }
  return `${stars}<circle cx="316" cy="142" r="46" fill="#ffe9a3"/><circle cx="302" cy="130" r="9" fill="#f2cf6b"/><circle cx="330" cy="154" r="6" fill="#f2cf6b"/><circle cx="322" cy="122" r="4" fill="#f2cf6b"/>
  <path d="M0 772 Q80 736 170 762 T390 744 V844 H0Z" fill="#2a1168"/>${at(334, 778, 0.27, bologna('#4a2596', '#3f1d85', '#3a1a7c', SUN))}${at(56, 780, 0.27, rome('#3f1d85', '#4a2596', SUN))}<path d="M0 776 H390 V844 H0Z" fill="#0d0322"/>`;
})();

const RUNWAY = (() => {
  let lights = '';
  for (let i = 0; i < 8; i++) {
    const t = Math.pow(i / 7, 1.9);
    const [y, w] = [430 + t * 300, 26 + t * 214];
    lights += `<circle cx="${195 - w}" cy="${y}" r="${2 + t * 6}" fill="${SUN}"/><circle cx="${195 + w}" cy="${y}" r="${2 + t * 6}" fill="${SUN}"/>`;
  }
  let dash = '';
  for (let i = 0; i < 6; i++) {
    const [t, u] = [Math.pow(i / 6, 1.8), Math.pow((i + 0.55) / 6, 1.8)];
    const [y, z, a, b] = [432 + t * 330, 432 + u * 330, 1.5 + t * 13, 1.5 + u * 13];
    dash += `<path d="M${195 - a} ${y} L${195 + a} ${y} L${195 + b} ${z} L${195 - b} ${z}Z" fill="#fff"/>`;
  }
  return `<rect y="-300" width="390" height="730" fill="#ffb0d0"/><circle cx="195" cy="420" r="250" fill="#ffc3a0"/><circle cx="195" cy="420" r="178" fill="#ffd77a"/><circle cx="195" cy="420" r="108" fill="#fff0b8"/>
  <path d="M0 412 Q70 372 140 404 T300 396 T390 400 V440 H0Z" fill="#8a4bd8"/>${at(66, 424, 0.36, bologna(VIOLET, '#5521c9', '#5521c9', '#ffd77a'))}${at(326, 424, 0.36, rome(VIOLET, '#5521c9', '#ffd77a'))}<rect y="420" width="390" height="524" fill="#3a1590"/><path d="M174 424 h42 L470 844 H-80Z" fill="#22094f"/>${dash}${lights}
  ${cloud(-34, 286, 0.7, '#fff', 0.9)}${cloud(312, 262, 0.74, '#fff', 0.9)}<path d="M195 422 L195 366" stroke="#fff" stroke-width="5" stroke-dasharray="1 12" stroke-linecap="round" fill="none"/><g class="fl-float">${volo({ x: 195, y: 296, s: 0.84, r: -5, mood: 'grin', look: [0, -3] })}</g>`;
})();

const CHROMATIDS = (() => {
  const v = (x: number, y: number, r: number, c: string) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-13 13 L0 -9 L13 13" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return `<g transform="translate(82 54)"><ellipse rx="82" ry="54" fill="#fff"/><path d="M-70 0 Q0 -58 70 0 M-70 0 Q0 58 70 0 M-70 0 H70" stroke="#c9b8f2" stroke-width="2.5" fill="none"/>${v(-38, -19, -68, ORANGE)}${v(-42, 14, -100, VIOLET)}${v(38, -19, 68, ORANGE)}${v(42, 14, 100, VIOLET)}<circle cx="-70" r="5" fill="${INK}"/><circle cx="70" r="5" fill="${INK}"/></g>`;
})();

const TICKET_COLORS = [ORANGE, '#ffffff', SUN, SKY, PINK, '#b9f0d8'];
const LEVELS = [
  { id: 'ready', title: 'Cruising', text: 'I’m nearly ready', cta: 'I’m cruising' },
  { id: 'some', title: 'Climbing', text: 'I’ve done some revision', cta: 'I’m climbing' },
  { id: 'start', title: 'On the runway', text: 'I’m just starting', cta: 'I’m on the runway' },
] as const;
const WORRIES: { id: WorryId; text: string; color: string }[] = [
  { id: 'subjects', text: 'Hard subjects', color: '#fff' }, { id: 'nerves', text: 'Exam‑day nerves', color: PINK },
  { id: 'clock', text: 'Running out of time in the exam', color: ORANGE },
  { id: 'habit', text: 'Staying consistent', color: SKY }, { id: 'where', text: 'Where to start', color: '#b9f0d8' },
];
const SCORES = ['Every pilot starts on the ground', 'You’re off the ground', 'That’s a strong take‑off', 'Perfect take‑off'];
const DIAL_STOPS = [-120, -40, 40, 120];
const lower = (s: string) => s.toLowerCase();
const lensText = (lens: number[]) => lens.length < 3 ? lens.join(' or ') : `${lens[0]} to ${lens[lens.length - 1]}`;

const COLORS: Record<StepId, [string, string]> = {
  welcome: ['#6b2fe0', '#fff'], exam: ['#e6dafe', INK], city: ['#2a1168', '#fff'], when: ['#14062e', '#fff'], level: ['#a9dcff', INK], worry: [SUN, INK], proof: [VIOLET, '#fff'],
  time: [PINK, INK], quiz: ['#4b1cb4', '#fff'], score: [ORANGE, INK], account: [SKY, INK], contact: [SKY, INK], building: ['#160634', '#fff'], pass: [VIOLET, '#fff'], plan: ['#e9defe', INK], takeoff: [PINK, INK],
};
const ORDER: StepId[] = ['welcome', 'exam', 'city', 'when', 'level', 'worry', 'proof', 'time', 'quiz', 'score', 'account', 'contact', 'building', 'pass', 'plan', 'takeoff'];

/**
 * The boarding-pass setup. Visitors use it at /start and sign up on the way; signed-in students
 * without a finished profile land on it at /onboarding and carry on where they stopped.
 */
export default function FlightOnboarding({ guest = false, isMobileView = false }: { guest?: boolean; isMobileView?: boolean }) {
  const { user, profile, refreshProfile } = useAuth() as any;
  const { allExams, setActiveExam, refreshExams } = useExam();
  const { currency } = useCurrency();
  const { config } = usePricing();
  const offers = usePlanOffers();
  const { openCheckout, checkoutModal } = usePlanCheckout(offers);
  const navigate = useNavigate();
  const location = useLocation();
  const userId = guest ? undefined : user?.id;

  const [draft, setDraft] = useState<Draft>(() => {
    const saved = loadDraft(userId);
    if (guest) return saved;
    const known = [profile?.first_name, profile?.last_name].filter(Boolean).join(' ') || user?.user_metadata?.full_name || user?.user_metadata?.display_name || '';
    return { ...saved, exam: saved.exam || profile?.selected_exam || undefined, name: saved.name || known };
  });
  const update = useCallback((patch: Partial<Draft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...patch };
      saveDraft(next, userId);
      return next;
    });
  }, [userId]);

  const paid = hasActivePaidPlan(profile);
  const showPlans = PURCHASES_ENABLED && !paid;

  /* ---- where to begin ---- */
  const [firstStep] = useState<StepId>(() => {
    if (guest) return 'welcome';
    if (profile?.selected_exam && profile?.phone_number && profile?.study_hours) return showPlans ? 'plan' : 'takeoff';
    // Set up before phone numbers were asked for: only that is missing.
    if (profile?.selected_exam && profile?.study_hours) return 'contact';
    const open = firstOpenStep(draft);
    return open === 'account' ? 'contact' : open;
  });
  const step: StepId = (location.state as any)?.step || firstStep;

  // Steps live in the browser history, so the browser's and the phone's back buttons work.
  const go = useCallback((to: StepId, replace = false) => navigate(location.pathname, { state: { step: to }, replace }), [navigate, location.pathname]);

  useEffect(() => {
    if (!guest) sessionStorage.setItem(IN_PROGRESS, '1');
    refreshExams().finally(() => setExamsReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => track('onboarding_step_view', { step }), [step]);

  /* ---- exam and plan ---- */
  const [examsReady, setExamsReady] = useState(false);
  const exams = useMemo(() => {
    const live = Object.values(allExams || {}).filter((e) => e.isLive !== false && !e.isSoon);
    if (!live.length) return examsReady ? fallbackExams() : [];
    const rank = (id: string) => ['imat', 'cent-s', 'til-i'].findIndex((k) => id.includes(k)) >>> 0;
    return live.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name)).map(resolveOnboardingExam);
  }, [allExams, examsReady]);
  const picked = exams.find((e) => e.slug === draft.exam);
  const exam = picked || exams[0] || fallbackExams()[0];
  const plan = useMemo(() => buildPlan(draft, exam), [draft, exam]);
  const months = useMemo(() => monthOptions(), []);
  const to = cityName(draft.city);
  const onlyTurin = examKeyFromSlug(exam.slug) === 'tili';
  const firstName = splitName(draft.name || '').first;

  /* ---- moving between steps ---- */
  const next = (from: StepId = step) => {
    const skip = (s: StepId) => (s === 'city' && onlyTurin) || (s === 'account' && !guest) || (s === 'plan' && !showPlans);
    let i = ORDER.indexOf(from) + 1;
    while (skip(ORDER[i])) i++;
    go(ORDER[i], from === 'building');
  };
  const pct = (ORDER.indexOf(step) / ORDER.indexOf('building')) * 100;
  const top = <TopBar pct={pct} onBack={(location.state as any)?.step ? () => navigate(-1) : undefined} />;
  const [bg, ink] = COLORS[step];

  /* ---- date: IMAT's usual month is offered first ---- */
  const date = draft.date || suggestedDate(picked?.slug, months);
  const board = date && date !== 'tbd' ? new Date(`${date}-15T12:00:00`) : null;
  const flaps = board ? [...board.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3).toUpperCase()] : ['–', '–', '–'];
  const years = board ? [...String(board.getFullYear())] : ['–', '–', '–', '–'];
  const boardWeeks = date === 'tbd' ? 12 : months.find((m) => m.key === date)?.weeks;
  const monthRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (step === 'when') monthRef.current?.parentElement?.scrollTo({ top: Math.max(0, monthRef.current.offsetTop - monthRef.current.parentElement.offsetTop - 108) });
  }, [step]);

  /* ---- city carousel ---- */
  const posters = useRef<HTMLDivElement>(null);
  const city = draft.city || 'bologna';
  const showPoster = (id: CityId, smooth = true) => {
    const el = posters.current?.querySelector<HTMLElement>(`[data-city=${id}]`);
    if (el && posters.current) posters.current.scrollTo({ left: el.offsetLeft - posters.current.offsetLeft - (posters.current.clientWidth - el.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
  };
  useEffect(() => {
    if (step === 'city') showPoster(city, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const onPosterScroll = () => {
    const box = posters.current;
    if (!box) return;
    const middle = box.scrollLeft + box.clientWidth / 2 + box.offsetLeft;
    const cards = [...box.querySelectorAll<HTMLElement>('[data-city]')];
    const near = cards.reduce((a, b) => (Math.abs(a.offsetLeft + a.offsetWidth / 2 - middle) < Math.abs(b.offsetLeft + b.offsetWidth / 2 - middle) ? a : b));
    if (near.dataset.city !== draft.city) update({ city: near.dataset.city as CityId });
  };

  /* ---- study time dial ---- */
  const time = draft.time || '60';
  const stop = TIMES.findIndex((t) => t.id === time);
  const turnDial = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    const angle = (Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180) / Math.PI;
    const near = DIAL_STOPS.reduce((best, a, i) => (Math.abs(a - angle) < Math.abs(DIAL_STOPS[best] - angle) ? i : best), 0);
    if (TIMES[near].id !== draft.time) update({ time: TIMES[near].id });
  };

  /* ---- mini test ---- */
  const answers = draft.quiz || [];
  const [qi, setQi] = useState(Math.min(answers.length, 2));
  const [more, setMore] = useState(false);
  const q = exam.quiz[qi];
  const answer = answers[qi];
  // The explanation slides up over the card, so bring the right answer back into view on small phones.
  useEffect(() => {
    if (step === 'quiz' && answer !== undefined) document.querySelector('.fl-opt.is-ok')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [step, answer, qi]);
  const nextQuestion = () => {
    setMore(false);
    if (qi < 2) setQi(qi + 1);
    else next();
  };

  /* ---- phone and saving ---- */
  const country = COUNTRY_BY_ISO[draft.iso || ''] || COUNTRY_BY_ISO[guessIsoFromTimezone(currency.code)] || COUNTRY_BY_ISO.IT;
  const phoneDigits = (raw: string) => {
    const c = country;
    let d = raw.replace(/\D/g, '');
    if (/^\s*(\+|00)/.test(raw)) d = d.replace(/^00/, '').replace(new RegExp(`^${c.dial}`), '');
    // Pasted with the country code but no plus.
    else if (d.startsWith(c.dial) && c.lens.includes(d.length - c.dial.length) && d.length > Math.max(...c.lens)) d = d.slice(c.dial.length);
    if (c.np && d.startsWith(c.np) && (c.np === '0' || d.length > Math.max(...c.lens))) d = d.slice(c.np.length);
    return d.slice(0, Math.max(...c.lens));
  };
  const phoneLen = (draft.phone || '').length;
  const phoneOk = country.lens.includes(phoneLen);
  const contactOk = phoneOk && nameOk(draft.name || '');
  const [left, setLeft] = useState({ name: false, phone: false });
  // The button stays off until both are right, so the screen always says what is missing.
  const nameBad = !nameOk(draft.name || '') && (left.name || phoneOk);
  const phoneBad = !phoneOk && left.phone;
  const [busy, setBusy] = useState(false);

  const saveProfile = async () => {
    const name = (draft.name || '').trim();
    if (!contactOk) return;
    // Students from before phone numbers were asked for keep the exam and study plan they already have.
    const onlyPhone = !draft.time && Boolean(profile?.selected_exam && profile?.study_hours);
    setBusy(true);
    try {
      const { first, last } = splitName(name);
      const slug = picked?.slug || profile?.selected_exam || exam.slug;
      const targetScore = slug.includes('imat') ? 50 : 35;
      const base = {
        ...(!onlyPhone && { selected_exam: slug, target_score: targetScore, study_hours: TIMES[stop].bucket }),
        first_name: first, last_name: last || null, display_name: name, phone_number: `+${country.dial}${draft.phone}`,
      };
      // Usernames are made up here and can be changed in settings, so a clash just means trying another.
      let error: any;
      for (let attempt = 0; attempt < 4; attempt++) {
        ({ error } = await supabase.from('profiles').update({ ...base, username: profile?.username || suggestUsername(name) } as any).eq('id', user.id));
        if (!(error?.code === '23505' && /username/i.test(`${error.message} ${error.details}`) && !profile?.username)) break;
      }
      if (error) throw error;
      track('profile_complete', { iso: country.iso });
      update({ exam: slug, iso: country.iso });
      if (onlyPhone) return go(showPlans ? 'plan' : 'takeoff');

      const studyPlan = {
        exam: exam.studyPlanSlug, examDate: plan.examDate.toISOString().split('T')[0], hoursPerDay: Number((plan.mins / 60).toFixed(1)), targetScore,
        subjectLevels: plannerLevels(plan.missed),
        createdAt: new Date().toISOString(), city: draft.city && draft.city !== 'unsure' ? cityName(draft.city) : undefined, focus: plan.focus, minutesPerDay: plan.mins,
      };
      localStorage.setItem('activeExamId', slug);
      localStorage.setItem(`study_plan_${slug}_${user.id}`, JSON.stringify(studyPlan));
      // Not every database has this column yet. The copy above is what the planner reads.
      await (supabase as any).from('profiles').update({ study_plan_config: studyPlan }).eq('id', user.id).then(undefined, () => undefined);

      go('building');
    } catch (err: any) {
      toast.error('We couldn’t save your details', { description: err?.message || 'Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  };

  /* ---- drawing up the plan ---- */
  const [built, setBuilt] = useState(0);
  useEffect(() => {
    if (step !== 'building') return;
    const started = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const p = Math.min(1, (now - started) / 3200);
      setBuilt(Math.round((1 - Math.pow(1 - p, 2)) * 100));
      if (p < 1) frame = requestAnimationFrame(tick);
    });
    const done = window.setTimeout(() => next('building'), 3700);
    return () => { cancelAnimationFrame(frame); clearTimeout(done); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  /* ---- plan and take-off ---- */
  // The guard would send a finished student home while the next page is still loading, so the mark goes last.
  const finished = useRef(false);
  useEffect(() => () => { if (finished.current) sessionStorage.removeItem(IN_PROGRESS); }, []);

  const [choice, setChoice] = useState<PlanChoice>('global');
  const [bill, setBill] = useState<Bill>(plan.weeks <= 4 ? 'monthly' : 'quarterly');
  const cycle = offers.global[bill];
  const pickClass = (id: PlanChoice) => (e: React.MouseEvent<HTMLElement>) => {
    setChoice(id);
    e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };

  const settled = useRef(false);
  /** Puts a student without a plan on free Explorer. Returns false when that failed and they need one. */
  const settleOnExplorer = async () => {
    const current = lower(profile?.selected_plan || '');
    if (settled.current || paid || !['', 'initiate', 'free'].includes(current)) return true;
    const { error } = await (supabase as any).rpc('switch_to_explorer_plan');
    settled.current = !error;
    if (error) console.warn('switch_to_explorer_plan failed:', error.message || error);
    return !error || Boolean(current);
  };
  const failed = () => toast.error('We couldn’t start your free plan', { description: 'Check your connection and try again.' });

  const continueFree = async () => {
    setBusy(true);
    track('continue_free', { exam: draft.exam });
    const ok = await settleOnExplorer().catch(() => false);
    setBusy(false);
    if (ok) go('takeoff');
    else failed();
  };

  const section = sectionFor(plan.focus, allExams?.[exam.slug]?.sections as any);
  const firstCount = paid ? 10 : PRACTICE_DAILY_LIMIT;
  const takeOff = async () => {
    setBusy(true);
    try {
      if (!(await settleOnExplorer())) return failed();
      await setActiveExam(exam.slug);
      await refreshProfile();
      finished.current = true;
      clearDraft(user.id);
      track('onboarding_complete', { paid });
      const waiting = sessionStorage.getItem('post_login_redirect');
      const download = sessionStorage.getItem('pending_resource_download');
      const root = isMobileView ? '/mobile' : '';
      if (waiting) {
        sessionStorage.removeItem('post_login_redirect');
        navigate(waiting);
      } else if (download) navigate(`/resources/${download}`);
      else {
        // Home goes underneath, so "back" from the first session lands there and not in setup.
        navigate(`${root}/dashboard`, { replace: true });
        navigate(section ? `${root}/start-test?subject=${encodeURIComponent(section)}&count=${firstCount}` : `${root}/practice`);
      }
    } catch {
      failed();
    } finally {
      setBusy(false);
    }
  };

  if (guest && user) return <Navigate to={isMobileView ? '/mobile/onboarding' : '/onboarding'} replace />;

  const voloTop = (mood: 'wow' | 'grin', wing = ORANGE) => <Art className="fl-volo-tr" box="0 0 166 120" fit="xMidYMid meet" svg={`<g class="fl-float">${volo({ x: 86, y: 62, s: 0.5, r: 8, mood, look: [-3, 3], wing })}</g>`} />;

  return (
    <>
      <Stage bg={bg} ink={ink} name={step}>
        {step === 'welcome' && (
          <>
            <Art svg={WELCOME} fit="xMidYMax slice" />
            <img className="fl-logo" src="/logo.webp" alt="ItaloStudy" />
            <div className="fl-foot">
              <Title>Italy is one exam away</Title>
              <Cta tone="sun" onClick={() => go(draft.exam ? firstOpenStep(draft) : 'exam')}>{draft.exam ? 'Finish my boarding pass' : 'Get my boarding pass'}</Cta>
              <button type="button" className="fl-link" onClick={() => navigate('/auth')}>I already have an account</button>
            </div>
          </>
        )}

        {step === 'exam' && (
          <>
            <Art svg={`<circle cx="330" cy="150" r="120" fill="#d7c4fd"/>`} fit="xMaxYMin slice" />
            {voloTop('wow')}{top}
            <div className="fl-body fl-with-volo">
              <Title>Which exam is your ticket?</Title>
              <div className="fl-tickets" role="radiogroup" aria-label="Your exam">
                {!exams.length && [0, 1, 2].map((i) => <div key={i} className="fl-ticket is-wait" />)}
                {exams.map((e, i) => (
                  <button key={e.slug} type="button" role="radio" aria-checked={e.slug === draft.exam} className={`fl-ticket ${e.name.length > 9 ? 'is-long' : ''}`} style={{ background: TICKET_COLORS[i % TICKET_COLORS.length] }}
                    onClick={() => { if (e.slug !== draft.exam) { update({ exam: e.slug, quiz: [], date: undefined, city: undefined }); setQi(0); } }}>
                    <span><b>{e.name}</b><small>{e.subtitle}</small></span>
                    <span><i>{e.slug === draft.exam && <Tick size={27} color={SUN} />}</i></span>
                  </button>
                ))}
              </div>
            </div>
            <div className="fl-foot"><Cta disabled={!picked} onClick={() => { if (onlyTurin) update({ city: 'torino' }); next(); }}>{picked ? `Board with ${picked.name.split(' (')[0]}` : 'Pick your exam'}</Cta></div>
          </>
        )}

        {step === 'city' && (
          <>
            {top}
            <div className="fl-body">
              <Title>Where do you want to land?</Title>
              <div className="fl-posters" ref={posters} onScroll={onPosterScroll} role="radiogroup" aria-label="City">
                {CITIES.map((c) => (
                  <button key={c.id} type="button" role="radio" aria-checked={c.id === city} data-city={c.id} className="fl-poster" style={{ '--tilt': TILT[c.id] } as React.CSSProperties} onClick={() => showPoster(c.id)}>
                    <span style={{ background: POSTERS[c.id].bg }}><Art className="" box="0 0 260 384" svg={POSTERS[c.id].art} /><b style={c.id === 'unsure' ? { fontSize: 'calc(var(--pw)*.17)' } : undefined}>{c.name}</b></span>
                    {c.id === city && <i><Tick size={32} color={INK} /></i>}
                  </button>
                ))}
              </div>
              <div className="fl-dots" aria-hidden="true">{CITIES.map((c) => <i key={c.id} className={c.id === city ? 'on' : ''} />)}</div>
              <p className="fl-course">{city === 'unsure' ? 'Pick a city any time later' : examKeyFromSlug(exam.slug) === 'imat' ? 'Medicine and Surgery' : `Your goal with ${exam.name.split(' (')[0]}`}</p>
            </div>
            <div className="fl-foot"><Cta tone="sun" onClick={() => { update({ city }); next(); }}>{CITIES.find((c) => c.id === city)!.cta}</Cta></div>
          </>
        )}

        {step === 'when' && (
          <>
            {top}
            <div className="fl-body">
              <Title sub="Pick your exam month. You can change it later.">When do you take off?</Title>
              <div className="fl-board" aria-live="polite">
                <div className="fl-flaps" aria-hidden="true">{flaps.map((c, i) => <span key={`${c}${i}${date}`} className="fl-flap">{c}</span>)}<u />{years.map((c, i) => <span key={`${c}${i}y`} className="fl-flap is-year">{c}</span>)}</div>
                <p>{boardWeeks ? <><b>{boardWeeks} {boardWeeks === 1 ? 'week' : 'weeks'}</b> {date === 'tbd' ? 'to start with' : 'to get exam‑ready'}</> : 'Your countdown starts here'}</p>
              </div>
              <div className="fl-months" role="radiogroup" aria-label="Exam month">
                {[...months.map((m) => ({ key: m.key, label: m.label, note: `${m.weeks} ${m.weeks === 1 ? 'week' : 'weeks'}` })), { key: 'tbd', label: 'Not sure yet', note: 'Plan for 12 weeks' }].map((m) => (
                  <button key={m.key} ref={m.key === date ? monthRef : undefined} type="button" role="radio" aria-checked={m.key === date} className="fl-month" onClick={() => update({ date: m.key })}>
                    <b>{m.label}</b><span>{m.note}</span>{m.key === date && <Tick size={20} />}
                  </button>
                ))}
              </div>
            </div>
            <div className="fl-foot"><Cta tone="sun" disabled={!date} onClick={() => { update({ date }); next(); }}>{date === 'tbd' ? 'Plan 12 weeks for now' : date ? 'Set my date' : 'Pick a month'}</Cta></div>
          </>
        )}

        {step === 'level' && (
          <>
            <Art svg={`<path d="M0 380 H390 V844 H0Z" fill="#cdeaff"/><path d="M0 566 H390 V844 H0Z" fill="#e9f6ff"/>${cloud(236, 288, 0.8)}${cloud(318, 346, 0.6, '#fff', 0.9)}<path d="M0 720 Q90 668 200 700 T390 676 V844 H0Z" fill="#46b56b"/><path d="M0 748 Q140 706 390 738 V844 H0Z" fill="#2c8f55"/><path d="M196 844 L278 716 L294 716 L390 844Z" fill="#3b2a63"/><path d="M286 724 v10 M287 746 v14 M290 774 v20" stroke="#fff" stroke-width="4"/>`} />
            {top}
            <div className="fl-body">
              <Title>How high are you flying today?</Title>
              <div className="fl-alts" role="radiogroup" aria-label="Your level">
                {LEVELS.map((l) => (
                  <button key={l.id} type="button" role="radio" aria-checked={l.id === draft.level} className="fl-alt" onClick={() => update({ level: l.id })}>
                    <b>{l.title}</b><span>{l.text}</span>{l.id === draft.level && <em><Tick color={SUN} />This is me</em>}
                  </button>
                ))}
                <div className="fl-climber" style={{ transform: `translateY(${LEVELS.findIndex((l) => l.id === (draft.level || 'start')) * 100}%)` }}>
                  <Art className="" box="0 0 142 110" fit="xMidYMid meet" svg={volo({ x: 71, y: 58, s: 0.52, r: draft.level && draft.level !== 'start' ? -12 : 0, mood: draft.level === 'ready' ? 'grin' : 'happy', look: [1, -3] })} />
                </div>
              </div>
            </div>
            <div className="fl-foot"><Cta disabled={!draft.level} onClick={() => next()}>{LEVELS.find((l) => l.id === draft.level)?.cta || 'Pick your height'}</Cta></div>
          </>
        )}

        {step === 'worry' && (
          <>
            <Art svg={`<circle cx="195" cy="500" r="290" fill="#ffdd6b"/><rect y="700" width="390" height="144" fill="#f5b91f"/>`} />
            {top}
            <div className="fl-body">
              <Title sub="Pick the heaviest bag. We’ll unpack it first.">What’s weighing you down?</Title>
              <div className="fl-bags" role="radiogroup" aria-label="Your biggest worry">
                {WORRIES.map((w) => (
                  <button key={w.id} type="button" role="radio" aria-checked={w.id === draft.worry} className="fl-bag" onClick={() => update({ worry: w.id })}>
                    <span style={{ '--c': w.color } as React.CSSProperties}>{w.text}</span>{w.id === draft.worry && <i><Tick size={24} color={SUN} /></i>}
                  </button>
                ))}
              </div>
            </div>
            <div className="fl-foot"><Cta disabled={!draft.worry} onClick={() => next()}>{draft.worry ? 'Unpack this one first' : 'Pick a bag'}</Cta></div>
          </>
        )}

        {step === 'proof' && (
          <>
            <Art svg={`<path d="M0 560 Q195 610 390 560 V844 H0Z" fill="#5521c9"/>`} />
            {top}
            <div className="fl-body">
              <div className="fl-title"><h1 className="fl-count">{ONBOARDING_CONFIG.students}</h1><p>students already on board</p></div>
              <div className="fl-cabin" aria-hidden="true">
                {FACES.map((f, i) => <div key={i} className="fl-window"><div>{f ? <Art className="" box="0 0 100 120" svg={face(f)} /> : <Art className="" box="0 0 84 120" svg={cloud(-10, 84, 0.7) + volo({ x: 46, y: 62, s: 0.36, r: -8, mood: 'grin' })} />}</div></div>)}
              </div>
              <div className="fl-review">
                <div><span className="fl-stars" aria-hidden="true">{[100, 100, 100, 100, 50].map((v, i) => <i key={i} style={{ background: `linear-gradient(90deg,#00b67a ${v}%,#dcdce6 0)` }}><svg width="17" height="17" viewBox="0 0 24 24" fill="#fff"><path d="M12 2l3 6.8 7.3.7-5.5 4.9 1.6 7.2L12 17.8l-6.4 3.8 1.6-7.2L1.7 9.5 9 8.8z" /></svg></i>)}</span>{ONBOARDING_CONFIG.rating} on Trustpilot</div>
                <q>Good for mock test and prep.</q><small>Trustpilot review, April 2026</small>
              </div>
            </div>
            <div className="fl-foot"><Cta tone="sun" onClick={() => next()}>Join them</Cta></div>
          </>
        )}

        {step === 'time' && (
          <>
            {top}
            <div className="fl-body">
              <Title>How long can you fly each day?</Title>
              <div className="fl-dial">
                <svg viewBox="0 0 372 372" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); turnDial(e); }} onPointerMove={turnDial} aria-hidden="true">
                  <circle cx="186" cy="186" r="186" fill="#ffc6dc" /><circle cx="186" cy="186" r="160" fill="#fff" />
                  <g fill="none" strokeWidth="30" strokeLinecap="round" transform="rotate(150 186 186)">
                    <circle cx="186" cy="186" r="132" stroke="#f0e6f4" pathLength="360" strokeDasharray="240 360" />
                    <circle cx="186" cy="186" r="132" stroke={VIOLET} pathLength="360" strokeDasharray={`${Math.max(0.1, DIAL_STOPS[stop] + 120)} 360`} style={{ transition: 'stroke-dasharray .45s' }} />
                  </g>
                  {Array.from({ length: 25 }, (_, i) => i * 10 - 120).map((a) => <path key={a} d={`M186 86 v${a % 40 === 0 ? 14 : 8}`} transform={`rotate(${a} 186 186)`} stroke={INK} strokeOpacity={a <= DIAL_STOPS[stop] ? 0.9 : 0.25} strokeWidth={a % 40 === 0 ? 4 : 3} strokeLinecap="round" />)}
                  {DIAL_STOPS.map((a) => <circle key={a} cx="186" cy="54" r="6" transform={`rotate(${a} 186 186)`} fill={a < DIAL_STOPS[stop] ? '#fff' : INK} opacity={a < DIAL_STOPS[stop] ? 1 : 0.35} />)}
                  <g style={{ transform: `rotate(${DIAL_STOPS[stop]}deg)`, transformOrigin: '186px 186px', transition: 'transform .45s' }}>
                    <g style={{ transform: `rotate(${-DIAL_STOPS[stop] * 0.7}deg)`, transformOrigin: '186px 50px', transition: 'transform .45s' }} dangerouslySetInnerHTML={{ __html: volo({ x: 186, y: 50, s: 0.42, mood: 'happy', look: [2, 0], scarf: false }) }} />
                  </g>
                </svg>
                <div><b>{TIMES[stop].label}</b><span>about {plan.perWeek}<br />questions a week</span></div>
              </div>
              <div className="fl-seg" role="radiogroup" aria-label="Study time a day">
                {TIMES.map((t) => <button key={t.id} type="button" role="radio" aria-checked={t.id === time} onClick={() => update({ time: t.id as TimeId })}>{t.label}</button>)}
              </div>
            </div>
            <div className="fl-foot"><Cta tone="violet" onClick={() => { update({ time }); next(); }}>I commit to {time === '180' ? '3+ hours' : TIMES[stop].long} a day</Cta></div>
          </>
        )}

        {step === 'quiz' && (
          <>
            <Art svg={`<circle cx="360" cy="110" r="130" fill="#5a27c8"/>`} fit="xMaxYMin slice" />
            {top}
            <div className="fl-qhead">
              <h1>{q.subject}</h1>
              {exam.quiz.map((x, i) => <span key={i} className={answers[i] === undefined ? (i === qi ? 'is-now' : '') : answers[i] === x.a ? 'is-ok' : 'is-no'} aria-label={`Question ${i + 1} of 3`}>{answers[i] === undefined ? i + 1 : answers[i] === x.a ? <Tick /> : '✕'}</span>)}
            </div>
            <div className="fl-qcard" key={qi} style={answer !== undefined ? { paddingBottom: 44 } : undefined}>
              <h2 id="fl-q">{q.q}</h2>
              <div className="fl-opts" role="group" aria-labelledby="fl-q">
                {q.opts.map((o, i) => {
                  const mark = answer === undefined ? '' : i === q.a ? 'is-ok' : i === answer ? 'is-no' : '';
                  return (
                    <button key={o} type="button" className={`fl-opt ${mark}`} disabled={answer !== undefined} onClick={() => { const quiz = [...answers]; quiz[qi] = i; update({ quiz }); track('quiz_answer', { q: qi + 1, correct: i === q.a }); }}>
                      <i>{'ABCD'[i]}</i><span>{o}</span>{mark === 'is-ok' && <Tick size={24} color={GREEN} />}
                    </button>
                  );
                })}
              </div>
            </div>
            {answer !== undefined && (
              <div className={`fl-sheet ${answer === q.a ? 'is-ok' : 'is-no'}`} role="status">
                <div>
                  <div>
                    <h2>{answer === q.a ? 'Nailed it!' : 'Not quite'}</h2>
                    <p>{more ? q.rest : q.first}</p>
                    <button type="button" className="fl-more" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Show the full steps'}</button>
                  </div>
                  {!more && (/chromatids/.test(q.q)
                    ? <Art className="" box="0 0 164 108" fit="xMidYMid meet" svg={CHROMATIDS} />
                    : <Art className="" box="0 0 164 108" fit="xMidYMid meet" svg={volo({ x: 84, y: 56, s: 0.56, r: answer === q.a ? -8 : 5, mood: answer === q.a ? 'grin' : 'hmm', wing: SUN })} />)}
                </div>
                <Cta tone="white" onClick={nextQuestion}>{qi < 2 ? 'Next question' : 'See my result'}</Cta>
              </div>
            )}
          </>
        )}

        {step === 'score' && (
          <>
            <Art svg={`<circle cx="195" cy="330" r="240" fill="#ff9159"/><circle cx="195" cy="330" r="160" fill="#ffa979"/>${plan.score > 1 ? CONFETTI : ''}`} />
            {top}
            <div className="fl-body">
              <Art className="fl-score-volo" box="0 0 240 170" fit="xMidYMid meet" svg={`<g class="fl-float">${volo({ x: 120, y: 92, s: 0.82, r: -4, mood: plan.score > 1 ? 'grin' : 'happy' })}</g>`} />
              <div className="fl-score-num">{plan.score}<small> of 3</small></div>
              <Title>{SCORES[plan.score]}</Title>
              <div className="fl-results">
                {exam.quiz.map((x, i) => {
                  const ok = answers[i] === x.a;
                  return (
                    <div key={x.q}>
                      <i style={{ background: ok ? GREEN : SUN }}>{ok ? <Tick size={20} color="#fff" /> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5.500 11.500L12 5l6.500 6.500" /></svg>}</i>
                      <b>{x.subject}</b><span style={{ color: ok ? '#0b7657' : '#8a4b00' }}>{ok ? 'Correct' : 'Room to climb'}</span>
                    </div>
                  );
                })}
              </div>
              <p className="fl-hint">Three questions is only a first hint, so your plan starts with {lower(plan.focus)} and keeps checking.</p>
            </div>
            <div className="fl-foot"><Cta onClick={() => next()}>{plan.missed.length ? 'See what to fix first' : 'Print my boarding pass'}</Cta></div>
          </>
        )}

        {step === 'account' && (
          <AccountStep name={draft.name || ''} onName={(name) => update({ name })} topBar={top} track={track}
            pass={{ to, when: plan.dateLabel, exam: exam.name.split(' (')[0], daily: TIMES[stop].label, focus: plan.focus.split(' ')[0] }} />
        )}

        {step === 'contact' && (
          <>
            <Art svg={cloud(300, 590, 0.8) + cloud(-40, 540, 0.7, '#fff', 0.7)} />
            {top}
            <div className="fl-body">
              <Title sub="Every account needs a name and a phone number.">Last check before printing</Title>
              <div className="fl-printer"><div><BoardingPass to={to} when={plan.dateLabel}>
                <label className="fl-label" htmlFor="fl-name">Passenger</label>
                <input id="fl-name" className={`fl-field ${nameBad ? 'is-bad' : ''}`} placeholder="Your full name" autoComplete="name" maxLength={60} value={draft.name || ''} onChange={(e) => update({ name: e.target.value })} onBlur={() => setLeft((l) => ({ ...l, name: true }))} />
                {nameBad && <p className="fl-err" role="alert">Enter your name, using letters only.</p>}
                <label className="fl-label" htmlFor="fl-phone">Phone number</label>
                <div className={`fl-phone ${phoneBad ? 'is-bad' : ''}`}>
                  <label>+{country.dial}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg>
                    <select aria-label="Country code" value={country.iso} onChange={(e) => update({ iso: e.target.value })}>
                      {ONBOARDING_COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{c.name} (+{c.dial})</option>)}
                    </select>
                  </label>
                  <input id="fl-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={country.ex} value={draft.phone || ''} onChange={(e) => update({ phone: phoneDigits(e.target.value) })} onBlur={() => setLeft((l) => ({ ...l, phone: true }))} aria-describedby="fl-phone-note" aria-invalid={phoneBad || undefined} />
                  {phoneOk && <svg className="fl-phone-ok" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l5 5L19 7" /></svg>}
                </div>
                <p id="fl-phone-note" className={`fl-phone-note ${phoneBad ? 'is-bad' : ''}`} role="status">
                  {phoneOk ? 'That number is complete.'
                    : phoneLen ? `${phoneLen} of ${lensText(country.lens)} digits`
                    : `${country.name} mobile numbers have ${lensText(country.lens)} digits after +${country.dial}.`}
                </p>
              </BoardingPass></div></div>
            </div>
            <div className="fl-foot"><Cta busy={busy} disabled={!contactOk} onClick={saveProfile}>Print my pass</Cta></div>
          </>
        )}

        {step === 'building' && (
          <>
            <Art svg={NIGHT} />
            <div className="fl-body" role="status">
              <div className="fl-ring">
                <svg viewBox="0 0 290 290" aria-hidden="true">
                  <circle cx="145" cy="145" r="132" fill="none" stroke="#ffffff22" strokeWidth="12" /><circle cx="145" cy="145" r="132" fill="none" stroke={SUN} strokeWidth="12" strokeLinecap="round" pathLength="100" strokeDasharray={`${built} 200`} transform="rotate(-90 145 145)" />
                  <g transform={`rotate(${built * 3.6} 145 145)`}><g transform={`rotate(${-built * 3.6 - 6} 145 13)`} dangerouslySetInnerHTML={{ __html: volo({ x: 145, y: 13, s: 0.42, mood: built > 95 ? 'grin' : 'calm', look: [2, -2] }) }} /></g>
                </svg>
                <b>{built}%</b>
              </div>
              <Title>Plotting your route</Title>
              <div>
                {([[30, `${plan.weeks} weeks mapped out`], [62, `${plan.focus} moved first`], [94, `${plan.mocks} mock exams placed`]] as [number, string][]).map(([at, text], i, all) => (
                  <div key={text} className={`fl-todo ${built >= at ? 'is-done' : i > 0 && built < all[i - 1][0] ? 'is-next' : ''}`}><i>{built >= at && <Tick color="#fff" />}</i>{text}</div>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 'pass' && (
          <>
            <Art svg={`<circle cx="340" cy="70" r="150" fill="#7a3ff0"/>`} fit="xMaxYMin slice" />
            <Art className="fl-volo-tr is-pass" box="0 0 166 120" fit="xMidYMid meet" svg={`<g class="fl-float">${volo({ x: 92, y: 62, s: 0.44, r: 10, mood: 'grin', look: [-3, 2] })}</g>`} />
            <div className="fl-body">
              <Title>{firstName}, you’re cleared to fly</Title>
              <BoardingPass to={to} when={plan.dateLabel}>
                <div className="fl-cells"><Cell label="Passenger">{firstName}</Cell><Cell label="Exam">{exam.name.split(' (')[0]}</Cell><Cell label="Daily">{TIMES[stop].label}</Cell></div>
                <div className="fl-stub"><div>{[[plan.weeks, 'weeks to go'], [plan.perWeek, 'questions a week'], [plan.mocks, 'full mocks']].map(([n, t]) => <div key={t}><b>{n}</b><span>{t}</span></div>)}</div><Barcode /></div>
              </BoardingPass>
              <ol className="fl-stops">
                {routeStops(draft, exam, plan).map((s, i) => <li key={s.title} style={{ '--c': [SUN, ORANGE, '#4fe0b0'][i] } as React.CSSProperties}><div><b>{s.title}</b><span>{s.when}</span></div><p>{s.text}</p></li>)}
              </ol>
            </div>
            <div className="fl-foot"><Cta tone="sun" onClick={() => next()}>{showPlans ? 'Choose how I fly' : 'Go to my first session'}</Cta></div>
          </>
        )}

        {step === 'plan' && (
          <>
            <Art svg={`<circle cx="338" cy="96" r="120" fill="#d9c7fd"/>`} fit="xMaxYMin slice" />
            <Art className="fl-volo-tr is-pass" box="0 0 166 120" fit="xMidYMid meet" svg={`<g class="fl-float">${volo({ x: 92, y: 62, s: 0.44, r: 8, mood: 'grin', look: [-3, 2], wing: choice === 'plus' ? GOLD : ORANGE })}</g>`} />
            <div className="fl-body">
              <Title>Choose your class</Title>
              <div className={`fl-class is-global ${choice === 'global' ? 'is-on' : ''}`} onClick={pickClass('global')}>
                <div className="fl-class-in">
                  <button type="button" className="fl-class-head" aria-pressed={choice === 'global'}><Radio on={choice === 'global'} color="#fff" tick={VIOLET} /><b>{offers.global.name}</b><em>Popular</em></button>
                  <ul className="fl-perks">{['Unlimited questions and full mocks', 'Step‑by‑step explanations'].map((t) => <li key={t}><Tick />{t}</li>)}</ul>
                  <div className="fl-tear" />
                  <div className="fl-bills" role="radiogroup" aria-label="How often you pay">
                    {(['quarterly', 'monthly'] as Bill[]).map((b) => (
                      <button key={b} type="button" role="radio" aria-checked={b === bill} onClick={() => { setBill(b); track('plan_toggle', { plan: b }); }}>
                        <span>{b === 'quarterly' ? '3 months' : 'Monthly'}</span><b>{offers.global[b].perMonth}/month</b>{b === 'quarterly' && offers.global.save > 0 && <i>Save {offers.global.save}%</i>}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {offers.plus && (
                <div className={`fl-class is-plus ${choice === 'plus' ? 'is-on' : ''}`} onClick={pickClass('plus')}>
                  <div className="fl-class-in">
                    <button type="button" className="fl-class-head" aria-pressed={choice === 'plus'}><Radio on={choice === 'plus'} color={GOLD} tick={INK} /><b>{offers.plus.name}</b></button>
                    <ul className="fl-perks">{offers.plus.perks.map((t) => <li key={t}><Tick />{t}</li>)}</ul>
                    <div className="fl-tear" />
                    <div className="fl-once"><div>{offers.plus.length}<small>{offers.plus.renews ? 'Renews automatically' : 'No renewal'}</small></div><div><b>{offers.plus.total}</b>{!offers.plus.renews && ' once'}</div></div>
                  </div>
                </div>
              )}
            </div>
            <div className="fl-foot">
              <Cta tone={choice === 'plus' ? 'gold' : 'ink'} disabled={busy || !config} onClick={() => { track('checkout_click', { plan: choice === 'plus' ? 'global_plus' : bill, exam: draft.exam, source: 'onboarding' }); openCheckout(choice, bill); }}>
                {choice === 'plus' && offers.plus ? `Get ${offers.plus.name} for ${offers.plus.total}` : `Get ${offers.global.name} for ${cycle.total}`}
              </Cta>
              <p className="fl-fine">{choice === 'plus' && offers.plus ? (offers.plus.renews ? 'Cancel anytime.' : 'One payment. It never renews by itself.') : `${cycle.total} today, then every ${bill === 'quarterly' ? '3 months' : 'month'}. Cancel anytime.`}</p>
              <button type="button" className="fl-free" disabled={busy} onClick={continueFree}><b>Continue for free</b>Explorer plan: {PRACTICE_DAILY_LIMIT} questions a day, {MOCK_TOTAL_LIMIT} mock</button>
            </div>
          </>
        )}

        {step === 'takeoff' && (
          <>
            <Art svg={RUNWAY} fit="xMidYMid slice" />
            <div className="fl-body">
              <Title sub={plan.decided ? `${to === 'Italy' ? 'Exam day' : to} is ${plan.weeks} ${plan.weeks === 1 ? 'week' : 'weeks'} away. Day 1 starts now.` : 'Day 1 starts now.'}><span className="whitespace-nowrap">Wheels up{firstName && ','}</span> {firstName}!</Title>
              <div className="fl-first">
                <div><span>Your first session</span><b>{Math.round(firstCount * 1.5)} min</b></div>
                <h2>{firstCount} {lower(plan.focus)} questions</h2>
                <Week marks={Array.from({ length: 7 }, (_, i) => (i === (new Date().getDay() + 6) % 7 ? 'today' : ''))} today={<Plane size={21} turn={-30} />} />
              </div>
            </div>
            <div className="fl-foot"><Cta tone="sun" busy={busy} onClick={takeOff}>Take off</Cta></div>
          </>
        )}
      </Stage>
      {checkoutModal}
    </>
  );
}
