import type { ReactNode } from 'react';
import { PLANS_ENABLED } from '@/lib/nativeApp';
import { Bar, Btn, Chips, Cta, Icon, IconBtn, KV, LinkBtn, Marks, Meter, Nums, Page, PageBar, Row, Screen, Section, Seg, Spin, Title, type Mark } from './kit';
import { Locked } from './dialogs';
import { SolutionScreen, clock } from './question';

interface PracticeProps {
  isExplorer: boolean;
  used: number;
  limit: number;
  remaining: number;
  upgrade: () => void;
  subjects: { name: string; solved: number; total: number }[];
  onSubject: (name: string) => void;
}
export const PracticeSubjects = (p: PracticeProps) => (
  <Page>
    <Title sub={p.isExplorer ? (p.remaining > 0 ? `${p.remaining} of ${p.limit} free questions left today` : 'Today’s free questions are done. New ones tomorrow.') : 'No daily limit on your plan'}>Practice</Title>
    <div className="au-list is-tall">
      {p.subjects.map((s) => <Row key={s.name} title={s.name} sub={`${s.solved} of ${s.total.toLocaleString('en')} solved`} onClick={() => p.onSubject(s.name)} />)}
    </div>
    {p.isExplorer && PLANS_ENABLED && <LinkBtn onClick={p.upgrade}>Practise without a daily limit</LinkBtn>}
  </Page>
);

export const PracticeLength = ({ subject, remaining, isExplorer, onStart, onBack }: { subject: string; remaining: number; isExplorer: boolean; onStart: (n: number) => void; onBack: () => void }) => (
  <>
    <PageBar title={subject} onBack={onBack} asks />
    <Page>
      <Title sub={isExplorer ? `${remaining} free left today` : undefined}>How many questions?</Title>
      <div className="au-list is-tall">
        {[5, 10, 15, 20].map((n) => {
          const off = isExplorer && n > remaining;
          return <Row key={n} title={`${n} questions`} sub={off ? (PLANS_ENABLED ? 'With a paid plan' : 'Not in your plan') : `About ${n} minutes`} disabled={off} right={off ? <Icon n="lock" s={18} /> : undefined} onClick={() => onStart(n)} />;
        })}
      </div>
    </Page>
  </>
);

interface TestsProps { subject: string; tests: { id: string; name: string; state: 'done' | 'open' | 'new' }[]; loading: boolean; onPick: (id: string) => void; onBack: () => void }
export const PracticeTests = (p: TestsProps) => (
  <>
    <PageBar title={p.subject} onBack={p.onBack} asks />
    <Page>
      <Title>Choose a test</Title>
      {p.loading ? <Spin /> : p.tests.length ? (
        <div className="au-list">{p.tests.map((t) => <Row key={t.id} title={t.name} sub={t.state === 'done' ? 'Finished' : t.state === 'open' ? 'Started' : 'New'} onClick={() => p.onPick(t.id)} />)}</div>
      ) : <p className="au-mut">No tests here yet.</p>}
    </Page>
  </>
);

interface SetupProps {
  sections: string[]; subject: string; setSubject: (s: string) => void;
  topics: { name: string; count: number }[]; topicsLoading: boolean; topic: string; setTopic: (t: string) => void;
  count: number; setCount: (n: number) => void; limit: number | null;
  minutes: number; setMinutes: (n: number) => void;
  levels: { value: string; label: string }[]; level: string; setLevel: (l: string) => void;
  onStart: () => void; onBack: () => void; children?: ReactNode;
}
export const PracticeSetup = (p: SetupProps) => {
  // Home can ask for a number that isn't one of the four, e.g. 12.
  const counts = [...new Set([5, 10, 15, 20, p.count])].sort((a, b) => a - b);
  return (
    <Screen bar={<Bar title="Practice" onBack={p.onBack} />} foot={<Cta><Btn onClick={p.onStart}>Start {p.count} {p.count === 1 ? 'question' : 'questions'}</Btn></Cta>}>
      <Page className="au-set">
        <h3 className="au-h3 is-ink">Subject</h3>
        <Chips label="Subject" items={p.sections.map((s) => ({ id: s, label: s }))} value={p.subject} onPick={p.setSubject} />
        <h3 className="au-h3 is-ink">Topic{p.topicsLoading && <Spin />}</h3>
        <Chips label="Topic" items={[{ id: 'all', label: 'All topics' }, ...p.topics.map((t) => ({ id: t.name, label: <>{t.name} <small>{t.count}</small></> }))]} value={p.topic} onPick={p.setTopic} />
        <h3 className="au-h3 is-ink">Questions{p.limit !== null && <span>{p.limit} free left</span>}</h3>
        <Seg label="Questions" items={counts.map((n) => ({ id: n, label: n, disabled: p.limit !== null && n > p.limit }))} value={p.count} onPick={p.setCount} />
        <h3 className="au-h3 is-ink">Time limit<span>minutes</span></h3>
        <Seg label="Time limit in minutes" items={[10, 15, 20, 30, 45, 60].map((n) => ({ id: n, label: n }))} value={p.minutes} onPick={p.setMinutes} />
        <h3 className="au-h3 is-ink">Difficulty</h3>
        <Seg label="Difficulty" items={p.levels.map((l) => ({ id: l.value, label: l.label }))} value={p.level} onPick={p.setLevel} />
      </Page>
      {p.children}
    </Screen>
  );
};

