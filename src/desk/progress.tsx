import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { MathText } from '@/components/MathText';
import { cx, day, Empty, H1, H2, Icon, IconBtn, Btn, Lk, Loading, Meter, mins, Modal, Nums, Page, Pills, plural, Row, Search, Section, Seg, Spin } from './kit';
import { Checked, letter, Media } from './test';
import './courses.css';
import './mocks.css';
import './practice.css';
import './progress.css';

/* ---------- analytics ---------- */

interface Bar { label: string; n: number; show?: string; on?: boolean; bad?: boolean }
const Bars = ({ items, h = 130, top, sub }: { items: Bar[]; h?: number; top?: number; sub?: boolean }) => {
  const max = top ?? Math.max(...items.map((x) => x.n), 1);
  return <div className={cx('dk-cols', sub && 'is-sub')}>{items.map((x, k) => <div key={k} className={cx(x.on && 'on', x.bad && 'bad')}><b>{x.show ?? x.n}</b><i style={{ height: Math.max(4, (Math.max(0, x.n) / max) * h) }} /><small>{x.label}</small></div>)}</div>;
};
const BUCKETS: [string, number, number][] = [['0 to 15 s', 0, 15], ['15 to 30', 15, 30], ['30 to 45', 30, 45], ['45 to 60', 45, 60], ['1 to 2 min', 60, 120], ['Over 2 min', 120, Infinity]];
const STAGE: Record<string, string> = { Start: 'First quarter', Middle: 'Second', Late: 'Third', Final: 'Last quarter' };
const mark = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en', { maximumFractionDigits: 2 }).replace('-', '−');

