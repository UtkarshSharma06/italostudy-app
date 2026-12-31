import { useState, type ReactNode } from 'react';
import { Art, Back, Btn, cx, Empty, H1, H2, Icon, IconBtn, Lk, Loading, Meter, mins, Nums, Page, Pills, plural, Row, Section, Seg, Tag } from './kit';
import { Focus, Leave } from './test';
import './practice.css';

/* ---------- choosing what to practise ---------- */

interface SubjectsProps {
  isExplorer: boolean; used: number; limit: number; upgrade: () => void; onSaved: () => void;
  subjects: { name: string; solved: number; total: number }[]; onSubject: (name: string) => void;
}
export const PracticeSubjects = (p: SubjectsProps) => {
  const left = Math.max(0, p.limit - p.used);
  return (
    <Page>
      <H1 sub={p.isExplorer ? 'Pick a subject.' : 'Pick a subject. Your plan has no daily limit.'} right={<Btn q onClick={p.onSaved}><Icon n="mark" s={18} />Saved questions</Btn>}>Practice</H1>
      {p.isExplorer && (
        <div className="dk-lm">
          <div aria-hidden="true">{Array.from({ length: Math.min(p.limit, 15) }, (_, k) => <i key={k} className={k < p.used ? 'd' : ''}>{k < p.used && <Icon n="ok" w={2.500} />}</i>)}</div>
          <p><b>{left ? `${plural(left, 'free question')} left today` : `That’s your ${p.limit} for today`}</b>{p.limit === 5 ? 'Five' : p.limit} more tomorrow, or no limit with Global.</p>
          <Btn onClick={p.upgrade}>Get Global</Btn>
        </div>
      )}
      <div className="dk-sg">
        {p.subjects.map((s) => (
          <button key={s.name} type="button" onClick={() => p.onSubject(s.name)}>
            <Art name={s.name} h={140} /><b>{s.name}</b>
            <span>{s.total ? `${s.solved.toLocaleString('en')} of ${s.total.toLocaleString('en')} solved` : 'Counting questions'}{s.solved > 0 && <strong>{Math.max(1, Math.round((s.solved / Math.max(1, s.total)) * 100))}%</strong>}</span>
            <Meter v={(s.solved / Math.max(1, s.total)) * 100} n={58} w="100%" h={12} />
          </button>
        ))}
      </div>
    </Page>
  );
};

/** IELTS: one test from a list. */
export const PracticeTests = (p: { subject: string; tests: { id: string; name: string; note?: string; state: 'done' | 'open' | 'new' }[]; loading: boolean; onPick: (id: string) => void; onBack: () => void; onHistory: () => void }) => (
  p.loading ? <Loading rows={4} /> : (
    <Page narrow>
      <Back onClick={p.onBack}>Practice</Back>
      <H1 sub="Pick a test." right={<Btn q onClick={p.onHistory}>My results</Btn>}>{p.subject}</H1>
      {p.tests.length === 0 ? <Empty title="No tests here yet" action={<Btn onClick={p.onBack}>Other subjects</Btn>}>New ones are added through the year.</Empty>
        : p.tests.map((t) => <Row key={t.id} tall title={t.name} sub={t.note} onClick={() => p.onPick(t.id)} right={<>{t.state !== 'new' && <Tag tone={t.state === 'done' ? 'right' : 'acc'}>{t.state === 'done' ? 'Done' : 'Started'}</Tag>}<Icon n="go" s={18} w={2} /></>} />)}
    </Page>
  )
);