/* ---- after a test ---- */

interface SectionLine { name: string; score: number; correct: number; incorrect: number; skipped: number; accuracy: number; timeSecs: number; questionCount: number }
interface Side { score: number; correct: number; wrong: number; skipped: number }
interface ResultProps {
  title: string;
  mode?: string;
  date?: string;
  score: number;
  max: number;
  totals: { right: number; wrong: number; skipped: number; total: number; accuracy: number; lost: number; seconds: number };
  marks: Mark[];
  isMock: boolean;
  rank?: number | null;
  people?: number;
  percentile?: string | null;
  attempts: { id: string; label: string }[];
  attempt: string;
  onAttempt: (id: string) => void;
  sections: SectionLine[];
  topics: { name: string; right: number; total: number }[];
  showDetail: boolean;
  onUpgrade: () => void;
  onDetail: () => void;
  you: string;
  note?: string;
  best?: Side | null;
  average?: Side | null;
  board: { id: string; name: string; score: number; right: number; rank: number; me: boolean }[];
  me?: { name: string; rank: number } | null;
  tab: 'summary' | 'leaderboard';
  setTab: (t: 'summary' | 'leaderboard') => void;
  onDownload: () => void;
  onSolutions: () => void;
  onAgain?: () => void;
  onBack: () => void;
  videos: ReactNode;
  children?: ReactNode;
}
export const ResultScreen = (p: ResultProps) => {
  const { totals: t } = p;
  return (
    <Screen name="result" bar={<Bar title={p.title} onBack={p.onBack} asks><IconBtn n="down" label="Download the report" onClick={p.onDownload} /></Bar>}
      foot={<Cta note={p.onAgain && <LinkBtn onClick={p.onAgain}>Practise again</LinkBtn>}><Btn onClick={p.onSolutions}>See solutions</Btn></Cta>}>
      <Page>
        {p.isMock && <Seg label="View" items={[{ id: 'summary', label: 'Result' }, { id: 'leaderboard', label: 'Ranking' }]} value={p.tab} onPick={p.setTab} />}
        {p.tab === 'summary' ? (
          <>
            <div className="au-score"><b>{p.score}</b><span>out of {p.max}</span></div>
            {p.note && <p className="au-mut" style={{ margin: '10px 0 20px' }}>{p.note}</p>}
            {p.marks.length > 0 && <><Marks big marks={p.marks} label={`${t.right} right, ${t.wrong} wrong, ${t.skipped} skipped`} /><div className="au-ends"><span>Question 1</span><span>{p.marks.length}</span></div></>}
            <div style={{ marginTop: 26 }}><Nums items={[{ n: t.right, t: 'right', tone: 'right' }, { n: t.wrong, t: 'wrong', tone: 'wrong' }, { n: t.skipped, t: 'skipped' }, { n: clock(t.seconds || 0), t: 'time used' }]} /></div>
            <div className="au-list" style={{ marginTop: 18 }}>
              {p.isMock && <KV k="Rank" v={p.rank ? `${p.rank} of ${p.people}` : 'Being worked out'} />}
              {p.isMock && p.percentile && <KV k="Better than" v={`${p.percentile}%`} />}
              <KV k="Accuracy" v={`${t.accuracy}%`} />
              <KV k="Marks lost to wrong answers" v={t.lost ? `−${t.lost}` : '0'} />
              {p.date && <KV k={p.mode || 'Taken'} v={p.date} />}
            </div>
            {p.attempts.length > 1 && (
              <label className="au-select"><b>Attempt</b><select value={p.attempt} onChange={(e) => p.onAttempt(e.target.value)}>{p.attempts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select><Icon n="go" s={18} /></label>
            )}
            {p.topics.length > 0 && !p.isMock && (
              <Section title="Topics"><div className="au-lines">{p.topics.map((x) => { const v = Math.round((x.right / x.total) * 100); return <Row key={x.name} title={x.name} sub={`${x.total} ${x.total === 1 ? 'question' : 'questions'}`} right={<><Meter v={v} /><strong>{v}%</strong></>} />; })}</div></Section>
            )}
            {p.sections.length > 0 && (
              <Section title={p.isMock ? 'Sections' : 'Subjects'} right={p.showDetail ? <LinkBtn onClick={p.onDetail}>More detail</LinkBtn> : undefined}>
                {p.showDetail ? (
                  <div className="au-lines">{p.sections.filter((s) => s.questionCount).map((s) => <Row key={s.name} title={s.name} sub={`${s.correct} right, ${s.incorrect} wrong, ${s.skipped} skipped, ${clock(s.timeSecs)}`} right={<strong>{s.score}</strong>} />)}</div>
                ) : <Locked action={{ label: 'See plans', run: p.onUpgrade }}>{PLANS_ENABLED ? 'See which subjects cost you marks with a paid plan.' : 'Results by section aren’t in your plan.'}</Locked>}
              </Section>
            )}
            {(p.best || p.average) && (
              <Section title="Compared with others">
                <table className="au-table">
                  <thead><tr><td /><th>{p.you}</th><th>Best</th><th>Average</th></tr></thead>
                  <tbody>
                    <tr><th>Score</th><td>{p.score}</td><td>{p.best?.score ?? '–'}</td><td>{p.average?.score ?? '–'}</td></tr>
                    <tr><th>Right</th><td>{t.right}</td><td>{p.best?.correct ?? '–'}</td><td>{p.average?.correct ?? '–'}</td></tr>
                    <tr><th>Wrong</th><td>{t.wrong}</td><td>{p.best?.wrong ?? '–'}</td><td>{p.average?.wrong ?? '–'}</td></tr>
                    <tr><th>Skipped</th><td>{t.skipped}</td><td>{p.best?.skipped ?? '–'}</td><td>{p.average?.skipped ?? '–'}</td></tr>
                  </tbody>
                </table>
              </Section>
            )}
            {p.videos}
          </>
        ) : p.board.length ? (
          <div className="au-top10" style={{ marginTop: 18 }}>
            {p.board.map((e) => <div key={e.id} className={e.me ? 'me' : ''}><span>{e.rank}</span><b>{e.me ? 'You' : e.name}<small>{e.right} right</small></b><strong>{e.score}</strong></div>)}
            {p.me && <div className="me"><span>{p.me.rank}</span><b>You<small>{t.right} right</small></b><strong>{p.score}</strong></div>}
          </div>
        ) : <p className="au-mut" style={{ marginTop: 26 }}>{p.rank === null || p.rank === undefined ? 'We’re working out your rank. It usually takes a few minutes.' : 'Nobody else has taken this mock yet.'}</p>}
      </Page>
      {p.children}
    </Screen>
  );
};

interface SolutionsProps {
  questions: any[]; shown: any[]; index: number; setIndex: (i: number) => void;
  filter: string; setFilter: (f: any) => void; right: number; wrong: number; skipped: number;
  canExplain: boolean; saved: (id: string) => boolean;
  onSave: (q: any) => void; onReport: (q: any, reason: string, details?: string) => void; onUpgrade: () => void; onClose: () => void;
}
export const Solutions = (p: SolutionsProps) => {
  const q = p.shown[p.index] || p.shown[0];
  return (
    <SolutionScreen
      title={q ? `Question ${q.question_number}` : 'Solutions'} onClose={p.onClose} q={q} chosen={q?.user_answer} html
      explanation={p.canExplain ? q?.explanation || 'We haven’t written an explanation for this question yet.' : null}
      lock={<Locked action={{ label: 'See plans', run: p.onUpgrade }}>{PLANS_ENABLED ? 'Step-by-step explanations come with a paid plan.' : 'Explanations aren’t in your plan. You can still see your answer and the right one.'}</Locked>}
      saved={q && p.saved(q.id)} onSave={() => p.onSave(q)} onReport={(r, d) => p.onReport(q, r, d)}
      first={p.index === 0} last={p.index >= p.shown.length - 1} onBack={() => p.setIndex(p.index - 1)} onNext={() => p.setIndex(p.index + 1)}
      list={
        <>
          <Chips label="Show" value={p.filter} onPick={(f) => { p.setFilter(f); p.setIndex(0); }}
            items={[{ id: 'all', label: `All ${p.questions.length}` }, { id: 'correct', label: `Right ${p.right}` }, { id: 'incorrect', label: `Wrong ${p.wrong}` }, { id: 'skipped', label: `Skipped ${p.skipped}` }]} />
          <div className="au-pal" style={{ marginTop: 18 }}>
            {p.shown.map((x, i) => {
              const state = x.user_answer === null ? 'skipped' : x.user_answer === x.correct_index ? 'right' : 'wrong';
              return <button key={x.id} type="button" className={`${state === 'right' ? 'r' : state === 'wrong' ? 'w' : ''} ${i === p.index ? 'on' : ''}`} aria-label={`Question ${x.question_number}, ${state}`} onClick={() => p.setIndex(i)}>{x.question_number}</button>;
            })}
          </div>
        </>
      } />
  );
};

interface Interval { name: string; attempted: number; correct: number; incorrect: number; accuracy: number; marks: number; cumMarks: number }
interface AnalysisProps {
  title: string; onBack: () => void; tab: 'time' | 'chapter'; setTab: (t: 'time' | 'chapter') => void;
  mode: 'marks' | 'accuracy'; setMode: (m: 'marks' | 'accuracy') => void;
  intervals: Interval[]; overall: { attempted: number; correct: number; incorrect: number; marks: number }; total: number;
  topics: [string, { correct: number; incorrect: number; skipped: number }][];
}
export const Analysis = (p: AnalysisProps) => {
  const top = Math.max(1, ...p.intervals.map((x) => (p.mode === 'marks' ? x.marks : x.accuracy)));
  return (
    <Screen name="analysis" bar={<Bar title={p.title} onBack={p.onBack} />}>
      <Page>
        <Seg label="View" items={[{ id: 'time', label: 'By time' }, { id: 'chapter', label: 'By topic' }]} value={p.tab} onPick={p.setTab} />
        {p.tab === 'time' ? (
          <>
            <div style={{ margin: '24px 0 4px' }}><Nums items={[{ n: p.overall.attempted, t: `answered of ${p.total}` }, { n: `${Math.round((p.overall.correct / Math.max(p.overall.attempted, 1)) * 100)}%`, t: 'accuracy' }, { n: p.overall.marks, t: 'marks' }]} /></div>
            <Section title={p.mode === 'marks' ? 'Marks over time' : 'Accuracy over time'} right={<Seg small label="Show" items={[{ id: 'marks', label: 'Marks' }, { id: 'accuracy', label: 'Accuracy' }]} value={p.mode} onPick={p.setMode} />}>
              <div className="au-bars">
                {p.intervals.map((x) => {
                  const v = p.mode === 'marks' ? x.marks : x.accuracy;
                  return <div key={x.name}><b>{p.mode === 'marks' ? v : x.attempted ? `${v}%` : ''}</b><i className={v < 0 ? 'neg' : ''} style={{ height: `${Math.max(3, (Math.abs(v) / top) * 110)}px` }} /><small>{x.name.replace('m', '')}</small></div>;
                })}
              </div>
              <p className="au-mut" style={{ marginTop: 6 }}>Minutes into the test</p>
            </Section>
            <Section title="Each part">
              <div className="au-lines">{p.intervals.map((x) => <Row key={x.name} title={`${x.name.replace('-', ' to ').replace('m', '')} min`} sub={`${x.attempted} answered, ${x.correct} right, ${x.incorrect} wrong`} right={<strong>{x.marks}<small> / {x.cumMarks}</small></strong>} />)}</div>
              <p className="au-mut" style={{ marginTop: 10 }}>Marks in that part, then your running total.</p>
            </Section>
          </>
        ) : (
          <div className="au-lines" style={{ marginTop: 12 }}>
            {p.topics.map(([name, s]) => {
              const answered = s.correct + s.incorrect;
              const v = answered ? Math.round((s.correct / answered) * 100) : 0;
              return <Row key={name} title={name} sub={`${s.correct} right, ${s.incorrect} wrong, ${s.skipped} skipped`} right={<><Meter v={v} w={72} /><strong>{v}%</strong></>} />;
            })}
          </div>
        )}
      </Page>
    </Screen>
  );
};