type Span = '7d' | '30d' | '6m';
interface AnalyticsProps {
  /** Under a student's name, for the consultant. */ embedded?: boolean; name?: string; loading: boolean; locked: boolean; upgrade: () => void; report: ReactNode;
  stats: { accuracy: string; timeSpent: string; verifiedSkills: string; percentile: string }; rank: number; points: number;
  days: { day: string; questions: number }[]; span: Span; setSpan: (s: Span) => void;
  subjects: { subject: string; accuracy: number; total: number }[]; subject: string | null; setSubject: (s: string) => void;
  topics: { topic: string; accuracy_percentage: number; total_answered?: number }[];
  history: { id: string; completed_at: string; correct_answers: number | null; wrong_answers: number | null; total_questions: number }[]; scoring?: { correct: number; incorrect: number };
  mocks: { penalty: number; skipped: number; wrong: number; correct: number };
  stages: { segment: string; accuracy: number; avgTime: number }[]; answers: { time_spent: number; is_correct: boolean }[];
}
export function Analytics(p: AnalyticsProps) {
  const navigate = useNavigate();
  const view = (() => {
    if (p.loading) return <Loading rows={4} />;
    if (p.locked) return (
      <Page>{!p.embedded && <H1>Analytics</H1>}
        <Empty title="See where you lose marks" action={<Btn onClick={p.upgrade}>See plans</Btn>}>Your accuracy in every subject and topic, the cost of guessing, and how your mocks are going. It comes with Global.</Empty>
      </Page>
    );
    const won = p.scoring?.correct || 1, lost = -Math.abs(p.scoring?.incorrect || 0);
    const mocks = [...p.history].reverse().map((m) => ({ id: m.id, when: day(m.completed_at, { day: 'numeric', month: 'short' }), score: (m.correct_answers || 0) * won + (m.wrong_answers || 0) * lost, of: m.total_questions * won }));
    const best = mocks.reduce((a, b) => (b.score > (a?.score ?? -Infinity) ? b : a), undefined as (typeof mocks)[number] | undefined);
    const solved = p.subjects.reduce((a, s) => a + s.total, 0);
    const timed = p.answers.filter((a) => a.time_spent > 1);
    const pace = BUCKETS.map(([label, a, b]) => { const its = timed.filter((x) => x.time_spent > a && x.time_spent <= b); return { label, all: its.length, n: its.length ? Math.round((its.filter((x) => x.is_correct).length / its.length) * 100) : 0 }; });
    const fast = pace.filter((x) => x.all >= 5).sort((a, b) => b.n - a.n)[0];
    const worst = [...p.stages].sort((a, b) => a.accuracy - b.accuracy)[0];
    const drop = p.stages.length ? p.stages[0].accuracy - p.stages[p.stages.length - 1].accuracy : 0;
    const size = Math.max(1, Math.ceil(p.days.length / 15));
    const cols: Bar[] = []; for (let k = 0; k < p.days.length; k += size) cols.push({ label: p.days[k].day.split(' ').reverse().join(' '), n: p.days.slice(k, k + size).reduce((a, d) => a + d.questions, 0) });
    if (cols.length) cols[cols.length - 1].on = true;
    return (
      <Page>
        {!p.embedded && <H1 sub={[solved ? `${plural(solved, 'question')} answered` : 'No questions answered yet', mocks.length ? `${plural(mocks.length, 'mock')} taken` : ''].filter(Boolean).join(', ') + '.'} right={p.report}>{p.name ? p.name : 'Analytics'}</H1>}
        {best ? (
          <div className="dk-big"><div><p className="dk-mut">Best mock score</p><b>{mark(best.score)}</b><span>of {mark(best.of)}, on {best.when}</span></div>
            {mocks.length > 1 && <Bars sub h={130} items={mocks.slice(-8).map((m) => ({ label: m.when, n: m.score, show: mark(m.score), on: m === best }))} />}
          </div>
        ) : <Row title="Take a full mock to see your score here" sub="You’ll also see the cost of guessing and where your accuracy drops." right={<Btn sm onClick={() => navigate('/mock-exams')}>See the mocks</Btn>} />}
        <div className="dk-nn"><Nums items={[{ n: p.stats.accuracy, t: 'accuracy' }, { n: p.stats.timeSpent.replace('h', ' h'), t: 'studied' }, { n: p.rank ? p.rank.toLocaleString('en') : '–', t: 'rank' }, { n: `Top ${p.stats.percentile}`, t: 'of students' }, { n: p.stats.verifiedSkills, t: 'topics checked' }, { n: p.points.toLocaleString('en'), t: 'points' }]} /></div>
        <div className="dk-g2">
          <section><H2 right="Accuracy">Subjects</H2>{p.subjects.map((s) => <Row key={s.subject} className={cx(s.subject === p.subject && 'is-on')} title={s.subject} onClick={() => p.setSubject(s.subject)} right={s.total ? <><Meter v={s.accuracy} n={30} w={140} h={12} /><strong>{s.accuracy}%</strong></> : <span className="dk-mut">Not started</span>} />)}</section>
          {p.subject && <section><H2 right="Accuracy">{p.subject}</H2>{p.topics.length ? p.topics.map((t) => <Row key={t.topic} title={t.topic} right={t.total_answered ? <><Meter v={t.accuracy_percentage} n={30} w={140} h={12} /><strong>{t.accuracy_percentage}%</strong></> : <span className="dk-mut">Not started</span>} />) : <p className="dk-mut">There’s no topic list for this subject.</p>}</section>}
        </div>
        {mocks.length > 0 && (
          <>
            <div className="dk-g2">
              <section><H2 right={plural(mocks.length, 'mock')}>Cost of guessing</H2><b className="dk-los">{p.mocks.penalty ? `−${mark(p.mocks.penalty)}` : '0'}</b>
                <p>{p.mocks.wrong ? `marks lost on ${plural(p.mocks.wrong, 'wrong answer')}. Skip a question when you can’t rule out any option.` : 'marks lost. No wrong answers in your mocks so far.'}</p>
                <div className="dk-sb">{p.mocks.correct > 0 && <i style={{ flex: p.mocks.correct, background: 'var(--r)' }} />}{p.mocks.wrong > 0 && <i style={{ flex: p.mocks.wrong, background: 'var(--w)' }} />}{p.mocks.skipped > 0 && <i style={{ flex: p.mocks.skipped, background: 'var(--tick)' }} />}</div>
                <div className="dk-lgd"><span>{p.mocks.correct} right</span><span>{p.mocks.wrong} wrong</span><span>{p.mocks.skipped} skipped</span></div>
              </section>
              {timed.length > 0 && <section><H2 right={fast && `Best at ${fast.label.replace(' s', ' seconds')}`}>Time per question</H2><Bars h={130} top={100} items={pace.map((x) => ({ label: x.label, n: x.n, show: x.all ? `${x.n}%` : '–', on: x === fast }))} /></section>}
            </div>
            <div className="dk-g2">
              {p.stages.length > 0 && <section><H2 right={drop > 8 ? `${Math.round(drop)} points lower by the end` : 'Steady to the end'}>Through a mock</H2><Bars h={130} top={100} items={p.stages.map((s) => ({ label: STAGE[s.segment] || s.segment, n: s.accuracy, show: `${s.accuracy}%`, bad: drop > 8 && s === worst }))} /></section>}
              <Answered cols={cols} size={size} p={p} />
            </div>
          </>
        )}
        {!mocks.length && <div className="dk-g2"><Answered cols={cols} size={size} p={p} /></div>}
      </Page>
    );
  })();
  return p.embedded ? <div className="dk">{view}</div> : view;
}
const Answered = ({ cols, size, p }: { cols: Bar[]; size: number; p: AnalyticsProps }) => (
  <section><H2 right={<Seg label="Time span" items={[{ id: '7d' as Span, label: '7 days' }, { id: '30d' as Span, label: '30 days' }, { id: '6m' as Span, label: '6 months' }]} value={p.span} onPick={p.setSpan} />}>Questions answered</H2>
    {cols.some((c) => c.n) ? <><Bars sub h={122} items={cols.length > 8 ? cols.map((c, k) => ({ ...c, label: k % 4 && k !== cols.length - 1 ? '\u00a0' : c.label })) : cols} />{size > 1 && <p className="dk-mut" style={{ fontSize: 14, marginTop: 8 }}>Each bar is {size} days.</p>}</> : <p className="dk-mut" style={{ paddingTop: 20 }}>Nothing in this time. Your next set shows up here.</p>}
  </section>
);

