import { ONBOARDING_EXAMS, examKeyFromSlug, type OnboardingExamConfig } from '@/components/flight/onboardingData';

export type StepId =
  | 'welcome' | 'exam' | 'city' | 'when' | 'level' | 'worry' | 'proof' | 'time' | 'quiz' | 'score'
  | 'account' | 'contact' | 'building' | 'pass' | 'plan' | 'takeoff';
export type CityId = 'milano' | 'bologna' | 'roma' | 'torino' | 'napoli' | 'unsure';
export type LevelId = 'start' | 'some' | 'ready';
export type WorryId = 'subjects' | 'nerves' | 'clock' | 'habit' | 'where';
export type TimeId = '30' | '60' | '120' | '180';

/** What a student has answered so far. Kept in localStorage so signing up, or a reload, never loses it. */
export interface Draft {
  exam?: string;
  city?: CityId;
  /** 'YYYY-MM', or 'tbd' when the student doesn't know yet */
  date?: string;
  level?: LevelId;
  worry?: WorryId;
  time?: TimeId;
  quiz?: number[];
  name?: string;
  iso?: string;
  phone?: string;
}

export const CITIES: { id: CityId; name: string; cta: string }[] = [
  { id: 'milano', name: 'Milano', cta: 'Land in Milano' },
  { id: 'bologna', name: 'Bologna', cta: 'Land in Bologna' },
  { id: 'roma', name: 'Roma', cta: 'Land in Roma' },
  { id: 'torino', name: 'Torino', cta: 'Land in Torino' },
  { id: 'napoli', name: 'Napoli', cta: 'Land in Napoli' },
  { id: 'unsure', name: 'Not sure', cta: 'I’ll decide later' },
];
export const cityName = (id?: string) => CITIES.find((c) => c.id === id && c.id !== 'unsure')?.name || 'Italy';

export const TIMES: { id: TimeId; label: string; long: string; bucket: string }[] = [
  { id: '30', label: '30 min', long: '30 minutes', bucket: '5-10' },
  { id: '60', label: '1 hour', long: '1 hour', bucket: '10-15' },
  { id: '120', label: '2 hours', long: '2 hours', bucket: '15-20' },
  { id: '180', label: '3+ hours', long: '3 hours', bucket: '20-30' },
];

const DAY = 86400000;
const UNDECIDED_WEEKS = 12;

/** Exam month, counted to the middle of it. */
const midMonth = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 15, 12);
};
export const weeksUntil = (key: string, now = new Date()) =>
  Math.max(1, Math.round((midMonth(key).getTime() - now.getTime()) / DAY / 7));

export function monthOptions(now = new Date(), count = 12) {
  // From mid-month on, this month's exam is too close to plan for.
  const first = now.getDate() < 10 ? 0 : 1;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + first + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { key, label: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), weeks: weeksUntil(key, now) };
  });
}

/** IMAT runs once a year in September, so that month is offered first. */
export const suggestedDate = (slug: string | undefined, options: ReturnType<typeof monthOptions>) =>
  examKeyFromSlug(slug) === 'imat' ? options.find((o) => o.key.endsWith('-09'))?.key : undefined;

export function buildPlan(draft: Draft, exam: OnboardingExamConfig, now = new Date()) {
  const decided = Boolean(draft.date && draft.date !== 'tbd');
  const weeks = decided ? weeksUntil(draft.date!, now) : UNDECIDED_WEEKS;
  const mins = Number(draft.time || 60);
  const perWeek = Math.round((mins * 0.6 * 7) / 1.5 / 10) * 10;
  const mocks = Math.min(40, Math.max(2, Math.round(weeks * (draft.level === 'start' ? 0.5 : 0.7))) * (draft.level === 'ready' ? 2 : 1));
  const examDate = decided ? midMonth(draft.date!) : new Date(now.getTime() + weeks * 7 * DAY);
  const answers = draft.quiz || [];
  const missed = exam.quiz.filter((q, i) => answers[i] !== undefined && answers[i] !== q.a).map((q) => q.subject);
  return {
    weeks, mins, perWeek, mocks, examDate, decided, missed,
    score: exam.quiz.filter((q, i) => answers[i] === q.a).length,
    focus: missed[0] || exam.subjects[0],
    dateLabel: decided ? examDate.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : `In ${weeks} weeks`,
  };
}
export type FlightPlan = ReturnType<typeof buildPlan>;

const span = (from: number, to: number) => (from >= to ? `Week ${to}` : `Weeks ${from} to ${to}`);

