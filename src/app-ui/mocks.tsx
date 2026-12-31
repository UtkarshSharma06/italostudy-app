import { isBocconi, RULES, threeAnswers } from '@/lib/bocconi';
import { Fragment, type ReactNode } from 'react';
import { PLANS_ENABLED } from '@/lib/nativeApp';
import { Btn, Chips, Cta, Dial, Empty, Icon, IconBtn, KV, LinkBtn, Note, Nums, Page, PageBar, Bar, Row, Screen, Section, Seg, Title } from './kit';

const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'));
const mins = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

type Tab = 'all' | 'live' | 'upcoming' | 'past' | 'series';
interface MocksProps {
  tab: Tab; setTab: (t: Tab) => void; counts: Record<Tab, number>;
  isExplorer: boolean; used: number; upgrade: () => void; outOfMocks: boolean;
  series: any[]; openSeries: any | null; setSeries: (s: any | null) => void; onSchedule: (s: any) => void;
  sessions: any[]; exams: Record<string, any>; left: (s: any) => string; isShut: (s: any) => boolean; isJoined: (s: any) => boolean; taken: (s: any) => boolean; busy: string | null;
  onShut: () => void; onOpen: (s: any) => void; onAgain: (s: any) => void; onResult: (s: any) => void; children?: ReactNode;
}
const NOTHING: Record<Tab, string> = { all: 'No mocks for this exam yet', live: 'No live mock right now', upcoming: 'No mock is planned yet', past: 'No past mocks yet', series: 'No series for this exam yet' };

export function Mocks(p: MocksProps) {
  const insideSeries = p.tab === 'series' && p.openSeries;
  const tabs: [Tab, string][] = [['all', 'All'], ['live', 'Live'], ['series', 'Series'], ['upcoming', 'Upcoming'], ['past', 'Past']];
  const list = p.tab === 'series' && !p.openSeries ? null : p.sessions;
  return (
    <>
      {insideSeries && <PageBar title={p.openSeries.title} onBack={() => p.setSeries(null)} asks>{p.openSeries.schedule_info && <LinkBtn onClick={() => p.onSchedule(p.openSeries)}>Schedule</LinkBtn>}</PageBar>}
      <Page>
        {!insideSeries && (
          <>
            <Title sub={p.isExplorer ? (p.used ? 'You’ve used your free mock' : 'One free mock is in your plan') : undefined}>Mock exams</Title>
            <Chips scroll label="Show" items={tabs.map(([id, t]) => ({ id, label: <>{t}{p.counts[id] > 0 && <small> {p.counts[id]}</small>}</> }))} value={p.tab} onPick={(id) => { p.setTab(id); if (id === 'series') p.setSeries(null); }} />
          </>
        )}
        {list === null ? (
          p.series.length ? <div className="au-list is-tall au-gap">{p.series.map((s) => <Row key={s.id} title={s.title} sub={`${s.mock_series_items?.length || 0} mocks${s.description ? `. ${s.description}` : ''}`} onClick={() => p.setSeries(s)} />)}</div>
            : <Empty icon="file" title={NOTHING.series} />
        ) : list.length ? (
          <div className="au-mocks">
            {list.map((s) => {
              const exam = p.exams[s.exam_type];
              const shut = p.isShut(s);
              const facts = [`${exam?.durationMinutes || s.duration} min`, exam?.sections && `${exam.sections.length} ${isBocconi(s.exam_type) ? 'subjects' : 'sections'}`, s.difficulty === 'easy' ? 'easy' : s.difficulty === 'hard' ? 'hard' : 'medium', !s.isPast && `${s.max_attempts || 1} attempt${(s.max_attempts || 1) > 1 ? 's' : ''}`].filter(Boolean).join(', ');
              return (
                <article key={s.id}>
                  <header><b>{s.title}</b>{s.isLive ? <em className="au-wrong">Live</em> : <span>{s.isPast ? 'Open' : `in ${p.left(s)}`}</span>}</header>
                  <p>{facts}{s.isLive && `. Closes in ${p.left(s)}`}</p>
                  <footer>
                    {shut ? <Btn small soft onClick={p.onShut}><Icon n="lock" s={17} />{PLANS_ENABLED ? 'See plans' : 'Not in your plan'}</Btn>
                      : p.taken(s) ? <><Btn small soft={s.isPast} onClick={() => p.onAgain(s)}>{s.isPast ? 'Take again' : 'Enter'}</Btn><Btn small soft onClick={() => p.onResult(s)}>See result</Btn></>
                        : <Btn small soft={s.isPast || p.outOfMocks} busy={p.busy === s.id} onClick={() => p.onOpen(s)}>{p.outOfMocks ? (PLANS_ENABLED ? 'See plans' : 'No mocks left') : s.isPast ? 'Practise' : s.isLive || s.isUpcoming || p.isJoined(s) ? 'Enter' : 'Join'}</Btn>}
                  </footer>
                </article>
              );
            })}
          </div>
        ) : <Empty icon="file" title={insideSeries ? 'No mocks in this series yet' : NOTHING[p.tab]} />}
        {p.isExplorer && PLANS_ENABLED && !insideSeries && <LinkBtn className="au-below" onClick={p.upgrade}>Get every mock</LinkBtn>}
      </Page>
      {p.children}
    </>
  );
}