interface SetupProps {
  sections: string[]; subject: string; setSubject: (s: string) => void;
  topics: { name: string; count: number }[]; topicsLoading: boolean; topic: string; setTopic: (t: string) => void;
  count: number; setCount: (n: number) => void; limit: number | null;
  minutes: number; setMinutes: (n: number) => void;
  levels: { value: string; label: string }[]; level: string; setLevel: (l: string) => void;
  marking?: string; off?: boolean; onStart: () => void; onBack: () => void; upgrade: () => void; used?: { busy: boolean; refill: (wrongOnly: boolean) => void } | null;
}
const Block = ({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) => <div className="dk-fl"><h3>{title}{right}</h3>{children}</div>;
export const PracticeSetup = (p: SetupProps) => {
  const [all, setAll] = useState(false);
  const picked = p.topic && p.topic !== 'all';
  const some = p.topics.length > 14 && !all ? p.topics.filter((t, i) => i < 12 || t.name === p.topic) : p.topics;
  const level = p.levels.find((l) => l.value === p.level)?.label;
  return (
    <Page>
      <Back onClick={p.onBack}>Practice</Back>
      <H1>{p.subject} practice</H1>
      <div className="dk-st">
        <div>
          {p.sections.length > 1 && <Block title="Subject"><Pills label="Subject" items={p.sections.map((s) => ({ id: s, label: s }))} value={p.subject} onPick={p.setSubject} /></Block>}
          <Block title="Topic" right={p.topicsLoading ? <small>Loading topics</small> : undefined}>
            <Pills label="Topic" value={picked ? p.topic : 'all'} onPick={(t) => (t === '+' ? setAll(true) : p.setTopic(t))}
              items={[{ id: 'all', label: 'All topics' }, ...some.map((t) => ({ id: t.name, label: <>{t.name}<small>{t.count}</small></> })), ...(some.length < p.topics.length ? [{ id: '+', label: `${p.topics.length - some.length} more` }] : [])]} />
          </Block>
          <Block title="Questions" right={p.limit !== null ? <small>{plural(p.limit, 'free question')} left today. <Lk onClick={p.upgrade}>No limit with Global</Lk></small> : undefined}>
            <Seg label="Questions" items={[1, 5, 10, 15, 20, 25].map((n) => ({ id: n, label: n, disabled: p.limit !== null && n > p.limit }))} value={p.count} onPick={p.setCount} />
          </Block>
          <Block title="Time limit"><Seg label="Time limit" items={[10, 15, 20, 30, 45, 60].map((n) => ({ id: n, label: `${n} min` }))} value={p.minutes} onPick={p.setMinutes} /></Block>
          <Block title="Difficulty"><Seg label="Difficulty" items={p.levels.map((l) => ({ id: l.value, label: l.label }))} value={p.level} onPick={p.setLevel} /></Block>
          {p.used && (
            <div className="dk-say"><p><b>You’ve answered every question here</b>Bring them back and practise them again, or change the topic or the difficulty.</p>
              <Btn sm q busy={p.used.busy} onClick={() => p.used!.refill(true)}>Only the ones I got wrong</Btn><Btn sm busy={p.used.busy} onClick={() => p.used!.refill(false)}>Bring all back</Btn></div>
          )}
        </div>
        <aside className="dk-sm">
          <b>{p.count}</b><p>{p.count === 1 ? 'question' : 'questions'} on {picked ? p.topic.charAt(0).toLowerCase() + p.topic.slice(1) : p.subject.toLowerCase()}</p>
          <dl><div><dt>Time limit</dt><dd>{p.minutes} min</dd></div><div><dt>Difficulty</dt><dd>{level}</dd></div>{p.marking && <div><dt>Marking</dt><dd>{p.marking}</dd></div>}</dl>
          <Btn lg wide disabled={p.off || (p.limit !== null && p.count > p.limit)} onClick={p.onStart}>Start practice</Btn>
        </aside>
      </div>
    </Page>
  );
};

/* ---------- after a test ---------- */

export type Mark = 'right' | 'wrong' | 'skip';
interface SectionLine { name: string; score: number; correct: number; incorrect: number; skipped: number; accuracy: number; timeSecs: number; questionCount: number }
interface Side { score: number; correct: number; wrong: number; skipped: number }
export interface ResultProps {
  title: string; mode?: string; date?: string; score: number; max: number; per: { right: number; wrong: number };
  /** What each question brought, where that isn't the same for every wrong answer. Comes with a mixed order, so no parts to draw. */ points?: number[]; note?: string;
  totals: { right: number; wrong: number; skipped: number; total: number; accuracy: number; lost: number; seconds: number };
  marks: Mark[]; isMock: boolean; rank?: number | null; people?: number; percentile?: string | null;
  attempts: { id: string; label: string }[]; attempt: string; onAttempt: (id: string) => void;
  sections: SectionLine[]; topics: { name: string; right: number; total: number }[]; showDetail: boolean;
  onUpgrade: () => void; onDetail: () => void;
  best?: Side | null; average?: Side | null;
  board: { id: string; name: string; score: number; right: number; rank: number; me: boolean }[]; me?: { rank: number } | null;
  tab: 'summary' | 'leaderboard'; setTab: (t: 'summary' | 'leaderboard') => void;
  onDownload: () => void; onSolutions: () => void; onAgain?: () => void; onBack: () => void; videos: ReactNode; children?: ReactNode;
}
const Attempts = (p: ResultProps) => p.attempts.length > 1 ? (
  <label className="dk-try"><span className="sr-only">Attempt</span><select value={p.attempt} onChange={(e) => p.onAttempt(e.target.value)}>{p.attempts.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select><Icon n="down2" s={16} w={2} /></label>
) : null;

/** The score after every question, drawn as one line. */
const ScoreLine = ({ p }: { p: ResultProps }) => {
  const [per, setPer] = useState<'total' | 'section'>('total');
  const [at, setAt] = useState<number | null>(null);
  const n = p.marks.length;
  if (n < 5) return null;
  const starts: number[] = [];
  p.sections.reduce((s, x) => { starts.push(s); return s + x.questionCount; }, 0);
  const whole = !p.points && p.sections.length > 1 && p.sections.reduce((s, x) => s + x.questionCount, 0) === n;
  const run: number[] = [];
  p.marks.reduce((s, m, k) => {
    const from = per === 'section' && whole && starts.includes(k) ? 0 : s;
    const v = from + (p.points ? p.points[k] ?? 0 : m === 'right' ? p.per.right : m === 'wrong' ? p.per.wrong : 0);
    run.push(v); return v;
  }, 0);
  const top = Math.max(1, ...run), low = Math.min(0, ...run);
  const x = (k: number) => (k / n) * 1000, y = (v: number) => 176 - ((v - low) / (top - low)) * 160;
  const pieces = per === 'section' && whole ? starts.map((s, k) => run.slice(s, starts[k + 1] ?? n).map((v, j) => [s + j + 1, v])) : [run.map((v, k) => [k + 1, v])];
  const line = (pts: number[][]) => `M${x(pts[0][0] - 1)} ${y(0)}L${pts.map(([k, v]) => `${x(k)} ${y(v)}`).join('L')}`;
  const show = (v: number) => Number(v.toFixed(2));
  const cur = at === null ? null : { k: at + 1, v: run[at], m: p.marks[at] };
  return (
    <Section title="Your score through the test" right={whole ? <Seg label="Show" items={[{ id: 'total', label: 'Total' }, { id: 'section', label: 'Per section' }]} value={per} onPick={(v) => setPer(v as 'total' | 'section')} /> : undefined}>
      <div className="dk-line" onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - b.left) / b.width) * n)))); }} onMouseLeave={() => setAt(null)}>
        <svg viewBox="0 0 1000 192" preserveAspectRatio="none" role="img" aria-label={`Score after each question, ending at ${p.score} of ${p.max}`}>
          {[0, 0.5, 1].map((f) => <path key={f} className="g" d={`M0 ${y(low + (top - low) * f)}H1000`} vectorEffect="non-scaling-stroke" />)}
          {pieces.filter((pts) => pts.length).map((pts, k) => <g key={k}><path className="a" d={`${line(pts)}L${x(pts[pts.length - 1][0])} ${y(low)}L${x(pts[0][0] - 1)} ${y(low)}Z`} /><path className="l" d={line(pts)} vectorEffect="non-scaling-stroke" /></g>)}
        </svg>
        {cur ? <div className="dk-spot" style={{ left: `${(cur.k / n) * 100}%`, top: y(cur.v) }}><i /><span className={cx(cur.k > n * 0.75 && 'is-l')}>Question {cur.k}, {cur.m === 'skip' ? 'skipped' : cur.m}<b>{show(cur.v)}</b></span></div>
          : <div className="dk-spot" style={{ left: '100%', top: y(run[n - 1]) }}><i /></div>}
        {whole && <div className="dk-line-x">{p.sections.map((s, k) => s.questionCount > 0 && <span key={s.name} style={{ left: `${(starts[k] / n) * 100}%`, maxWidth: `${(s.questionCount / n) * 100}%` }}>{s.name}</span>)}</div>}
      </div>
    </Section>
  );
};

