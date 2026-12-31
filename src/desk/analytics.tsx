import { isBocconi, testMarks, threeAnswers, wrongMark } from '@/lib/bocconi';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { cx, day, Empty, H1, H2, Btn, Lk, Loading, Meter, Nums, Page, plural, Row, Seg, Select } from './kit';
import { SubjectIcon } from './SubjectIcon';
import { by, tally, useRows, type Q } from './rows';
import './analytics.css';

interface Test { id: string; created_at: string; status?: string; total_questions: number; correct_answers: number | null; wrong_answers: number | null; skipped_answers: number | null; exam_type?: string; precise_score?: number | null }
interface Props {
  /** Under a student's name, for the consultant. */ embedded?: boolean; own: boolean; name?: string; loading: boolean; locked: boolean; upgrade: () => void; report: ReactNode;
  stats: { accuracy: string; timeSpent: string; verifiedSkills: string; percentile: string }; rank: number; points: number;
  /** Everything this exam has, in its own order. */ subjects: { subject: string; accuracy: number; total: number }[]; subject: string | null; setSubject: (s: string) => void; topics: { topic: string }[];
  /** Newest first. */ sets: Test[]; mocks: Test[]; exam?: string; scoring?: { correct: number; incorrect: number }; sections?: { name: string; questionCount: number; durationMinutes: number }[];
}

/* ---------- small parts ---------- */

const mark = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en', { maximumFractionDigits: 2 }).replace('-', '−');
const secs = (s: number) => (!s ? '–' : s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
const short = (d: string | Date) => day(d, { day: 'numeric', month: 'short' });
const same = (a: string, b: string) => a.toLowerCase().trim() === b.toLowerCase().trim();
const done = (t: Test) => (t.correct_answers || 0) + (t.wrong_answers || 0);
const start = (q: { subject: string; topic?: string }) => `/start-test?subject=${encodeURIComponent(q.subject)}${q.topic ? `&topic=${encodeURIComponent(q.topic)}` : ''}&count=10`;

interface Col { label: string; n: number; show?: string; tip?: string; on?: boolean; bad?: boolean }
/** Upright bars. With many of them, the figure is shown only under the pointer. */
const Cols = ({ items, h = 130, top }: { items: Col[]; h?: number; top?: number }) => {
  const [at, setAt] = useState<number | null>(null);
  const max = top ?? Math.max(...items.map((x) => x.n), 1), many = items.length > 10, every = Math.ceil(items.length / 7);
  return (
    <div className={cx('dk-an-cols', many && 'is-many')} onMouseLeave={() => setAt(null)}>
      {items.map((x, k) => (
        <div key={k} className={cx(x.on && 'on', x.bad && 'bad', at === k && 'at')} onMouseEnter={() => setAt(k)}>
          <span style={{ height: h }}>{(!many || at === k) && <b>{x.show ?? x.n}</b>}<i style={{ height: x.n > 0 ? Math.max(4, (x.n / max) * (h - 24)) : 3 }} /></span>
          <small>{many && k % every && at !== k ? '\u00a0' : <em>{x.label}</em>}</small>
          {at === k && x.tip && <p>{x.tip}</p>}
        </div>
      ))}
    </div>
  );
};

interface Dot { label: string; v: number; show: string; tip: string }
/** One line through time, with the figures under the pointer. */
const Line = ({ items, top, low = 0, h = 170, unit = '', label }: { items: Dot[]; top: number; low?: number; h?: number; unit?: string; label: string }) => {
  const [at, setAt] = useState<number | null>(null);
  const n = items.length, x = (k: number) => (n < 2 ? 50 : (k / (n - 1)) * 100), y = (v: number) => 8 + (1 - (v - low) / (top - low || 1)) * (h - 16);
  const cur = at ?? n - 1, c = items[cur];
  const path = items.map((d, k) => `${k ? 'L' : 'M'}${x(k)} ${y(d.v)}`).join('');
  return (
    <div className="dk-an-line" onMouseMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - b.left - 14) / (b.width - 28 - 44)) * (n - 1))))); }} onMouseLeave={() => setAt(null)}>
      <div style={{ height: h }}>
        {[low, (low + top) / 2, top].map((v) => <u key={v} style={{ top: y(v) }}><span>{mark(v)}{unit}</span></u>)}
        <div className="p">
          <svg viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" role="img" aria-label={`${label}: ${items.map((d) => `${d.label} ${d.show}`).join(', ')}`}>
            {n > 1 && <path className="a" d={`${path}L100 ${h - 8}L0 ${h - 8}Z`} />}{n > 1 && <path className="l" d={path} vectorEffect="non-scaling-stroke" />}
          </svg>
          {n <= 24 && items.map((d, k) => <i key={k} style={{ left: `${x(k)}%`, top: y(d.v) }} />)}
          {at !== null && <s style={{ left: `${x(cur)}%` }} />}
          <i className="on" style={{ left: `${x(cur)}%`, top: y(c.v) }} />
          {at !== null && <p className={cx(cur < n * 0.25 && 'is-s', cur > n * 0.75 && 'is-e')} style={{ left: `${x(cur)}%`, top: y(c.v) }}>{c.tip}<b>{c.show}</b></p>}
        </div>
      </div>
      <footer><span>{items[0].label}</span>{n > 1 && <span>{items[n - 1].label}</span>}</footer>
    </div>
  );
};