export function routeStops(draft: Draft, exam: OnboardingExamConfig, plan: FlightPlan) {
  const { weeks } = plan;
  const focus = plan.focus.toLowerCase();
  const drills: Record<WorryId, string> = {
    subjects: `Your hardest ${exam.name} topics come back every week`,
    nerves: 'Weekly mocks, so exam day feels familiar',
    clock: `All ${exam.subjects.length} ${exam.name} subjects, against the clock`,
    habit: 'Short daily sets that are easy to keep up',
    where: 'One clear set a day, no guessing what is next',
  };
  const second = drills[draft.worry || 'clock'];
  if (weeks < 3) {
    return [
      { when: 'This week', title: 'Drills', text: `Highest-scoring topics, ${focus} first` },
      { when: `By week ${weeks}`, title: 'Exam mode', text: 'Full mocks under real timing' },
    ];
  }
  const a = Math.max(1, Math.round(weeks * (draft.level === 'ready' ? 0.15 : 0.3)));
  const c = Math.max(1, Math.round(weeks * 0.25));
  const b = weeks - a - c;
  return [
    draft.level === 'ready'
      ? { when: span(1, a), title: 'Diagnostic', text: `One full mock, then ${focus}` }
      : { when: span(1, a), title: 'Foundations', text: `Core theory, ${focus} first` },
    { when: span(a + 1, a + b), title: 'Drills and mocks', text: second },
    { when: span(a + b + 1, weeks), title: 'Exam mode', text: 'Full mocks under real timing' },
  ];
}

const FILLER = new Set(['and', 'on', 'of', 'the', 'with', 'general', 'skills', 'reasoning']);
const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !FILLER.has(w)).map((w) => (w.startsWith('math') ? 'math' : w));

/** The practice section that covers a quiz subject, e.g. "Logical reasoning" -> "Logical Reasoning & General Knowledge". */
export const sectionFor = (subject: string, sections: { name: string }[] = []) =>
  sections.find((s) => s.name.toLowerCase() === subject.toLowerCase())?.name ||
  sections.find((s) => words(s.name).some((w) => words(subject).includes(w)))?.name ||
  sections.find((s) => s.name.toLowerCase().includes(subject.toLowerCase()))?.name;

/** Marks missed quiz subjects as weak, under the names the study planner uses. */
export const plannerLevels = (missed: string[]) => {
  const text = missed.join(' ').toLowerCase();
  const levels: Record<string, 'weak' | 'medium'> = {};
  for (const key of ['biology', 'chemistry', 'physics', 'mathematics', 'reasoning', 'reading and comprehension', 'technical_knowledge']) {
    levels[key] = text.includes(key.slice(0, 4)) ? 'weak' : 'medium';
  }
  return levels;
};

/** First thing a student hasn't answered yet; 'account' when every question is done. */
export function firstOpenStep(d: Draft): StepId {
  if (!d.exam) return 'exam';
  if (!d.city) return 'city';
  if (!d.date) return 'when';
  if (!d.level) return 'level';
  if (!d.worry) return 'worry';
  if (!d.time) return 'time';
  if ((d.quiz || []).length < 3) return 'quiz';
  return 'account';
}

/* ---- draft storage ---- */

// The payment screens clear every key that starts with italostudy_onb3 once a plan is bought.
const GUEST_KEY = 'italostudy_onb3_flight';
const draftKey = (userId?: string) => (userId ? `${GUEST_KEY}_${userId}` : GUEST_KEY);

const read = (key: string): Draft => {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
};

export function saveDraft(draft: Draft, userId?: string) {
  try {
    localStorage.setItem(draftKey(userId), JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the answers still live in memory.
  }
}

/** Answers given before signing up move to the student's own draft on their first signed-in visit. */
export function loadDraft(userId?: string): Draft {
  const guest = read(GUEST_KEY);
  if (!userId) return guest;
  const draft = { ...read(draftKey(userId)), ...guest };
  if (Object.keys(guest).length) {
    saveDraft(draft, userId);
    localStorage.removeItem(GUEST_KEY);
  }
  return draft;
}

export function clearDraft(userId?: string) {
  localStorage.removeItem(GUEST_KEY);
  localStorage.removeItem(draftKey(userId));
}

/* ---- names ---- */

export const splitName = (full: string) => {
  const parts = full.trim().split(/\s+/);
  return { first: parts[0] || '', last: parts.slice(1).join(' ') };
};
export const nameOk = (full: string) => /^[\p{L}\p{M}][\p{L}\p{M}' .’-]{1,59}$/u.test(full.trim());

export function suggestUsername(full: string) {
  const { first, last } = splitName(full);
  const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const base = (plain(first).slice(0, 13) || 'student') + (plain(last) ? `.${plain(last)[0]}` : '');
  return `${base}${Math.floor(1000 + Math.random() * 9000)}`;
}

/** What the app knows by itself about an exam that was picked earlier, until the live list is there. */
export const examBefore = (slug?: string) => Object.values(ONBOARDING_EXAMS).find((e) => e.slug === slug);

/** Paying right now: these students never see a plans screen. */
export function hasActivePaidPlan(profile: any): boolean {
  const free = ['', 'free', 'initiate', 'explorer'];
  const plan = String(profile?.selected_plan || '').toLowerCase().trim();
  const tier = String(profile?.subscription_tier || '').toLowerCase().trim();
  const expiry = profile?.subscription_expiry_date;
  if (free.includes(plan) || (tier && free.includes(tier))) return false;
  return !expiry || new Date(expiry) > new Date();
}