const Compared = ({ p }: { p: ResultProps }) => {
  const rows = [['You', p.score, true], ['Average', p.average?.score], ['Top score', p.best?.score]].filter((r) => r[1] !== undefined && r[1] !== null) as [string, number, boolean?][];
  if (rows.length < 2) return null;
  return <div className="dk-cp"><H2>Compared</H2>{rows.map(([t, v, me]) => <div key={t} className={me ? '' : 'z'}><p>{t}<b>{v}</b></p><Meter v={(v / Math.max(1, p.max)) * 100} n={56} w="100%" /></div>)}</div>;
};

const SectionTable = ({ p }: { p: ResultProps }) => p.sections.length === 0 ? null : (
  <div>
    <H2 right={p.showDetail && <Lk onClick={p.onDetail}>Time on each question</Lk>}>Sections</H2>
    {p.showDetail ? (
      <table><thead><tr><th>Section</th><th className="n">Right</th><th className="n">Wrong</th><th className="n">Skipped</th><th className="n">Time</th><th className="n">Marks</th></tr></thead>
        <tbody>{p.sections.filter((s) => s.questionCount).map((s) => <tr key={s.name}><td><b>{s.name}</b></td><td className="n">{s.correct}</td><td className="n">{s.incorrect}</td><td className="n">{s.skipped}</td><td className="n">{mins(s.timeSecs)}</td><td className="n"><b>{s.score}</b></td></tr>)}</tbody></table>
    ) : <div className="dk-say"><p><b>Which section cost you the most marks?</b>Marks, mistakes and time for each section come with Global.</p><Btn onClick={p.onUpgrade}>See plans</Btn></div>}
  </div>
);