const Split = ({ right, wrong, skip, h = 10 }: { right: number; wrong: number; skip: number; h?: number }) => (
  <span className="dk-an-split" style={{ height: h }} role="img" aria-label={`${right} right, ${wrong} wrong, ${skip} skipped`} title={`${right} right, ${wrong} wrong, ${skip} skipped`}>
    {right > 0 && <i className="r" style={{ flex: right }} />}{wrong > 0 && <i className="w" style={{ flex: wrong }} />}{skip > 0 && <i style={{ flex: skip }} />}
  </span>
);
const Key = () => <span className="dk-an-key"><i className="r" />Right<i className="w" />Wrong<i />Skipped</span>;
const Hero = ({ title, n, sub, children }: { title: string; n: string; sub: ReactNode; children?: ReactNode }) => (
  <div className="dk-an-hero"><div><p className="dk-mut">{title}</p><b>{n}</b><span>{sub}</span></div>{children && <section>{children}</section>}</div>
);
const Pair = ({ children }: { children: ReactNode }) => <div className="dk-an-2">{children}</div>;
const Part = ({ title, right, note, children, wide }: { title: ReactNode; right?: ReactNode; note?: ReactNode; children: ReactNode; wide?: boolean }) => (
  <section className={cx(wide && 'dk-an-wide')}><H2 right={right}>{title}</H2>{note && <p className="dk-an-note">{note}</p>}{children}</section>
);

/* ---------- parts that both tabs use ---------- */

const PACE: [string, number, number][] = [['0 to 15 s', 0, 15], ['15 to 30', 15, 30], ['30 to 45', 30, 45], ['45 to 60', 45, 60], ['1 to 2 min', 60, 120], ['Over 2 min', 120, Infinity]];
const Pace = ({ rows }: { rows: Q[] }) => {
  const timed = rows.filter((q) => q.time > 1 && !q.skip);
  if (timed.length < 5) return null;
  const items = PACE.map(([label, a, b]) => ({ label, ...tally(timed.filter((q) => q.time > a && q.time <= b)) }));
  const best = items.filter((x) => x.n >= 8).sort((a, b) => b.acc - a.acc)[0];
  return <Part title="Accuracy by time spent" note={best ? `You get the most right when you spend ${best.label.replace(/ s$/, ' seconds').replace(/^(\d+ to \d+)$/, '$1 seconds').replace('Over', 'over').replace('min', 'minutes')} on a question.` : 'How often you’re right, by how long you took.'}><Cols top={100} items={items.map((x) => ({ label: x.label, n: x.acc, show: x.n ? `${x.acc}%` : '–', tip: plural(x.n, 'question'), on: x === best }))} /></Part>;
};
const Times = ({ rows }: { rows: Q[] }) => {
  const items = ([['Right', rows.filter((q) => q.right)], ['Wrong', rows.filter((q) => !q.right && !q.skip)], ['Skipped', rows.filter((q) => q.skip)]] as [string, Q[]][]).map(([t, r]) => ({ t, ...tally(r) })).filter((x) => x.time);
  if (!items.length) return null;
  const max = Math.max(...items.map((x) => x.time)), r = items.find((x) => x.t === 'Right'), w = items.find((x) => x.t === 'Wrong');
  const gap = r && w && r.right >= 5 && w.wrong >= 5 ? w.time - r.time : 0;
  return <Part title="Where your time goes" note={gap > 5 ? `A wrong answer takes you ${gap} seconds longer than a right one. When you’re stuck, move on and come back.` : gap < -5 ? `You’re ${-gap} seconds quicker on the ones you get wrong. Read those twice before you answer.` : 'Average time on one question.'}>
    {items.map((x) => <div key={x.t} className="dk-an-bar"><span>{x.t}</span><div><i className={x.t === 'Right' ? 'r' : x.t === 'Wrong' ? 'w' : ''} style={{ width: `${(x.time / max) * 100}%` }} /></div><b>{secs(x.time)}</b></div>)}
  </Part>;
};
const LEVELS = ['easy', 'medium', 'hard'];
const Levels = ({ rows }: { rows: Q[] }) => {
  const items = LEVELS.map((l) => ({ l, ...tally(rows.filter((q) => q.level === l)) })).filter((x) => x.n);
  if (!items.length) return null;
  return <Part title="By difficulty" right="Accuracy">{items.map((x) => <Row key={x.l} title={x.l[0].toUpperCase() + x.l.slice(1)} sub={`${x.right} right of ${x.right + x.wrong} answered${x.skip ? `, ${x.skip} skipped` : ''}`} right={<><Meter v={x.acc} n={30} w={140} h={12} /><strong>{x.right + x.wrong ? `${x.acc}%` : '–'}</strong></>} />)}</Part>;
};

