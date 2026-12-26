import { useMemo } from 'react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useExam } from '@/context/ExamContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import { useAuth } from '@/lib/auth';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { SUN, bologna, cloud, cypress, milan, naples, rome, turin, volo } from './art';
import { sectionFor } from './flightPlan';
import { Art, Week } from './parts';

interface Props {
  firstName: string;
  solved: number;
  mocks: number;
  streak: number;
  /** Days with practice, as UTC 'YYYY-MM-DD' */
  activeDates: Set<string>;
  nextMock?: { title?: string; start_time: string } | null;
}

const DAY = 86400000;
const BLUE = ['#2f8fd6', '#1d5f96', '#174c79'];
const PURPLE = ['#6b2fe0', '#4a1aae', '#34107c'];

function landmark(city: string | undefined, ground: string) {
  switch (city) {
    case 'Milano': return milan('#fff0dc', '#ffd9b0', ground);
    case 'Roma': return rome('#ffd9b0', '#fff0dc', ground);
    case 'Torino': return turin('#fff0dc', '#ffd9b0', ground);
    case 'Napoli': return naples('#fff0dc', '#ffd9b0', '#ffb98a', ground);
    default: return bologna('#fff0dc', '#ffd9b0', '#ffb98a', ground);
  }
}

function scenery(done: number, city: string | undefined, [, ground, trees]: string[]) {
  // The plane sits on the route at the share of the plan already flown.
  const t = 0.08 + Math.min(1, Math.max(0, done)) * 0.84;
  const at = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
  const route = 'M30 196 Q150 104 268 124';
  return `<circle cx="318" cy="106" r="82" fill="${SUN}" opacity=".22"/><circle cx="318" cy="106" r="56" fill="${SUN}"/>
  <path d="M-900 260 V214 Q90 188 200 214 T390 192 H900 V260Z" fill="${ground}"/><g transform="translate(322 226) scale(.46)">${landmark(city, ground)}</g>${cypress(262, 230, 44, trees)}${cypress(384, 230, 56, trees)}
  ${cloud(188, 76, 0.42, '#fff', 0.85)}<path d="${route}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-dasharray="1 11" stroke-linecap="round"/>
  <path d="${route}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${t * 100} 200"/>${volo({ x: at(30, 150, 268), y: at(196, 104, 124) - 6, s: 0.36, r: -12, mood: 'happy', look: [3, -1] })}`;
}

/** Top of the home screen: where the student is on the way to exam day, and what to do right now. */
export function HomeFlight({ firstName, solved, mocks, streak, activeDates, nextMock }: Props) {
  const navigate = useNavigate();
  const { user, profile } = useAuth() as any;
  const { activeExam } = useExam();
  const { isExplorer, plan: planId, getRemainingQuestions, hasReachedMockLimit } = usePlanAccess();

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

  const colors = isExplorer ? BLUE : PURPLE;
  const art = useMemo(() => scenery(weeks ? (week - 1) / weeks : 0, plan?.city, colors), [weeks, week, plan?.city, colors]);

  // Weak subjects come round twice as often as the others.
  const sections = (activeExam?.sections || []) as { name: string }[];
  const weak = Object.entries(plan?.subjectLevels || {}).filter(([, level]) => level === 'weak').map(([s]) => sectionFor(s, sections)).filter(Boolean) as string[];
  const rota = [...weak, ...sections.map((s) => s.name)];
  const subject = rota[Math.max(0, Math.floor((Date.now() - (start || 0)) / DAY)) % (rota.length || 1)];

  const count = isExplorer ? getRemainingQuestions() : Math.min(40, Math.max(5, Math.round(((plan?.hoursPerDay || 0.5) * 60 * 0.6) / 1.5)));
  const shortSubject = subject?.split(/ & | and |,/)[0].toLowerCase() || 'practice';

  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const marks = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    if (activeDates.has(d.toISOString().slice(0, 10))) return 'done' as const;
    return d.toDateString() === new Date().toDateString() ? ('today' as const) : ('' as const);
  });
  const flown = marks.filter((m) => m === 'done').length;
  const planName = isExplorer ? 'Free' : String(planId).replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const examName = activeExam?.name?.split(' (')[0] || 'exam';

  return (
    <section className="fl-home" aria-label="Your study plan">
      <div className="fl-hero" style={{ '--c': colors[0] } as React.CSSProperties}>
        <Art box="0 0 390 262" fit="xMaxYMax slice" svg={art} />
        <div className="fl-hero-text">
          <div>
            <h1>Welcome back, {firstName}</h1>
            {underway ? (
              <p>Week {week} of {weeks} to {plan.city || 'exam day'}</p>
            ) : (
              <button type="button" className="fl-setdate" onClick={() => navigate('/study-planner')}>Set your exam date</button>
            )}
          </div>
          <span className={`fl-pill ${isExplorer ? 'is-free' : ''}`}>{planName}</span>
        </div>
      </div>

      <div className="fl-card is-lift">
        {count > 0 ? (
          <>
            <div className="fl-card-top"><span>Today’s flight</span><span>{Math.round(count * 1.5)} min</span></div>
            <h2>{count} {shortSubject} {count === 1 ? 'question' : 'questions'}</h2>
            <button type="button" className="fl-start" onClick={() => navigate(subject ? `/mobile/start-test?subject=${encodeURIComponent(subject)}&count=${count}` : '/mobile/practice')}>Start</button>
          </>
        ) : (
          <>
            <div className="fl-card-top"><span>Today’s flight</span><span>Done</span></div>
            <h2>You’ve landed for today</h2>
            <button type="button" className="fl-start" onClick={() => navigate('/mobile/history')}>Review my answers</button>
          </>
        )}
      </div>

      {isExplorer && PURCHASES_ENABLED ? (
        <button type="button" className="fl-strip is-plans" onClick={() => navigate('/mobile/pricing')}>
          <span><b>Need more practice?</b><small>See Global and Global Plus</small></span><em>See plans</em>
        </button>
      ) : (
        <button type="button" className="fl-strip" onClick={() => navigate('/mobile/mock-exams')}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l3 2M9 2h6" /></svg>
          <span>
            <b>{nextMock?.title || `Full ${examName} mock`}</b>
            <small>{nextMock ? format(new Date(nextMock.start_time), 'EEEE d MMMM, h:mm a') : hasReachedMockLimit() ? 'See your mock results' : 'Take one when you’re ready'}</small>
          </span>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      )}

      <div className="fl-card">
        <div className="fl-card-top"><b>This week</b><span>{flown === 1 ? '1 day' : `${flown} days`} flown</span></div>
        <Week marks={marks} />
        <div className="fl-totals">
          <div><b>{solved}</b>questions solved</div><div><b>{mocks}</b>mocks taken</div><div><b>{streak}</b>day streak</div>
        </div>
      </div>
    </section>
  );
}