const Score = ({ p }: { p: ResultProps }) => <b className="dk-hg">{p.score}<span>of {p.max}</span></b>;

/** Result of a practice set: just the score, the questions and what to do next. */
export const PracticeResult = (p: ResultProps) => {
  const { totals: t } = p;
  return (
    <Focus scroll left={<Leave label={p.title} onClick={p.onBack} />} right={<><Attempts {...p} /><button type="button" className="dk-lk dk-lk-i" onClick={p.onDownload}><Icon n="dl" />Save as PDF</button></>}>
      <div className="dk-rs">
        <div className="dk-sc">
          <div><p>Your score</p><Score p={p} /></div>
          <div className="dk-bars" role="img" aria-label={`${t.right} right, ${t.wrong} wrong, ${t.skipped} skipped`}>{p.marks.map((m, k) => <span key={k}><i className={m} /><small>{(p.marks.length <= 15 || k === 0 || (k + 1) % 5 === 0) && k + 1}</small></span>)}</div>
        </div>
        <div className="dk-rs-n"><Nums items={[{ n: t.right, t: 'right', tone: 'right' }, { n: t.wrong, t: t.lost ? `wrong, −${t.lost}` : 'wrong', tone: t.wrong ? 'wrong' : undefined }, { n: t.skipped, t: 'skipped' }, { n: mins(t.seconds || 0), t: 'time used' }, { n: `${t.accuracy}%`, t: 'accuracy' }]} /></div>
        <div className="dk-ac"><Btn lg onClick={p.onSolutions}>See solutions</Btn>{p.onAgain && <Btn lg q onClick={p.onAgain}>Practise {t.total} more</Btn>}</div>
        {p.topics.length > 0 && <Section title="Topics">{p.topics.map((x) => { const v = Math.round((x.right / x.total) * 100); return <Row key={x.name} title={x.name} sub={plural(x.total, 'question')} right={<><Meter v={v} n={40} w={176} /><strong className="dk-pc">{v}%</strong></>} />; })}</Section>}
        {p.sections.length > 1 && <Section><SectionTable p={p} /></Section>}
        {(p.best || p.average) && <Section className="is-half"><Compared p={p} /></Section>}
        {p.videos}
      </div>
      {p.children}
    </Focus>
  );
};