/* ---------- practice ---------- */

const SPANS = [{ id: 7, label: '7 days' }, { id: 30, label: '30 days' }, { id: 182, label: '6 months' }];
const MOST = 120;
const HOURS: [string, string, number, number][] = [['Morning', '5 to 12', 5, 12], ['Afternoon', '12 to 17', 12, 17], ['Evening', '17 to 22', 17, 22], ['Night', '22 to 5', 22, 29]];
const add = (sets: Test[]) => { const right = sets.reduce((a, t) => a + (t.correct_answers || 0), 0), n = sets.reduce((a, t) => a + done(t), 0); return { right, n, sets: sets.length, acc: n ? Math.round((right / n) * 100) : 0 }; };

function Practice(p: Props & { sets: Test[] }) {
  const navigate = useNavigate();
  const [span, setSpan] = useState(30);
  const used = useMemo(() => p.sets.slice(0, MOST), [p.sets]);
  const { rows, failed } = useRows(used, p.own);
  const go = !p.embedded;
  // Opens on a subject you've practised. After that it's the one you picked.
  useEffect(() => {
    if (!rows?.length || rows.some((q) => same(q.subject, p.subject || ''))) return;
    const most = by(rows, (q) => q.subject).sort((a, b) => b.n - a.n)[0]; if (most) p.setSubject(most.name);
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = useMemo(() => {
    const size = span === 182 ? 7 : 1, end = new Date(); end.setHours(24, 0, 0, 0);
    return Array.from({ length: span / size }, (_, k) => {
      const to = new Date(end); to.setDate(to.getDate() - (span / size - 1 - k) * size); const from = new Date(to); from.setDate(from.getDate() - size);
      const x = add(p.sets.filter((t) => { const d = new Date(t.created_at); return d >= from && d < to; }));
      return { from, label: span === 7 ? day(from, { weekday: 'short' }) : short(from), when: size === 7 ? `Week of ${short(from)}` : short(from), ...x };
    });
  }, [p.sets, span]);
  const all = add(p.sets);
  if (!all.n) return <Empty title="No practice yet" action={go && <Btn onClick={() => navigate('/practice')}>Start practising</Btn>}>Finish a set and you’ll see your accuracy, your weak topics and your pace here. Mocks have their own tab.</Empty>;

  const last = [...p.sets].slice(0, 20).reverse();
  const now = add(p.sets.slice(0, 5)), before = add(p.sets.slice(5, 10)), move = now.acc - before.acc;
  const some = rows || [], t = tally(some);
  const names = [...p.subjects.map((s) => s.subject)]; by(some, (q) => q.subject).forEach((s) => { if (!names.some((n) => same(n, s.name))) names.push(s.name); });
  const subjects = names.map((name) => ({ name, ...tally(some.filter((q) => same(q.subject, name))) }));
  const pick = p.subject && names.some((n) => same(n, p.subject!)) ? p.subject : names[0];
  const seen = by(some.filter((q) => same(q.subject, pick || '')), (q) => q.topic).filter((x) => !same(x.name, pick || '')).sort((a, b) => b.n - a.n);
  const rest = p.topics.filter((x) => !seen.some((s) => same(s.name, x.topic)));
  const topics = by(some, (q) => (same(q.topic, q.subject) ? '' : q.topic)).filter((x) => x.right + x.wrong >= 4).map((x) => ({ ...x, subject: x.rows[0].subject }));
  const weak = topics.filter((x) => x.acc < 70).sort((a, b) => a.acc - b.acc || b.n - a.n).slice(0, 5), strong = topics.filter((x) => x.acc >= 70).sort((a, b) => b.acc - a.acc || b.n - a.n).slice(0, 5);
  const active = days.filter((d) => d.n);
  const hours = HOURS.map(([label, sub, a, b]) => ({ label, sub, ...add(p.sets.filter((x) => { const h = new Date(x.created_at).getHours(); return (h >= a && h < b) || h + 24 < b; })) }));
  const hour = hours.filter((x) => x.sets >= 3).sort((a, b) => b.acc - a.acc)[0];
  const week = add(p.sets.filter((x) => Date.now() - new Date(x.created_at).getTime() < 7 * 864e5));
  return (
    <>
      <Hero title="Practice accuracy" n={`${all.acc}%`} sub={before.n ? move ? `Last 5 sets ${now.acc}%, ${Math.abs(move)} ${Math.abs(move) === 1 ? 'point' : 'points'} ${move > 0 ? 'up on' : 'down on'} the 5 before` : `Last 5 sets ${now.acc}%, the same as the 5 before` : `${all.right} right of ${all.n} answered`}>
        {last.length > 1 && <><p className="dk-an-cap">{last.length < 20 ? 'Every set so far' : 'Your last 20 sets'}, right answers out of all questions</p><Line label="Set results" top={100} unit="%" h={160} items={last.map((x) => { const v = x.total_questions ? Math.round(((x.correct_answers || 0) / x.total_questions) * 100) : 0; return { label: short(x.created_at), v, show: `${v}%`, tip: `${short(x.created_at)}, ${x.correct_answers || 0} of ${x.total_questions}` }; })} /></>}
      </Hero>
      <div className="dk-an-nums"><Nums items={[{ n: all.n.toLocaleString('en'), t: 'questions answered' }, { n: p.sets.length.toLocaleString('en'), t: p.sets.length === 1 ? 'set' : 'sets' }, { n: week.n.toLocaleString('en'), t: 'answered this week' }, { n: rows ? secs(t.time) : '…', t: 'for one question' }, { n: p.sets.reduce((a, x) => a + (x.skipped_answers || 0), 0).toLocaleString('en'), t: 'skipped' }]} /></div>
      <Part wide title="Day by day" right={<Seg label="Time span" items={SPANS} value={span} onPick={(v) => setSpan(Number(v))} />}>
        {active.length ? (
          <div className="dk-an-2 is-in">
            <div><p className="dk-an-cap">Questions answered{span === 182 && ', each bar is a week'}</p><Cols items={days.map((d) => ({ label: d.label, n: d.n, tip: d.n ? `${d.when}, ${plural(d.sets, 'set')}` : d.when, on: true }))} /></div>
            <div><p className="dk-an-cap">Accuracy on the {span === 182 ? 'weeks' : 'days'} you practised</p>{active.length > 1 ? <Line label="Accuracy" top={100} unit="%" h={130} items={active.map((d) => ({ label: short(d.from), v: d.acc, show: `${d.acc}%`, tip: `${d.when}, ${d.right} of ${d.n}` }))} /> : <p>{active[0].acc}% on {short(active[0].from)}. The line starts once you’ve practised on two {span === 182 ? 'weeks' : 'days'}.</p>}</div>
          </div>
        ) : <p className="dk-mut">No practice in this time. Your next set shows up here.</p>}
      </Part>
      {!rows ? <div style={{ marginTop: 48 }}><Loading rows={5} /></div> : !rows.length ? <p className="dk-mut" style={{ marginTop: 40 }}>{failed ? 'Your subjects and topics didn’t load. Refresh the page to try again.' : 'There are no single questions saved for these sets, so there’s no split by subject.'}</p> : (
        <>
          <Pair>
            <Part title="Subjects" right="Accuracy">{subjects.map((s) => <Row key={s.name} className={cx('dk-an-s', !!pick && same(s.name, pick) && 'is-on')} lead={<SubjectIcon name={s.name} s={44} />} title={s.name} sub={s.n ? `${s.right + s.wrong} answered${s.time ? `, ${secs(s.time)} each` : ''}` : 'Not started'} onClick={() => p.setSubject(s.name)} right={s.right + s.wrong ? <><Meter v={s.acc} n={30} w={110} h={12} /><strong>{s.acc}%</strong></> : undefined} />)}</Part>
            {pick && <Part title={pick} right={go && <Lk onClick={() => navigate(start({ subject: pick }))}>Practise</Lk>}>
              {seen.map((x) => <Row key={x.name} title={x.name} right={<><Split {...x} /><strong>{x.right + x.wrong ? `${x.acc}%` : '–'}</strong></>} />)}
              {rest.length > 0 && <div className="dk-an-rest"><p>{seen.length ? 'Not started yet' : 'You haven’t started these topics'}</p><div>{rest.map((x) => go ? <button key={x.topic} type="button" onClick={() => navigate(start({ subject: pick, topic: x.topic }))}>{x.topic}</button> : <span key={x.topic}>{x.topic}</span>)}</div></div>}
              {!seen.length && !rest.length && <p className="dk-mut">There’s no topic list for this subject.</p>}
              {seen.length > 0 && <div style={{ marginTop: 14 }}><Key /></div>}
            </Part>}
          </Pair>
          {topics.length > 0 && <Pair>
            <Part title="Work on these first">{weak.length ? weak.map((x) => <Row key={x.name} lead={<SubjectIcon name={x.subject} s={36} />} title={x.name} sub={`${x.right} right of ${x.right + x.wrong}, ${x.subject}`} right={<><strong>{x.acc}%</strong>{go && <Btn q sm onClick={() => navigate(start({ subject: x.subject, topic: x.name }))}>Practise</Btn>}</>} />) : <p className="dk-mut">No topic is under 70%. Try a harder level.</p>}</Part>
            <Part title="Your strongest topics">{strong.length ? strong.map((x) => <Row key={x.name} lead={<SubjectIcon name={x.subject} s={36} />} title={x.name} sub={`${x.right} right of ${x.right + x.wrong}, ${x.subject}`} right={<strong>{x.acc}%</strong>} />) : <p className="dk-mut">Topics where you get 70% or more right are listed here.</p>}</Part>
          </Pair>}
          <Pair><Pace rows={rows} /><Times rows={rows} /></Pair>
          <Pair><Levels rows={rows} />
            {p.sets.length >= 4 && <Part title="When you practise" note={hour ? `Your best results come ${hour.label === 'Night' ? 'at night' : `in the ${hour.label.toLowerCase()}`}.` : 'Accuracy by the time you started.'}><Cols top={100} items={hours.map((x) => ({ label: `${x.label}, ${plural(x.sets, 'set')}`, n: x.acc, show: x.n ? `${x.acc}%` : '–', tip: `${x.sub} o’clock`, on: x === hour }))} /></Part>}
          </Pair>
          {p.sets.length > MOST && <p className="dk-an-note" style={{ marginTop: 28 }}>Subjects, topics, time and difficulty come from your last {MOST} sets. The figures at the top count all {p.sets.length}.</p>}
        </>
      )}
      <Part wide title="Latest sets" right={go && <Lk onClick={() => navigate('/history')}>All sets</Lk>}>
        {p.sets.slice(0, 6).map((x) => { const inside = by(some.filter((q) => q.test === x.id), (q) => q.subject), one = inside[0]; return <Row key={x.id} onClick={go ? () => navigate(`/results/${x.id}`) : undefined} lead={rows && one && <SubjectIcon name={inside.length > 1 ? '' : one.name} s={36} />} title={inside.length > 1 ? 'Mixed subjects' : one?.name || 'Practice set'} sub={`${day(x.created_at)}, ${plural(x.total_questions, 'question')}`} right={<><Split right={x.correct_answers || 0} wrong={x.wrong_answers || 0} skip={x.skipped_answers || 0} /><strong>{Math.round(((x.correct_answers || 0) / Math.max(1, x.total_questions)) * 100)}%</strong></>} />; })}
      </Part>
    </>
  );
}

/* ---------- mocks ---------- */

const PARTS = ['First quarter', 'Second', 'Third', 'Last quarter'];
function Mocks(p: Props & { blank: number; practice: Test[] }) {
  const navigate = useNavigate();
  const [one, setOne] = useState('all');
  const go = !p.embedded;
  const { rows, failed } = useRows(p.mocks, p.own, isBocconi(p.exam));
  const { rows: sets } = useRows(useMemo(() => p.practice.slice(0, MOST), [p.practice]), p.own);
  const won = p.scoring?.correct || 1, lost = Math.abs(p.scoring?.incorrect || 0);
  const off = (q: Q) => (q.right || q.skip ? 0 : Math.abs(wrongMark(p.exam, { correct: won, incorrect: -lost }, q.three ? [0, 0, 0] : [])));
  const allOff = (list: Q[]) => list.reduce((a, q) => a + off(q), 0);
  const mocks = useMemo(() => p.mocks.map((m) => ({ ...m, when: short(m.created_at), score: testMarks({ exam_type: p.exam, ...m }, { correct: won, incorrect: -lost }), of: m.total_questions * won, skip: Math.max(0, m.total_questions - done(m)) })), [p.mocks, won, lost]);
  const places = useMemo(() => {
    const size = new Map<string, number>(); (rows || []).forEach((q) => size.set(q.test, Math.max(size.get(q.test) || 0, q.at)));
    return (q: Q) => Math.min(3, Math.floor(((q.at - 1) / Math.max(1, size.get(q.test) || 1)) * 4));
  }, [rows]);
  if (!mocks.length) return <Empty title={p.blank ? 'No answers in your mocks yet' : 'No mocks yet'} action={go && <Btn onClick={() => navigate('/mock-exams')}>See the mocks</Btn>}>{p.blank ? `${plural(p.blank, 'mock')} went in without a single answer, so there’s nothing to measure. ` : ''}Take a full mock and you’ll see your score by section, what guessing costs you and where your accuracy drops.</Empty>;

  const best = mocks.reduce((a, b) => (b.score > a.score ? b : a)), line = [...mocks].slice(0, 12).reverse();
  const last = mocks[0], prev = mocks[1], move = prev ? last.score - prev.score : 0;
  const avg = mocks.reduce((a, m) => a + m.score, 0) / mocks.length;
  const chosen = one === 'all' ? mocks : mocks.filter((m) => m.id === one), many = chosen.length;
  const right = chosen.reduce((a, m) => a + (m.correct_answers || 0), 0), wrong = chosen.reduce((a, m) => a + (m.wrong_answers || 0), 0), skip = chosen.reduce((a, m) => a + m.skip, 0), n = right + wrong + skip;
  const total = chosen.reduce((a, m) => a + m.score, 0), took = Math.max(0, right * won - total);
  const ids = new Set(chosen.map((m) => m.id)), mine = (rows || []).filter((q) => ids.has(q.test));
  const order = (s: string) => { const k = (p.sections || []).findIndex((x) => same(x.name, s)); return k < 0 ? 99 : k; };
  const sections = by(mine, (q) => q.subject).sort((a, b) => order(a.name) - order(b.name)).map((s) => { const e = p.sections?.find((x) => same(x.name, s.name)); return { ...s, tests: new Set(s.rows.map((q) => q.test)).size, given: e?.questionCount && e.durationMinutes ? Math.round((e.durationMinutes * 60) / e.questionCount) : 0, score: s.right * won - allOff(s.rows) }; });
  const gap = (s: { n: number; score: number }) => 1 - s.score / Math.max(1, s.n * won);
  const worst = sections.length > 1 ? [...sections].sort((a, b) => gap(b) - gap(a))[0] : undefined;
  const parts = PARTS.map((label, k) => ({ label, ...tally(mine.filter((q) => places(q) === k)) })), share = (x: { right: number; n: number }) => (x.n ? Math.round((x.right / x.n) * 100) : 0);
  const drop = share(parts[0]) - share(parts[3]);
  const topics = by(mine, (q) => (same(q.topic, q.subject) ? '' : q.topic)).map((x) => ({ ...x, subject: x.rows[0].subject, cost: (x.wrong + x.skip) * won + allOff(x.rows) })).filter((x) => x.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, 6);
  const versus = by(rows || [], (q) => q.subject).sort((a, b) => order(a.name) - order(b.name)).map((m) => ({ name: m.name, mock: m, set: tally((sets || []).filter((q) => same(q.subject, m.name))) })).filter((x) => x.set.right + x.set.wrong >= 5 && x.mock.right + x.mock.wrong >= 3);
  const slips = [...versus].map((x) => ({ name: x.name, d: x.set.acc - x.mock.acc })).sort((a, b) => b.d - a.d)[0];
  const tail = many === 1 ? '' : ` over ${plural(many, 'mock')}`;
  return (
    <>
      <Hero title="Best mock score" n={mark(best.score)} sub={`of ${mark(best.of)}, on ${best.when}`}>
        {line.length > 1 && <><p className="dk-an-cap">{line.length < mocks.length ? `Your last ${line.length} mocks` : 'Every mock so far'}</p><Line label="Mock scores" h={160} low={Math.min(0, Math.floor(Math.min(...line.map((m) => m.score))))} top={Math.max(...line.map((m) => m.of))} items={line.map((m) => ({ label: m.when, v: m.score, show: mark(m.score), tip: `${m.when}, ${m.correct_answers || 0} right, ${m.wrong_answers || 0} wrong` }))} /></>}
      </Hero>
      <div className="dk-an-nums"><Nums items={[{ n: mocks.length, t: mocks.length === 1 ? 'mock' : 'mocks' }, { n: mark(Math.round(avg * 10) / 10), t: 'average score' }, { n: mark(last.score), t: 'latest score' }, ...(prev ? [{ n: move ? `${move > 0 ? '+' : ''}${mark(move)}` : '0', t: 'against the one before', tone: move > 0 ? 'right' as const : move < 0 ? 'wrong' as const : undefined }] : []), { n: rows ? secs(tally(rows).time) : '…', t: 'for one question' }]} /></div>
      {p.blank > 0 && <p className="dk-an-note" style={{ marginTop: 18 }}>{p.blank === 1 ? '1 mock went in without a single answer, so it isn’t counted.' : `${p.blank} mocks went in without a single answer, so they aren’t counted.`}</p>}

      <div className="dk-an-scope"><h2>Breakdown</h2>{mocks.length > 1 && <Select aria-label="Mock" value={one} onChange={(e) => setOne(e.target.value)}><option value="all">All {mocks.length} mocks together</option>{mocks.map((m) => <option key={m.id} value={m.id}>{day(m.created_at)}, {mark(m.score)} of {mark(m.of)}</option>)}</Select>}</div>
      <div className="dk-an-marks">
        <div><p>Marks won</p><b className="dk-right">{mark(right * won)}</b><span>{plural(right, 'right answer')}</span></div>
        <div><p>Lost to wrong answers</p><b className="dk-wrong">{lost ? `−${mark(took)}` : '0'}</b><span>{lost ? `${wrong} wrong, −${mark(lost)} each${isBocconi(p.exam) ? ` or ${threeAnswers} with three answers` : ''}` : `${wrong} wrong, no penalty in this exam`}</span></div>
        <div><p>Left blank</p><b>{mark(skip * won)}</b><span>marks in {plural(skip, 'skipped question')}</span></div>
        <div><p>{many === 1 ? 'Score' : 'Score, all added up'}</p><b>{mark(total)}</b><span>of {mark(n * won)}{tail}</span></div>
      </div>
      <Split right={right} wrong={wrong} skip={skip} h={24} />
      <div className="dk-an-keys"><Key /><span className="dk-mut">{lost > 0 && wrong > 0 ? right / Math.max(1, right + wrong) > lost / (won + lost) + 0.15 ? 'You gain more than you lose by answering. Skip only when you can’t rule out any option.' : 'You’re close to losing as much as you win by answering. Skip a question when you can’t rule out any option.' : ''}</span></div>

      {!rows ? <div style={{ marginTop: 40 }}><Loading rows={5} /></div> : !rows.length ? <p className="dk-mut" style={{ marginTop: 40 }}>{failed ? 'Your sections and topics didn’t load. Refresh the page to try again.' : 'There are no single questions saved for these mocks, so there’s no split by section.'}</p> : (
        <>
          {sections.length > 0 && <Part wide title="Section by section" note={worst && gap(worst) > 0.05 ? `Most room to gain: ${worst.name}, ${mark(worst.score)} of ${mark(worst.n * won)} marks.` : undefined}>
            <table className="dk-an-t"><thead><tr><th>Section</th><th>Answers</th><th className="n">Right</th><th className="n">Wrong</th><th className="n">Skipped</th><th className="n">Accuracy</th><th className="n">Per question</th><th className="n">Marks</th></tr></thead>
              <tbody>{sections.map((s) => <tr key={s.name}><td><span><SubjectIcon name={s.name} s={40} /><b>{s.name}</b></span></td><td><Split {...s} /></td><td className="n">{s.right}</td><td className="n">{s.wrong}</td><td className="n">{s.skip}</td><td className="n"><b>{s.right + s.wrong ? `${s.acc}%` : '–'}</b></td><td className="n">{secs(s.time)}{s.given > 0 && <small>of {secs(s.given)}</small>}</td><td className="n"><b>{mark(s.score)}</b><small>of {mark(s.n * won)}</small></td></tr>)}</tbody>
            </table>
          </Part>}
          <Pair>
            <Part title="From start to finish" note={drop > 8 ? `Your accuracy falls ${drop} points from the first quarter to the last.` : drop < -8 ? `Your accuracy climbs ${-drop} points from the first quarter to the last.` : 'Your accuracy holds to the end.'}><Cols top={100} items={parts.map((x, k) => ({ label: x.label, n: share(x), show: `${share(x)}%`, tip: `${x.right} of ${x.n}${x.time ? `, ${secs(x.time)} each` : ''}`, on: !(drop > 8 && k === 3), bad: drop > 8 && k === 3 }))} /></Part>
            <Pace rows={mine} />
          </Pair>
          <Pair><Times rows={mine} /><Levels rows={mine} /></Pair>
          <Pair>
            {topics.length > 0 && <Part title="Topics that cost you most" right="Marks">{topics.map((x) => <Row key={x.name} lead={<SubjectIcon name={x.subject} s={36} />} title={x.name} sub={[x.wrong && `${x.wrong} wrong`, x.skip && `${x.skip} skipped`].filter(Boolean).join(', ') + ` of ${x.n}`} right={<><strong className="dk-wrong">−{mark(x.cost)}</strong>{go && <Btn q sm onClick={() => navigate(start({ subject: x.subject, topic: x.name }))}>Practise</Btn>}</>} />)}</Part>}
            {versus.length > 0 && <Part title="Mocks against practice" right={<span className="dk-an-key"><i className="a" />Practice<i className="m" />Mocks</span>} note={slips && slips.d > 8 ? `${slips.name} drops ${slips.d} points when it’s a mock.` : 'Accuracy on the questions you answered.'}>
              {versus.map((x) => <div key={x.name} className="dk-an-vs"><SubjectIcon name={x.name} s={36} /><div><b>{x.name}</b><p><span><i className="a" style={{ width: `${x.set.acc}%` }} /></span>{x.set.acc}%</p><p><span><i className="m" style={{ width: `${x.mock.acc}%` }} /></span>{x.mock.acc}%</p></div></div>)}
            </Part>}
          </Pair>
        </>
      )}
      <Part wide title="Every mock">
        <table className="dk-an-t"><thead><tr><th>Date</th><th>Answers</th><th className="n">Right</th><th className="n">Wrong</th><th className="n">Skipped</th><th className="n">Accuracy</th><th className="n">Score</th>{go && <th />}</tr></thead>
          <tbody>{mocks.map((m) => <tr key={m.id}><td><b>{day(m.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}</b></td><td><Split right={m.correct_answers || 0} wrong={m.wrong_answers || 0} skip={m.skip} /></td><td className="n">{m.correct_answers || 0}</td><td className="n">{m.wrong_answers || 0}</td><td className="n">{m.skip}</td><td className="n">{Math.round(((m.correct_answers || 0) / done(m)) * 100)}%</td><td className="n"><b style={m === best ? { color: 'var(--acc)' } : undefined}>{mark(m.score)}</b><small>of {mark(m.of)}</small></td>{go && <td className="n"><Lk onClick={() => navigate(`/results/${m.id}`)}>See result</Lk></td>}</tr>)}</tbody>
        </table>
      </Part>
    </>
  );
}

/* ---------- the page ---------- */

export function Analytics(p: Props) {
  const [query, setQuery] = useSearchParams();
  const finished = (t: Test) => !/in_progress|abandoned/.test(t.status || '');
  const sets = useMemo(() => p.sets.filter((t) => finished(t) && done(t) > 0), [p.sets]);
  const mocks = useMemo(() => p.mocks.filter((t) => finished(t) && done(t) > 0), [p.mocks]);
  const blank = p.mocks.filter((t) => finished(t) && !done(t)).length;
  const tab = query.get('view') === 'mocks' ? 'mocks' : 'practice';
  const view = (() => {
    if (p.loading) return <Loading rows={4} />;
    if (p.locked) return (
      <Page>{!p.embedded && <H1>Analytics</H1>}
        <Empty title="See where you lose marks" action={<Btn onClick={p.upgrade}>See plans</Btn>}>Your accuracy in every subject and topic, the cost of guessing, and how your mocks are going. It comes with Global.</Empty>
      </Page>
    );
    return (
      <Page>
        {!p.embedded && <H1 right={p.report}>{p.name || 'Analytics'}</H1>}
        <div className="dk-an-tabs"><Seg label="Analytics for" items={[{ id: 'practice', label: <>Practice<small>{sets.length}</small></> }, { id: 'mocks', label: <>Mock tests<small>{mocks.length}</small></> }]} value={tab} onPick={(v) => setQuery((q) => { const n = new URLSearchParams(q); if (v === 'mocks') n.set('view', v); else n.delete('view'); return n; }, { replace: true })} /></div>
        {tab === 'practice' ? <Practice {...p} sets={sets} /> : <Mocks {...p} mocks={mocks} practice={sets} blank={blank} />}
        <Part wide title="Practice and mocks together"><Nums items={[{ n: p.stats.timeSpent.replace('h', ' h'), t: 'studied' }, { n: p.stats.accuracy, t: 'accuracy' }, { n: p.rank ? p.rank.toLocaleString('en') : '–', t: 'rank' }, { n: `Top ${p.stats.percentile}`, t: 'of students' }, { n: p.stats.verifiedSkills, t: 'topics checked' }, { n: p.points.toLocaleString('en'), t: 'points' }]} /></Part>
      </Page>
    );
  })();
  return p.embedded ? <div className="dk">{view}</div> : view;
}
