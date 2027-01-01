import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
import { toast } from 'sonner';
import { MOCK_TOTAL_LIMIT, PRACTICE_DAILY_LIMIT } from '@/hooks/usePlanAccess';
import { useCurrency } from '@/hooks/useCurrency';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { PLAY_BILLING, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Setup } from '@/app-ui/start';
import {
  COUNTRY_BY_ISO, ONBOARDING_CONFIG, ONBOARDING_COUNTRIES, examKeyFromSlug, guessIsoFromTimezone, resolveOnboardingExam,
} from '@/components/flight/onboardingData';
import AccountStep from './AccountStep';
import {
  CITIES, CityId, Draft, StepId, TIMES, buildPlan, cityName, clearDraft, examBefore, firstOpenStep, hasActivePaidPlan,
  loadDraft, monthOptions, nameOk, plannerLevels, routeStops, saveDraft, sectionFor, splitName, suggestUsername, suggestedDate,
} from './flightPlan';
import { loadPlayPrices, usePlayPrices } from '@/lib/playBilling';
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

const lower = (s: string) => s.toLowerCase();
const lensText = (lens: number[]) => lens.length < 3 ? lens.join(' or ') : `${lens[0]} to ${lens[lens.length - 1]}`;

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
  const { openCheckout, checkoutModal } = usePlanCheckout(offers, () => go('takeoff'));
  const { items: playPrices } = usePlayPrices();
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
  const showPlans = config?.plans?.find((p) => p.id === 'global')?.isVisible !== false && (PURCHASES_ENABLED || (PLAY_BILLING && Boolean(playPrices.monthly && playPrices.quarterly))) && !paid;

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
    loadExams();
    loadPlayPrices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => track('onboarding_step_view', { step }), [step]);

  /* ---- exam and plan ---- */
  // Only exams that are live in the admin panel can be picked, so there is no built-in list to fall back on.
  const [examsAre, setExamsAre] = useState<'loading' | 'here' | 'failed'>('loading');
  const loadExams = useCallback(async () => {
    setExamsAre('loading');
    // The request goes on after this, and its exams still show when they arrive.
    const late = window.setTimeout(() => setExamsAre((now) => (now === 'loading' ? 'failed' : now)), 6000);
    const list = await refreshExams();
    clearTimeout(late);
    setExamsAre(Object.keys(list).length ? 'here' : 'failed');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const exams = useMemo(() => {
    const live = Object.values(allExams || {}).filter((e) => e.isLive !== false && !e.isSoon);
    const rank = (id: string) => ['cent-s', 'imat', 'til-i'].findIndex((k) => id.includes(k)) >>> 0;
    return live.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name)).map(resolveOnboardingExam);
  }, [allExams]);
  const picked = exams.find((e) => e.slug === draft.exam);
  const exam = picked || examBefore(draft.exam) || exams[0] || examBefore('cent-s-prep')!;
  const plan = useMemo(() => buildPlan(draft, exam), [draft, exam]);
  const months = useMemo(() => monthOptions(), []);
  const to = cityName(draft.city);
  const onlyTurin = examKeyFromSlug(exam.slug) === 'tili';
  const firstName = splitName(draft.name || '').first;

  // An exam that was picked before and isn't live any more has to be picked again.
  useEffect(() => {
    const over = draft.exam && examsAre === 'here' && exams.length > 0 && !picked;
    if (!over || profile?.study_hours || ORDER.indexOf(step) >= ORDER.indexOf('building')) return;
    update({ exam: undefined, quiz: [], date: undefined, city: undefined });
    if (step !== 'welcome' && step !== 'exam') go('exam', true);
  }, [draft.exam, examsAre, exams, picked, profile?.study_hours, step, update, go]);

  /* ---- moving between steps ---- */
  const next = (from: StepId = step) => {
    const skip = (s: StepId) => (s === 'city' && onlyTurin) || (s === 'account' && !guest) || (s === 'plan' && !showPlans);
    let i = ORDER.indexOf(from) + 1;
    while (skip(ORDER[i])) i++;
    go(ORDER[i], from === 'building');
  };
  const pct = (ORDER.indexOf(step) / ORDER.indexOf('building')) * 100;

  /* ---- date: IMAT's usual month is offered first ---- */
  const date = draft.date || suggestedDate(picked?.slug, months);

  /* ---- city ---- */
  const city = draft.city || 'bologna';

  /* ---- study time ---- */
  const time = draft.time || '60';
  const stop = TIMES.findIndex((t) => t.id === time);

  /* ---- mini test ---- */
  const answers = draft.quiz || [];
  const [qi, setQi] = useState(Math.min(answers.length, 2));
  const [more, setMore] = useState(false);
  const q = exam.quiz[qi];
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
      if (exam.studyPlanSlug) localStorage.setItem(`study_plan_${slug}_${user.id}`, JSON.stringify(studyPlan));
      // Not every database has this column yet. The copy above is what the planner reads.
      if (exam.studyPlanSlug) await (supabase as any).from('profiles').update({ study_plan_config: studyPlan }).eq('id', user.id).then(undefined, () => undefined);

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

  const pickExam = (slug: string) => {
    if (slug === draft.exam) return;
    update({ exam: slug, quiz: [], date: undefined, city: undefined });
    setQi(0);
  };
  const begin = () => go(draft.exam ? firstOpenStep(draft) : 'exam');
  const afterExam = () => {
    if (onlyTurin) update({ city: 'torino' });
    next();
  };
  const afterCity = () => { update({ city }); next(); };
  const afterDate = () => { update({ date }); next(); };
  const afterTime = () => { update({ time }); next(); };
  const giveAnswer = (i: number) => {
    const quiz = [...answers];
    quiz[qi] = i;
    update({ quiz });
    track('quiz_answer', { q: qi + 1, correct: i === q.a });
  };
  const pickBill = (b: Bill) => { setBill(b); track('plan_toggle', { plan: b }); };
  const buy = () => {
    track('checkout_click', { plan: choice === 'plus' ? 'global_plus' : bill, exam: draft.exam, source: 'onboarding' });
    openCheckout(choice, bill);
  };

  const examName = exam.name.split(' (')[0];
  return (
    <>
      <Setup step={step} pct={pct} busy={busy} onBack={(location.state as any)?.step ? () => navigate(-1) : undefined} onNext={() => next()}
        resume={Boolean(draft.exam)} onStart={begin} onLogin={() => navigate('/auth?mode=login')}
        exams={exams.map((e) => ({ id: e.slug, label: e.name, sub: e.subtitle }))} examsFailed={examsAre === 'failed' || (examsAre === 'here' && !exams.length)} onExamsAgain={loadExams} exam={draft.exam} onExam={pickExam} afterExam={afterExam}
        cities={CITIES.map((c) => ({ id: c.id, label: c.id === 'unsure' ? 'Not sure yet' : c.name }))} city={city} onCity={(id) => update({ city: id as CityId })} afterCity={afterCity}
        months={months} date={date} onDate={(key) => update({ date: key })} afterDate={afterDate}
        level={draft.level} onLevel={(level) => update({ level })} worry={draft.worry} onWorry={(worry) => update({ worry })}
        students={ONBOARDING_CONFIG.students} rating={ONBOARDING_CONFIG.rating}
        times={TIMES.map((t) => ({ id: t.id, label: t.label }))} time={time} onTime={(t) => update({ time: t })} perWeek={plan.perWeek} afterTime={afterTime}
        quiz={exam.quiz} qi={qi} answers={answers} onAnswer={giveAnswer} more={more} setMore={setMore} onNextQuestion={nextQuestion} score={plan.score} focus={plan.focus}
        account={step === 'account' && <AccountStep name={draft.name || ''} onName={(name) => update({ name })} track={track} pct={pct} onBack={() => navigate(-1)} />}
        name={draft.name || ''} onName={(name) => update({ name })} nameBad={nameBad} onNameLeft={() => setLeft((l) => ({ ...l, name: true }))}
        countries={ONBOARDING_COUNTRIES} country={country} onCountry={(iso) => update({ iso })} phone={draft.phone || ''} onPhone={(raw) => update({ phone: phoneDigits(raw) })} phoneOk={phoneOk} phoneBad={phoneBad} onPhoneLeft={() => setLeft((l) => ({ ...l, phone: true }))}
        phoneNote={phoneOk ? 'That number is complete.' : phoneLen ? `${phoneLen} of ${lensText(country.lens)} digits` : `${country.name} mobile numbers have ${lensText(country.lens)} digits after +${country.dial}.`} contactOk={contactOk} onSave={saveProfile}
        built={built} done={[{ at: 30, text: `${plan.weeks} weeks planned` }, { at: 62, text: `${plan.focus} moved first` }, { at: 94, text: `${plan.mocks} mock exams placed` }]}
        firstName={firstName} where={[`${examName}${to === 'Italy' ? '' : ` in ${to}`}`, plan.decided && plan.dateLabel].filter(Boolean).join(', ')} weeks={plan.weeks} mocks={plan.mocks} stops={routeStops(draft, exam, plan)} toPlans={showPlans}
        offers={{ global: { ...offers.global[bill], name: offers.global.name, save: offers.global.save }, plus: offers.plus || null }} choice={choice} onChoice={setChoice} bill={bill} onBill={pickBill} canBuy={Boolean(config)} onBuy={buy} onFree={continueFree} free={`Explorer: ${PRACTICE_DAILY_LIMIT} questions a day, ${MOCK_TOTAL_LIMIT} mock`}
        first={{ count: firstCount, subject: plan.focus, minutes: Math.round(firstCount * 1.5) }} away={plan.decided ? `${to === 'Italy' ? 'Exam day' : to} is ${plan.weeks} ${plan.weeks === 1 ? 'week' : 'weeks'} away. Day 1 starts now.` : 'Day 1 starts now.'} onTakeOff={takeOff} />
      {checkoutModal}
    </>
  );
}