/** Result of a mock: inside the site, with ranking. */
export const MockResult = (p: ResultProps) => {
  const { totals: t } = p;
  const top = p.board.slice(0, 10);
  const mine = p.me || p.board.slice(10).find((e) => e.me);
  return (
    <Page>
      <Back onClick={p.onBack}>Mock tests</Back>
      <H1 sub={[p.mode, p.date, t.seconds ? `${mins(t.seconds)} used` : ''].filter(Boolean).join(', ')} right={<><Attempts {...p} /><IconBtn n="dl" label="Save as PDF" onClick={p.onDownload} /><Btn onClick={p.onSolutions}>See solutions</Btn></>}>{p.title}</H1>
      <Seg label="View" items={[{ id: 'summary', label: 'Result' }, { id: 'leaderboard', label: 'Ranking' }]} value={p.tab} onPick={p.setTab} />
      {p.tab === 'summary' ? (
        <>
          <div className="dk-tw"><Score p={p} /><Nums items={[{ n: t.right, t: 'right', tone: 'right' }, { n: t.wrong, t: t.lost ? `wrong, −${t.lost}` : 'wrong', tone: t.wrong ? 'wrong' : undefined }, { n: t.skipped, t: 'skipped' }, { n: `${t.accuracy}%`, t: 'accuracy' }, { n: p.rank || '–', t: p.rank ? `rank of ${p.people}` : 'rank' }]} /></div>
          {p.note && <p className="dk-mut" style={{ marginTop: 14 }}>{p.note}</p>}
          <ScoreLine p={p} />
          <section className={cx('dk-sec', (p.best || p.average) && 'dk-two')}><SectionTable p={p} /><Compared p={p} /></section>
          {p.videos}
        </>
      ) : (
        <Section>
          {p.board.length ? (
            <table className="dk-rkt"><thead><tr><th style={{ width: 80 }}>Rank</th><th>Student</th><th className="n">Right answers</th><th className="n">Marks</th></tr></thead>
              <tbody>
                {top.map((e) => <tr key={e.id} className={e.me ? 'me' : ''}><td><b>{e.rank}</b></td><td><b>{e.me ? 'You' : e.name}</b></td><td className="n">{e.right}</td><td className="n"><b>{e.score}</b></td></tr>)}
                {mine && <tr className="me"><td><b>{mine.rank}</b></td><td><b>You</b></td><td className="n">{t.right}</td><td className="n"><b>{p.score}</b></td></tr>}
              </tbody></table>
          ) : <Empty title={p.rank === null || p.rank === undefined ? 'We’re working out your rank' : 'You’re the first'}>{p.rank === null || p.rank === undefined ? 'It usually takes a few minutes. Come back to this page.' : 'Nobody else has taken this mock yet.'}</Empty>}
          {p.board.length > 0 && <p className="dk-mut" style={{ marginTop: 18 }}>The ten best students, each with their best attempt.{p.percentile && ` You did better than ${p.percentile}%.`}</p>}
        </Section>
      )}
      {p.children}
    </Page>
  );
};

/* ---------- time on every question ---------- */

