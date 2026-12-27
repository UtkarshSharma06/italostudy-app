import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { openDoubtsterIntro } from '@/lib/doubtster';
import type { GettingStartedState } from '@/lib/gettingStarted';
import StudyPlannerWidget from '@/components/StudyPlannerWidget';
import { DashboardShowcase } from '@/components/dashboard/DashboardShowcase';
import { DynamicStoreAd } from '@/components/store/DynamicStoreAd';
import { DynamicCourseAd } from '@/components/store/DynamicCourseAd';
import { Avatar, Btn, Icon, LinkBtn, Meter, Nums, Page, Row, Ruler, Section, Seg, type IconName } from './kit';
import { useToday } from './useToday';

interface Student { id: string; display_name: string; total_score: number; avatar_url?: string | null }
interface Props {
  examName?: string;
  examType?: string;
  stats: { solved: number; accuracy: number; streak: number; bestStreak: number; totalActiveDays: number; mockSolved: number };
  activeDates: Set<string>;
  nextMock?: { title?: string; start_time: string } | null;
  lastLesson?: { content?: { title?: string } } | null;
  gettingStarted: GettingStartedState;
  mastery: { subject: string; solved: number; accuracy: number }[];
  ranking: Student[];
  rankingView: 'all-time' | 'live';
  setRankingView: (v: 'all-time' | 'live') => void;
  isWeekly: boolean;
  blog?: { title: string; slug: string } | null;
  openSite: (url: string) => void;
  openTest?: { subject: string; section?: string; minutes: number; onResume: () => void; onDismiss: () => void } | null;
  reports: { id: string; admin_message?: string }[];
  dismissReports: () => void;
}

