const ANALYTICS_REVIEWED_KEY_PREFIX = 'italostudy_analytics_reviewed_';

export function markAnalyticsReviewed(userId?: string | null) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${ANALYTICS_REVIEWED_KEY_PREFIX}${userId}`, new Date().toISOString());
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function hasReviewedAnalytics(userId?: string | null): boolean {
  if (!userId || typeof window === 'undefined') return false;
  try {
    return Boolean(localStorage.getItem(`${ANALYTICS_REVIEWED_KEY_PREFIX}${userId}`));
  } catch {
    return false;
  }
}

export interface GettingStartedInput {
  hasAccount: boolean;
  practiceSolved: number;
  completedPracticeTests: number;
  mockExams: number;
  analyticsReviewed: boolean;
  examLabel?: string;
}

export interface GettingStartedStep {
  id: 'account' | 'practice' | 'mock' | 'analytics';
  number: number;
  title: string;
  subtitle: string;
  completed: boolean;
  active: boolean;
  progressFraction: number;
}

export interface GettingStartedState {
  steps: GettingStartedStep[];
  progressPercent: number;
  completedCount: number;
  nextStep: GettingStartedStep | null;
}

const PRACTICE_TARGET = 10;

export function computeGettingStarted(input: GettingStartedInput): GettingStartedState {
  const accountDone = Boolean(input.hasAccount);
  const practiceDone = input.practiceSolved >= PRACTICE_TARGET || input.completedPracticeTests > 0;
  const practiceFraction = practiceDone
    ? 1
    : Math.min(0.9, Math.max(0, input.practiceSolved / PRACTICE_TARGET));
  const mockDone = input.mockExams > 0;
  const analyticsDone = Boolean(input.analyticsReviewed);

  const rawSteps: Omit<GettingStartedStep, 'active'>[] = [
    {
      id: 'account',
      number: 1,
      title: 'Create account',
      subtitle: accountDone ? 'Done' : 'Sign in',
      completed: accountDone,
      progressFraction: accountDone ? 1 : 0,
    },
    {
      id: 'practice',
      number: 2,
      title: 'First practice set',
      subtitle: practiceDone
        ? input.practiceSolved > 0
          ? `Done · ${input.practiceSolved} solved`
          : 'Done'
        : input.practiceSolved > 0
          ? `${input.practiceSolved}/${PRACTICE_TARGET} questions`
          : '10 questions · 8 min',
      completed: practiceDone,
      progressFraction: practiceFraction,
    },
    {
      id: 'mock',
      number: 3,
      title: 'Take a mock',
      subtitle: mockDone
        ? `Done · ${input.mockExams} ${input.mockExams === 1 ? 'mock' : 'mocks'}`
        : `Full ${input.examLabel || 'CEnT-S'} timing`,
      completed: mockDone,
      progressFraction: mockDone ? 1 : 0,
    },
    {
      id: 'analytics',
      number: 4,
      title: 'Review analytics',
      subtitle: analyticsDone ? 'Done · Reviewed' : 'Find weak topics',
      completed: analyticsDone,
      progressFraction: analyticsDone ? 1 : 0,
    },
  ];

  let foundActive = false;
  const steps: GettingStartedStep[] = rawSteps.map((step) => {
    const active = !step.completed && !foundActive;
    if (active) foundActive = true;
    return { ...step, active };
  });

  const totalFraction = steps.reduce((sum, s) => sum + s.progressFraction, 0);
  const progressPercent = Math.round((totalFraction / steps.length) * 100);
  const completedCount = steps.filter((s) => s.completed).length;
  const nextStep = steps.find((s) => !s.completed) || null;

  return {
    steps,
    progressPercent,
    completedCount,
    nextStep,
  };
}