interface ReportProps { open: boolean; onClose: () => void; subjects: string[]; picked: string[]; toggle: (s: string) => void; mocks: boolean; setMocks: (v: boolean) => void; busy: boolean; make: () => void }
export const ReportPick = (p: ReportProps) => (
  <Modal open={p.open} onClose={p.onClose} title="Download a report" foot={<><Btn busy={p.busy} disabled={!p.picked.length && !p.mocks} onClick={p.make}>{p.busy ? <><Spin s={18} />Making the PDF</> : 'Download PDF'}</Btn><Btn q onClick={p.onClose}>Close</Btn></>}>
    <p>Choose what goes in it.</p>
    <div style={{ marginTop: 14 }}>
      {p.subjects.map((s) => <label key={s} className="dk-ck"><input type="checkbox" checked={p.picked.includes(s)} onChange={() => p.toggle(s)} /><i><Icon n="ok" s={16} w={2.8} /></i>{s}</label>)}
      <label className="dk-ck"><input type="checkbox" checked={p.mocks} onChange={(e) => p.setMocks(e.target.checked)} /><i><Icon n="ok" s={16} w={2.8} /></i>Mock tests</label>
    </div>
  </Modal>
);

/* ---------- history ---------- */

interface Test { id: string; subject: string; topic?: string | null; difficulty?: string | null; total_questions?: number; correct_answers?: number | null; wrong_answers?: number | null; skipped_answers?: number | null; time_taken_seconds?: number | null; date: string; type?: string; status: string; score?: number | null; raw_score?: number; max_score?: number }
interface HistoryProps { loading: boolean; ielts: boolean; tab: string; setTab: (t: string) => void; practice: Test[]; mocks: Test[]; other: Test[]; open: (t: any) => void; limited: boolean; upgrade: () => void }
const when = (d: string) => { const a = new Date(d), n = new Date(); n.setHours(0, 0, 0, 0); const ago = Math.ceil((n.getTime() - a.getTime()) / 86400000); return ago <= 0 ? 'Today' : ago === 1 ? 'Yesterday' : day(d, { weekday: 'long', day: 'numeric', month: 'long', ...(a.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }); };
const share = (t: Test) => (t.total_questions ? Math.round(((t.correct_answers || 0) / t.total_questions) * 100) : 0);
export function History(p: HistoryProps) {
  const navigate = useNavigate();
  const [subject, setSubject] = useState('All');
  const [n, setN] = useState(20);
  if (p.loading) return <Loading />;
  const subjects = Array.from(new Set(p.practice.map((t) => t.subject)));
  const list = p.ielts ? p.other : p.practice.filter((t) => subject === 'All' || t.subject === subject);
  const spent = [...p.practice, ...p.mocks].reduce((a, t) => a + (t.time_taken_seconds || 0), 0);
  const avg = p.practice.length ? Math.round(p.practice.reduce((a, t) => a + share(t), 0) / p.practice.length) : 0;
  const best = p.mocks.reduce((a, t) => Math.max(a, t.raw_score ?? -Infinity), -Infinity);
  const tabs = p.ielts ? [['reading', 'Reading'], ['listening', 'Listening'], ['writing', 'Writing'], ['speaking', 'Speaking'], ['mock-exams', 'Mock tests']] : [['practice', 'Practice'], ['mock', 'Mock tests']];
  const mocking = p.tab === 'mock' || p.tab === 'mock-exams';
  let last = '';
  return (
    <Page>
      <H1 right={<Seg label="Show" items={tabs.map(([id, label]) => ({ id, label }))} value={p.tab} onPick={(t) => { p.setTab(t); setN(20); }} />}>History</H1>
      {!p.ielts && (p.practice.length > 0 || p.mocks.length > 0) && <div style={{ marginBottom: 30 }}><Nums items={[{ n: p.practice.length, t: p.practice.length === 1 ? 'set done' : 'sets done' }, { n: p.practice.length ? `${avg}%` : '–', t: 'average' }, { n: spent ? mins(spent) : '–', t: 'time spent' }, { n: p.mocks.length, t: p.mocks.length === 1 ? 'mock' : 'mocks' }]} /></div>}
      {p.tab === 'mock' ? p.mocks.length ? (
        <table className="dk-tbl"><thead><tr><th>Mock</th><th>Date</th><th className="n">Right</th><th className="n">Wrong</th><th className="n">Skipped</th><th className="n">Score</th><th /></tr></thead>
          <tbody>{p.mocks.slice(0, n).map((t) => <tr key={t.id} onClick={() => p.open(t)}><td><b>{t.subject}</b></td><td className="dk-mut">{day(t.date, { day: 'numeric', month: 'long' })}</td><td className="n">{t.correct_answers ?? '–'}</td><td className="n">{t.wrong_answers ?? '–'}</td><td className="n">{t.skipped_answers ?? '–'}</td><td className="n"><b className="m" style={t.raw_score === best ? { color: 'var(--acc)' } : undefined}>{t.raw_score !== undefined ? mark(t.raw_score) : '–'}</b></td><td className="n" style={{ width: 140 }}><Lk>See result</Lk></td></tr>)}</tbody>
        </table>
      ) : <Empty title="No mocks yet" action={<Btn onClick={() => navigate('/mock-exams')}>See the mocks</Btn>}>Your scores stay here, so you can compare them.</Empty>
        : list.length || (!p.ielts && p.practice.length) ? (
          <>
            {!p.ielts && subjects.length > 1 && <Pills label="Subject" items={[{ id: 'All', label: 'All subjects' }, ...subjects.map((s) => ({ id: s, label: s }))]} value={subject} onPick={(s) => { setSubject(s); setN(20); }} />}
            <div className="dk-hr">{list.slice(0, n).map((t) => {
              const d = when(t.date), head = d !== last; last = d;
              const waiting = t.status === 'pending' || t.status === 'evaluating';
              const topic = t.topic && !/^(all|all topics|mixed|general)$/i.test(t.topic) ? t.topic : null;
              return [
                head && <h3 key={`${t.id}d`} className="dk-dy">{d}</h3>,
                <div key={t.id} className="dk-row" onClick={() => p.open(t)}>
                  <span className="dk-row-t"><b>{topic || t.subject}{t.total_questions ? `, ${plural(t.total_questions, 'question')}` : ''}</b><small>{[topic && t.subject, t.difficulty && t.difficulty.toLowerCase()].filter(Boolean).join(', ').replace(/^\w/, (c) => c.toUpperCase())}</small></span>
                  {waiting ? <span className="dk-mut">Being checked</span> : <>
                    <span className="t">{t.time_taken_seconds ? `${Math.floor(t.time_taken_seconds / 60)}:${String(t.time_taken_seconds % 60).padStart(2, '0')}` : ''}</span>
                    {t.total_questions ? <Meter v={share(t)} n={34} w={150} h={12} label={`${share(t)}% right`} /> : null}<strong>{t.raw_score !== undefined ? mark(t.raw_score) : t.score ?? '–'}</strong></>}
                  <Lk>See result</Lk>
                </div>,
              ];
            })}</div>
            {!list.length && <p className="dk-mut" style={{ padding: '40px 0' }}>Nothing in this subject yet.</p>}
          </>
        ) : <Empty title={mocking ? 'No mocks yet' : 'Nothing here yet'} action={<Btn onClick={() => navigate(mocking ? '/mock-exams' : p.tab === 'writing' ? '/writing/lobby' : p.tab === 'speaking' ? '/speaking' : '/practice')}>{mocking ? 'See the mocks' : 'Start practising'}</Btn>}>Every set you finish is kept here with its solutions.</Empty>}
      {(p.tab === 'mock' ? p.mocks : list).length > n && <div style={{ textAlign: 'center', marginTop: 28 }}><Btn q onClick={() => setN(n + 20)}>Show more</Btn></div>}
      {p.limited && <div className="dk-pb" style={{ marginTop: 40, paddingRight: 22 }}><p><b>The free plan keeps your last two sets and mocks here.</b>With Global you see all of them, with every explanation.</p><Btn white onClick={p.upgrade}>See plans</Btn></div>}
    </Page>
  );
}

/* ---------- saved questions ---------- */

interface Saved { id: string; created_at: string; is_reported_by_user?: boolean; admin_message?: string | null; display: { subject: string; text: string; passage?: string; options?: string[]; correct_index?: number; explanation?: string; is_corrected?: boolean; media?: any; diagram?: any } }
const plainText = (t: string) => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
export function SavedQuestions({ items, onRemove }: { items: Saved[]; onRemove: (b: any) => void }) {
  const navigate = useNavigate();
  const [pick, setPick] = useState('all');
  const [search, setSearch] = useState('');
  const [old, setOld] = useState(false);
  const [n, setN] = useState(15);
  const [openId, setOpenId] = useState<string | null>(null);
  const [seeing, setSeeing] = useState(false);
  const pills = useMemo(() => {
    const count: Record<string, number> = {}; items.forEach((b) => { count[b.display.subject] = (count[b.display.subject] || 0) + 1; });
    const told = items.filter((b) => b.is_reported_by_user).length, fixed = items.filter((b) => b.is_reported_by_user && b.display.is_corrected).length;
    return [{ id: 'all', label: `All ${items.length}` }, ...(told ? [{ id: '#told', label: `Reported ${told}` }] : []), ...(fixed ? [{ id: '#fixed', label: `Fixed ${fixed}` }] : []), ...Object.entries(count).sort((a, b) => b[1] - a[1]).map(([s, k]) => ({ id: s, label: `${s} ${k}` }))];
  }, [items]);
  const want = search.trim().toLowerCase();
  const list = items.filter((b) => (pick === 'all' || (pick === '#told' ? b.is_reported_by_user : pick === '#fixed' ? b.is_reported_by_user && b.display.is_corrected : b.display.subject === pick)) && (!want || `${b.display.text} ${b.display.subject}`.toLowerCase().includes(want)))
    .sort((a, b) => (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) * (old ? -1 : 1));
  const open = items.find((b) => b.id === openId);
  const held = (b: Saved) => Boolean(b.is_reported_by_user && !b.display.is_corrected);
  const d = open?.display;
  return (
    <Page>
      <H1 sub={items.length ? `${items.length} to come back to.` : undefined} right={items.length > 0 && <Search value={search} onChange={setSearch} placeholder="Search saved questions" w={300} />}>Saved questions</H1>
      {!items.length ? <Empty title="Nothing saved yet" action={<Btn onClick={() => navigate('/practice')}>Start practising</Btn>}>Press Save on a question and it waits for you here.</Empty> : (
        <>
          <div className="dk-bar" style={{ margin: '0 0 18px' }}><Pills label="Show" items={pills} value={pick} onPick={(x) => { setPick(x); setN(15); }} />
            <label className="dk-sort"><select aria-label="Sort by" value={old ? 'old' : 'new'} onChange={(e) => setOld(e.target.value === 'old')}><option value="new">Newest first</option><option value="old">Oldest first</option></select><Icon n="down2" s={18} /></label></div>
          <div className="dk-sv">{list.slice(0, n).map((b) => (
            <div key={b.id} className="dk-row"><button type="button" className="dk-row-t" onClick={() => { setOpenId(b.id); setSeeing(false); }}><b><MathText content={plainText(b.display.text)} /></b><small>{b.display.subject}, saved {day(b.created_at)}</small></button>
              {b.is_reported_by_user && <span className="st" style={b.display.is_corrected ? { color: 'var(--r)' } : undefined}>{b.display.is_corrected ? 'You reported this, now fixed' : 'Reported, being checked'}</span>}
              <Lk onClick={() => { setOpenId(b.id); setSeeing(false); }}>Open</Lk>
              <IconBtn n="mark" on label={held(b) ? 'Stays here until we’ve checked your report' : 'Remove from saved'} disabled={held(b)} onClick={() => onRemove(b)} s={21} /></div>
          ))}</div>
          {!list.length && <Empty title="No question like that">Try another word or subject.</Empty>}
          {list.length > n && <div style={{ textAlign: 'center', marginTop: 28 }}><Btn q onClick={() => setN(n + 15)}>Show more</Btn></div>}
        </>
      )}
      <Modal open={Boolean(open)} onClose={() => setOpenId(null)} title={d?.subject} w={760} foot={d?.options?.length ? !seeing ? <Btn onClick={() => setSeeing(true)}>Show the answer</Btn> : <Btn q onClick={() => setOpenId(null)}>Close</Btn> : undefined}>
        {d && <div style={{ color: 'var(--ink)' }}>
          {open!.admin_message && <div className="dk-say" style={{ marginBottom: 18 }}><b>From the team: </b>{open!.admin_message}</div>}
          {d.passage && <details className="dk-pass" style={{ marginBottom: 16 }}><summary>The text for this question</summary><MathText content={d.passage} /></details>}
          <Media q={d} />
          <div className="dk-q-t"><MathText content={d.text} /></div>
          {d.options && (seeing ? <Checked options={d.options} correct={d.correct_index ?? 0} /> : <div className="dk-ops">{d.options.map((o, k) => <div key={k} className="dk-op"><i>{letter(k)}</i><MathText content={o || ''} /></div>)}</div>)}
          {seeing && d.explanation && <div className="dk-why"><h3>Why it’s {letter(d.correct_index)}</h3><MathText content={d.explanation} /></div>}
        </div>}
      </Modal>
    </Page>
  );
}