interface RulesProps { exam?: string; title?: string; minutes: ReactNode; questions: ReactNode; sections?: number; scoring: { correct: number; incorrect: number; skipped?: number }; ok: boolean; setOk: (v: boolean) => void; onStart: () => void; onBack: () => void }
export const BeforeMock = (p: RulesProps) => (
  <Screen bar={<Bar title={p.title || 'Mock exam'} onBack={p.onBack} />} foot={
    <Cta>
      <label className="au-agree"><input type="checkbox" checked={p.ok} onChange={(e) => p.setOk(e.target.checked)} /><i className={`au-box ${p.ok ? 'on' : ''}`}>{p.ok && <Icon n="ok" s={16} w={2.6} />}</i>I’ve read this and I’ll follow the exam rules</label>
      <Btn onClick={p.onStart}>Start the mock</Btn>
    </Cta>
  }>
    <Page>
      <Title>Before you start</Title>
      <Nums items={[{ n: p.minutes, t: 'minutes' }, { n: p.questions, t: 'questions' }, ...(p.sections ? [{ n: p.sections, t: isBocconi(p.exam) ? 'subjects' : 'sections' }] : [])]} />
      <div className="au-list au-gap">
        <Row icon="clock" title="The timer starts when you enter" sub="Your answers are saved as you go" />
        {isBocconi(p.exam) ? <Row icon="lock" title="You can’t come back to a page" sub={RULES.order} /> : <Row icon="lock" title="Sections close when you finish them" sub="You can move freely inside a section" />}
        <Row icon="wifi" title="Check your battery and connection" sub="Don’t switch apps during the mock" />
      </div>
      <Section title="Marks"><KV k="Right answer" v={signed(p.scoring.correct)} tone="right" /><KV k="Wrong answer" v={signed(p.scoring.incorrect)} tone={p.scoring.incorrect < 0 ? 'wrong' : undefined} />{isBocconi(p.exam) && <KV k="Wrong, with three answers" v={threeAnswers} tone="wrong" />}<KV k="No answer" v={signed(p.scoring.skipped || 0)} /></Section>
    </Page>
  </Screen>
);

interface WaitProps { title: string; about?: string; time: string; seconds: number; shut: boolean; signedIn: boolean; busy: boolean; exam?: any; examType?: string; onBack?: () => void; onShare: () => void; onStart: () => void; children?: ReactNode }
export function WaitingRoom(p: WaitProps) {
  // One tick per minute of the last hour.
  const at = p.shut ? Math.max(1, 60 - Math.floor(p.seconds / 60)) : 60;
  return (
    <Screen bar={<Bar title={p.title} onBack={p.onBack ?? (() => window.history.back())}><IconBtn n="share" label="Copy the link" onClick={p.onShare} /></Bar>}
      foot={<Cta note={p.signedIn ? undefined : 'Sign in to take this mock.'}><Btn onClick={p.onStart} busy={p.busy} disabled={p.signedIn && p.shut}>{!p.signedIn ? 'Sign in' : p.shut ? 'Not open yet' : 'Enter the exam'}</Btn></Cta>}>
      <Page>
        <Dial at={at}><b>{p.shut ? p.time : 'Open'}</b>{p.shut ? 'until it starts' : 'You can enter now'}</Dial>
        {p.signedIn && <p className="au-centre">{p.shut ? 'Your seat is saved. The button below opens when the clock reaches zero.' : 'The timer starts as soon as you enter.'}</p>}
        {p.about && <p className="au-centre au-mut">{p.about}</p>}
        {p.exam?.sections && (
          <>
            <Section title={isBocconi(p.examType) ? 'Subjects, all mixed together' : 'Sections'}>{p.exam.sections.map((s: any, k: number) => <KV key={k} k={s.name} v={`${s.questionCount} questions${s.durationMinutes && !isBocconi(p.examType) ? `, ${s.durationMinutes} min` : ''}`} />)}</Section>
            <Section title="Marks"><KV k="Right answer" v={signed(p.exam.scoring.correct)} tone="right" /><KV k="Wrong answer" v={signed(p.exam.scoring.incorrect)} tone={p.exam.scoring.incorrect < 0 ? 'wrong' : undefined} />{isBocconi(p.examType) && <KV k="Wrong, with three answers" v={threeAnswers} tone="wrong" />}</Section>
          </>
        )}
      </Page>
      {p.children}
    </Screen>
  );
}