export interface Timed { n: number; mark: Mark; secs: number; section: string; topic?: string }
interface AnalysisProps { /** The test didn't let you turn back. */ noReturn?: boolean; title: string; onBack: () => void; onSolutions: () => void; onQuestion: (n: number) => void; questions: Timed[]; topics: [string, { correct: number; incorrect: number; skipped: number }][] }
const ms = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const long = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ''}`);
export const Analysis = (p: AnalysisProps) => {
  const [at, setAt] = useState<number | null>(null);
  const qs = p.questions;
  const max = Math.max(60, ...qs.map((q) => q.secs));
  const step = max > 480 ? 120 : 60;
  const avg = (m: Mark) => { const l = qs.filter((q) => q.mark === m && q.secs > 0); return l.length ? l.reduce((s, q) => s + q.secs, 0) / l.length : 0; };
  const slow = [...qs].sort((a, b) => b.secs - a.secs)[0];
  const first = qs.filter((q) => q.mark !== 'right' && q.secs > 0).sort((a, b) => b.secs - a.secs).slice(0, 5);
  const heads = qs.map((q, k) => (k === 0 || qs[k - 1].section !== q.section ? { k, t: q.section } : null)).filter(Boolean) as { k: number; t: string }[];
  const [r, w] = [avg('right'), avg('wrong')];
  const said = { right: 'right', wrong: 'wrong', skip: 'skipped' } as const;
  return (
    <Page>
      <Back onClick={p.onBack}>Result</Back>
      <H1 sub="Tall bars took longer. Green is right, red is wrong, grey is skipped." right={<Btn onClick={p.onSolutions}>See solutions</Btn>}>{p.title}, question by question</H1>
      {slow?.secs > 0 && (
        <>
          <div className="dk-tb" onMouseLeave={() => setAt(null)}>
            {Array.from({ length: Math.floor(max / step) }, (_, k) => <u key={k} style={{ bottom: `${(((k + 1) * step) / max) * 100}%` }}><span>{((k + 1) * step) / 60} min</span></u>)}
            {qs.map((q, k) => <button key={k} type="button" onMouseEnter={() => setAt(k)} onFocus={() => setAt(k)} onBlur={() => setAt(null)} onClick={() => p.onQuestion(q.n)} aria-label={`Question ${q.n}, ${said[q.mark]}, ${long(q.secs)}`}><i className={q.mark} style={{ height: `${Math.max(2, (q.secs / max) * 100)}%` }} /></button>)}
            {at !== null && <div className="dk-tb-t" style={{ left: `${((at + 0.5) / qs.length) * 100}%` }}>Question {qs[at].n}, {said[qs[at].mark]}<b>{long(qs[at].secs)}</b></div>}
          </div>
          {heads.length <= 8 && heads.length > 1 && <div className="dk-line-x is-flow">{heads.map((h, i) => <span key={h.k} style={{ left: `${(h.k / qs.length) * 100}%`, maxWidth: `${(((heads[i + 1]?.k ?? qs.length) - h.k) / qs.length) * 100}%` }}>{h.t}</span>)}</div>}
          <div className="dk-3n">
            <div><b>{long(slow.secs)}</b><p>The longest question, number {slow.n}{slow.topic ? ` on ${slow.topic.toLowerCase()}` : ''}. {slow.mark === 'skip' ? 'You skipped it.' : `It was ${slow.mark}.`}</p></div>
            {r > 0 && <div><b>{long(r)}</b><p>Your average for a right answer.</p></div>}
            {w > 0 && <div><b>{long(w)}</b><p>Your average for a wrong one.{w > r * 1.2 && r > 0 ? ` When a question takes that long, skip it${p.noReturn ? '' : ' and come back'}.` : ''}</p></div>}
          </div>
        </>
      )}
      <div className={cx('dk-sec', first.length > 0 && 'dk-half')}>
        {first.length > 0 && <div><H2>Look at these first</H2>{first.map((q) => <Row key={q.n} lead={<b className="dk-qn">{q.n}</b>} title={q.topic || q.section} sub={`${said[q.mark]}, ${ms(q.secs)}`} right={<span className="dk-lk">See solution</span>} onClick={() => p.onQuestion(q.n)} />)}</div>}
        <div><H2>Topics</H2>{p.topics.map(([name, s]) => { const done = s.correct + s.incorrect; const v = done ? Math.round((s.correct / done) * 100) : 0; return <Row key={name} title={name} sub={`${s.correct} right, ${s.incorrect} wrong, ${s.skipped} skipped`} right={<><Meter v={v} n={28} w={110} /><strong className="dk-pc">{v}%</strong></>} />; })}</div>
      </div>
    </Page>
  );
};
