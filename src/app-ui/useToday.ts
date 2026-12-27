import { useMemo } from 'react';
import { useExam } from '@/context/ExamContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { useAuth } from '@/lib/auth';
import { sectionFor } from '@/components/flight/flightPlan';

const DAY = 86400000;

/** Where the student is on the way to exam day, and which questions to do today. */
export function useToday(/** Days with practice, as UTC 'YYYY-MM-DD' */ activeDates: Set<string>) {
  const { user, profile } = useAuth() as any;
  const { activeExam } = useExam();
  const { isExplorer, getRemainingQuestions, hasReachedMockLimit } = usePlanAccess();

  const plan = useMemo(() => {
    let saved: any = null;
    try {
      saved = JSON.parse(localStorage.getItem(`study_plan_${activeExam?.id}_${user?.id}`) || 'null');
    } catch {
      // A damaged copy counts as no plan.
    }
    // On a new device only the copy on the profile exists.
    saved = saved || profile?.study_plan_config;
    return saved?.examDate && activeExam?.id?.includes(saved.exam) ? saved : null;
  }, [activeExam?.id, user?.id, profile?.study_plan_config]);

  const start = plan && new Date(plan.createdAt || Date.now()).getTime();
  const end = plan && new Date(plan.examDate).getTime();
  const underway = plan && end > Date.now();
  const weeks = underway ? Math.max(1, Math.round((end - start) / DAY / 7)) : 0;
  const week = underway ? Math.min(weeks, Math.floor((Date.now() - start) / DAY / 7) + 1) : 0;

  // Weak subjects come round twice as often as the others.
  const sections = (activeExam?.sections || []) as { name: string }[];
  const weak = Object.entries(plan?.subjectLevels || {}).filter(([, level]) => level === 'weak').map(([s]) => sectionFor(s, sections)).filter(Boolean) as string[];
  const rota = [...weak, ...sections.map((s) => s.name)];
  const subject = rota[Math.max(0, Math.floor((Date.now() - (start || 0)) / DAY)) % (rota.length || 1)];

  const count = isExplorer ? Math.min(40, getRemainingQuestions()) : Math.min(40, Math.max(5, Math.round(((plan?.hoursPerDay || 0.5) * 60 * 0.6) / 1.5)));
  const shortSubject = subject?.split(/ & | and | on |,/)[0].toLowerCase() || 'practice';

  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return { date: d.getDate(), done: activeDates.has(d.toISOString().slice(0, 10)), today: d.toDateString() === new Date().toDateString() };
  });
  
  const examName = activeExam?.name?.split(' (')[0] || 'exam';

  return { plan, underway: Boolean(underway), week, weeks, weeksLeft: underway ? Math.max(1, Math.ceil((end - Date.now()) / DAY / 7)) : 0, subject, shortSubject, count, days, isExplorer, mockLimitReached: hasReachedMockLimit(), examName };
}