interface HistoryProps {
  tabs: string[]; tab: string; setTab: (t: string) => void; subjects: string[]; subject: string; setSubject: (s: string) => void;
  stats: { done: number; score: number; time: string; mocks: number }; tests: any[]; onOpen: (t: any) => void;
  page: number; pages: number; setPage: (n: number) => void; limited: boolean; upgrade: () => void;
}
const TAB_NAMES: Record<string, string> = { practice: 'Practice', mock: 'Mocks', writing: 'Writing', reading: 'Reading', listening: 'Listening', speaking: 'Speaking' };
const dayName = (date: string) => {
  const d = new Date(date);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ago = Math.round((start(new Date()) - start(d)) / 86400000);
  return ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : ago < 7 && ago > 0 ? d.toLocaleDateString('en-GB', { weekday: 'long' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
};
export function HistoryList(p: HistoryProps) {
  let last = '';
  return (
    <Page>
      {p.tabs.length > 2 ? <Chips scroll label="Show" items={p.tabs.map((id) => ({ id, label: TAB_NAMES[id] || id }))} value={p.tab} onPick={p.setTab} />
        : <Seg label="Show" items={p.tabs.map((id) => ({ id, label: TAB_NAMES[id] || id }))} value={p.tab} onPick={p.setTab} />}
      <div className="au-gap"><Nums items={[{ n: p.stats.done, t: 'finished' }, { n: `${p.stats.score}%`, t: 'average' }, { n: p.stats.time, t: 'time' }, { n: p.stats.mocks, t: 'mocks' }]} /></div>
      {p.subjects.length > 0 && <div className="au-gap"><Chips scroll label="Subject" items={['All Subjects', ...p.subjects].map((s) => ({ id: s, label: s === 'All Subjects' ? 'All' : s }))} value={p.subject} onPick={p.setSubject} /></div>}
      {p.tests.length === 0 && <Empty icon="hist" title="Nothing here yet">Finished {p.tab === 'mock' ? 'mocks' : 'tests'} show up here.</Empty>}
      <div className="au-list">
        {p.tests.map((t, k) => {
          const day = dayName(t.date);
          const head = day !== last && day;
          last = day;
          const pending = t.status === 'pending' || t.status === 'evaluating';
          const bands = t.is_full_mock && [['Reading', t.reading_band], ['Listening', t.listening_band], ['Writing', t.writing_band]].map(([n, v]) => `${n} ${v || '–'}`).join(', ');
          const facts = bands || [t.total_questions && `${t.total_questions} questions`, t.time_taken_seconds && mins(t.time_taken_seconds), pending && 'being marked'].filter(Boolean).join(', ');
          const score = pending || t.score === null || t.score === undefined ? '–' : t.raw_score !== undefined && t.max_score !== undefined ? <>{t.raw_score}<small>/{t.max_score}</small></> : `${t.score}${t.is_manual ? '' : '%'}`;
          return <Fragment key={t.id || k}>{head && <h2 className="au-h3">{head}</h2>}<Row title={t.subject} sub={facts || undefined} right={<><strong>{score}</strong><Icon n="go" s={18} w={1.9} /></>} onClick={() => p.onOpen(t)} /></Fragment>;
        })}
      </div>
      {p.pages > 1 && !p.limited && <div className="au-pager"><Btn small soft disabled={p.page === 0} onClick={() => p.setPage(Math.max(0, p.page - 1))}>Newer</Btn><span>{p.page + 1} of {p.pages}</span><Btn small soft disabled={p.page >= p.pages - 1} onClick={() => p.setPage(Math.min(p.pages - 1, p.page + 1))}>Older</Btn></div>}
      {p.limited && p.tests.length > 0 && (PLANS_ENABLED ? <div className="au-locked au-gap"><Icon n="lock" s={20} /><p>The free plan shows your last 2 tests of each kind.</p><Btn small onClick={p.upgrade}>See plans</Btn></div> : <Note icon="lock">Your plan shows your last 2 tests of each kind.</Note>)}
    </Page>
  );
}