const STEP_PATHS: Record<string, string | undefined> = { practice: '/mobile/practice', mock: '/mobile/mock-exams', analytics: '/mobile/analytics' };
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function AppHome(p: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const today = useToday(p.activeDates);
  const { plan, underway, week, weeks, weeksLeft, subject, shortSubject, count, days } = today;

  const tools: { icon: IconName; label: string; go: () => void; sells?: boolean }[] = [
    { icon: 'cap', label: 'Lessons', go: () => navigate('/mobile/learning') },
    { icon: 'clock', label: 'Mocks', go: () => navigate('/mobile/mock-exams') },
    { icon: 'mark', label: 'Saved', go: () => navigate('/mobile/bookmarks') },
    { icon: 'file', label: 'Resources', go: () => p.openSite('https://italostudy.com/resources'), sells: true },
    { icon: 'hist', label: 'History', go: () => navigate('/mobile/history') },
    { icon: 'bars', label: 'Analytics', go: () => navigate('/mobile/analytics') },
    { icon: 'chat', label: 'Community', go: () => navigate('/mobile/community') },
    { icon: 'blog', label: 'Blogs', go: () => p.openSite('https://italostudy.com/blog'), sells: true },
  ];

  return (
    <Page className="au-home">
      {p.openTest && (
        <div className="au-note au-resume">
          <Icon n="clock" s={20} />
          <p><b>{p.openTest.subject}</b>{[p.openTest.section, `${p.openTest.minutes} min left`].filter(Boolean).join(', ')}</p>
          <Btn small onClick={p.openTest.onResume}>Resume</Btn>
          <button type="button" className="au-ib" onClick={p.openTest.onDismiss} aria-label="Hide"><Icon n="x" s={18} w={2} /></button>
        </div>
      )}
      {p.reports.length > 0 && (
        <div className="au-note au-resume">
          <Icon n="ok" s={20} w={2.2} />
          <p><b>{p.reports.length === 1 ? 'The question you reported is fixed' : `${p.reports.length} questions you reported are fixed`}</b>{p.reports.length === 1 && p.reports[0].admin_message}</p>
          <Btn small onClick={() => navigate('/mobile/bookmarks')}>See</Btn>
          <button type="button" className="au-ib" onClick={p.dismissReports} aria-label="Hide"><Icon n="x" s={18} w={2} /></button>
        </div>
      )}

      <section className="au-hero">
        {underway ? (
          <>
            <h1>{weeksLeft} {weeksLeft === 1 ? 'week' : 'weeks'} to your exam</h1>
            <Ruler n={Math.max(weeks, 2)} at={week} />
            <div className="au-ends"><span>Week {week} of {weeks}</span><span>{plan.city || format(new Date(plan.examDate), 'd MMMM yyyy')}</span></div>
          </>
        ) : (
          <>
            <h1>When is your exam?</h1>
            <Ruler n={37} at={0} />
            <div className="au-ends"><span>Your weeks will show here</span><LinkBtn onClick={() => navigate('/mobile/study-planner')}>Set the date</LinkBtn></div>
          </>
        )}
      </section>

      <div className="au-today">
        {count > 0 ? (
          <>
            <p><b>{count} {shortSubject} {count === 1 ? 'question' : 'questions'}</b>Today, about {Math.round(count * 1.5)} min</p>
            <Btn small className="is-invert" onClick={() => navigate(subject ? `/mobile/start-test?subject=${encodeURIComponent(subject)}&count=${count}` : '/mobile/practice')}>Start</Btn>
          </>
        ) : (
          <>
            <p><b>Done for today</b>New free questions tomorrow</p>
            <Btn small className="is-invert" onClick={() => navigate('/mobile/history')}>Review</Btn>
          </>
        )}
      </div>

      <div className="au-list">
        {p.lastLesson?.content?.title && <Row icon="play" title={p.lastLesson.content.title} sub="Carry on with this lesson" onClick={() => navigate('/mobile/learning')} />}
        <Row icon="clock" title={p.nextMock?.title || `Full ${today.examName} mock`} onClick={() => navigate('/mobile/mock-exams')}
          sub={p.nextMock ? format(new Date(p.nextMock.start_time), 'EEEE d MMMM, HH:mm') : today.mockLimitReached ? 'See your mock results' : 'Take one when you’re ready'} />
      </div>

      <Section title="This week" right={<span>{p.stats.streak} day streak</span>}>
        <div className="au-week">
          {days.map((d, i) => (
            <div key={i} className={d.done ? 'done' : d.today ? 'now' : ''}><small aria-hidden="true">{DAYS[i]}</small><i>{d.date}</i>{d.done && <span className="sr-only">practised</span>}</div>
          ))}
        </div>
        <Nums items={[{ n: p.stats.solved, t: 'solved' }, { n: p.stats.mockSolved, t: p.stats.mockSolved === 1 ? 'mock' : 'mocks' }, { n: `${p.stats.accuracy}%`, t: 'accuracy' }, { n: p.stats.bestStreak, t: 'best streak' }]} />
      </Section>

      <Section title="Getting started" right={<span>{p.gettingStarted.completedCount} of 4</span>}>
        <div className="au-steps">
          {p.gettingStarted.steps.map((s) => {
            const path = STEP_PATHS[s.id];
            const inside = <><i>{s.completed ? <Icon n="ok" s={14} w={2.6} /> : s.number}</i><span><b>{s.title}</b><small>{s.subtitle.replace(' · ', ', ')}</small></span></>;
            const cls = s.completed ? 'done' : s.active ? 'now' : '';
            return path ? <button key={s.id} type="button" className={cls} onClick={() => navigate(path)}>{inside}</button> : <div key={s.id} className={cls}>{inside}</div>;
          })}
        </div>
      </Section>

      <Section title="Learning progress" right={<LinkBtn onClick={() => navigate('/mobile/subjects')}>View all</LinkBtn>}>
        <div className="au-lines">
          {p.mastery.length ? p.mastery.map((s) => (
            <Row key={s.subject} title={s.subject} sub={`${s.solved} solved`} plain onClick={() => navigate('/mobile/subjects')} right={<><Meter v={s.accuracy} /><strong>{s.accuracy}%</strong></>} />
          )) : <p className="au-mut">Solve a few questions and your subjects show up here.</p>}
        </div>
      </Section>

      <Section title={p.isWeekly && p.rankingView === 'all-time' ? 'Top students this week' : 'Top students'}
        right={<Seg small label="Ranking" value={p.rankingView} onPick={p.setRankingView} items={[{ id: 'all-time', label: p.isWeekly ? 'Week' : 'All time' }, { id: 'live', label: 'Mock' }]} />}>
        <div className="au-top10">
          {p.ranking.length ? p.ranking.slice(0, 10).map((s, i) => (
            <button key={s.id} type="button" className={s.id === user?.id ? 'me' : ''} onClick={() => navigate(`/mobile/student/${s.id}`)}>
              <span>{i + 1}</span><Avatar name={s.display_name} src={s.avatar_url} size={32} /><b>{s.id === user?.id ? 'You' : s.display_name.split(' ')[0]}</b><strong>{s.total_score}</strong>
            </button>
          )) : <p className="au-mut">{p.rankingView === 'live' ? 'No mock is running right now.' : 'Nobody has solved a question this week yet.'}</p>}
        </div>
      </Section>

      <DashboardShowcase examName={p.examName} userId={user?.id} />
      <DynamicStoreAd placementId="dashboard-bottom" />
      <DynamicCourseAd placementId="dashboard-courses" />

      <Section title="Tools">
        <div className="au-tools">
          {tools.filter((x) => PURCHASES_ENABLED || !x.sells).map((x) => <button key={x.label} type="button" onClick={x.go}><Icon n={x.icon} s={24} w={1.6} />{x.label}</button>)}
        </div>
      </Section>

      <StudyPlannerWidget examType={p.examType} />

      <div className="au-list au-more">
        <Row icon="q" title="Ask Doubtster" sub="Step-by-step answers and short videos" right={<small>Coming soon</small>} onClick={() => openDoubtsterIntro()} />
        {PURCHASES_ENABLED && <Row icon="blog" title={p.blog?.title || 'ItaloStudy blog'} sub="Latest from the blog" onClick={() => p.openSite(p.blog ? `https://italostudy.com/blog/${p.blog.slug}` : 'https://italostudy.com/blog')} />}
        <Row icon="users" title="Student group" sub="Study with others on WhatsApp" onClick={() => p.openSite('https://chat.whatsapp.com/JZxQCS4A4ZO8k7bOEMYtTz')} />
      </div>
    </Page>
  );
}
