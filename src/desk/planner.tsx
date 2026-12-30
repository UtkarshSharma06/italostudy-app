import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { addDays, format, isSameDay, startOfWeek } from 'date-fns';
import { Btn, cx, H1, H2, Icon, Lk, mins, Modal, Page, plural, Row, Seg, Back } from './kit';
import { Calendar, Choices, Dial, Flow } from './flow';

type Level = 'weak' | 'medium' | 'strong';
type ExamId = 'imat' | 'cent-s' | 'til-i';
type Step = 'exam' | 'date' | 'hours' | 'levels' | 'target' | 'review';
interface Subject { name: string; subject: string; topics: string[]; minsPerDay?: number }
const EXAMS: { id: ExamId; title: string; text: string; of: number }[] = [
  { id: 'cent-s', title: 'CEnT-S', text: '65 questions, 140 minutes', of: 65 },
  { id: 'imat', title: 'IMAT', text: '60 questions, 100 minutes', of: 90 },
  { id: 'til-i', title: 'TIL-I', text: 'Engineering at Politecnico di Torino', of: 42 },
];
const STEPS: Step[] = ['exam', 'date', 'hours', 'levels', 'target', 'review'];
const LEVELS: { id: Level; label: string }[] = [{ id: 'weak', label: 'Weak' }, { id: 'medium', label: 'Medium' }, { id: 'strong', label: 'Strong' }];
const SHADES = ['#5a2fe0', '#7a55e8', '#9b7dff', '#b8a4f3', '#d3c8f8', '#e4ddfb'];
const examOf = (id?: ExamId | null) => EXAMS.find((e) => e.id === id) || EXAMS[0];
const weeks = (d: number) => plural(Math.max(1, Math.round(d / 7)), 'week');

interface SetupProps {
  step: Step; setStep: (s: Step) => void; onBack: () => void; onNext: () => void; ready: boolean; onSave: () => void; saving: boolean;
  exam: ExamId | null; setExam: (e: ExamId) => void; activeExam?: string; date: string; setDate: (d: string) => void; daysLeft: number; hours: number; setHours: (h: number) => void; bestHours: number;
  subjects: Subject[]; levels: Record<string, Level>; setLevel: (s: string, l: Level) => void; stats: Record<string, { accuracy: number; total: number }>; advice: (s: string) => Level | null; onFill: () => void;
  target: number; setTarget: (n: number) => void;
}
export function PlanSteps(p: SetupProps) {
  const at = STEPS.indexOf(p.step) + 1;
  const min = addDays(new Date(), 7);
  const [lo, hi] = p.exam === 'imat' ? [30, 90] : p.exam === 'til-i' ? [15, 42] : [20, 65];
  const flow = { at, of: STEPS.length, back: p.onBack, next: p.step === 'review' ? p.onSave : p.onNext, ready: p.ready, busy: p.saving, backLabel: p.step === 'exam' ? 'Cancel' : undefined };
  const own = EXAMS.filter((e) => p.activeExam?.includes(e.id));
  const only = own.length === 1 ? own[0].id : null;
  useEffect(() => { if (!p.exam && only) p.setExam(only); }, [p.exam, only]); // eslint-disable-line react-hooks/exhaustive-deps
  const extra = p.subjects.filter((s) => p.levels[s.subject] === 'weak').map((s) => s.name);
  if (p.step === 'exam') return <Flow key="exam" {...flow} title="Which exam is the plan for?" sub="Your hours follow what counts most in it."><Choices label="Exam" two={own.length !== 1} items={own.length ? own : EXAMS} value={p.exam} onPick={p.setExam} /></Flow>;
  if (p.step === 'date') return <Flow key="date" {...flow} title="What day is your exam?" sub="A plan needs at least 7 days."><Calendar value={p.date} onPick={p.setDate} min={min} /></Flow>;
  if (p.step === 'hours') return (
    <Flow key="hours" {...flow} title="How many hours a day can you study?" sub={p.daysLeft ? `With ${weeks(p.daysLeft)} left, ${p.bestHours} hours a day works well.` : undefined}>
      <Dial value={p.hours} set={p.setHours} min={1} max={8} step={0.5} major={1} unit={p.hours === 1 ? 'hour' : 'hours'} label="Hours a day" labels={[1, 2, 3, 4, 5, 6, 7, 8]} note={p.date && `About ${Math.round(p.hours * p.daysLeft)} hours before ${format(new Date(p.date), 'd MMMM')}.`} />
    </Flow>
  );
  if (p.step === 'levels') return (
    <Flow key="levels" {...flow} title="How are you at each subject?" sub={<>Weak subjects get more hours. {Object.keys(p.stats).length > 0 && <Lk onClick={p.onFill}>Fill in from my answers</Lk>}</>}>
      {p.subjects.map((s) => { const mine = p.stats[s.subject.toLowerCase()]; const best = p.advice(s.subject); return <Row key={s.subject} title={s.name} sub={mine ? `${mine.accuracy}% right in ${plural(mine.total, 'question')}${best ? `, so we’d say ${best}` : ''}` : undefined} right={<Seg label={s.name} items={LEVELS} value={p.levels[s.subject]} onPick={(l) => p.setLevel(s.subject, l)} />} />; })}
    </Flow>
  );
  if (p.step === 'target') return <Flow key="target" {...flow} title="What score do you want?" sub="You can aim higher later."><Dial value={p.target} set={p.setTarget} min={lo} max={hi} major={5} unit={`of ${examOf(p.exam).of}`} label="Target score" /></Flow>;
  const rows: [string, string, Step][] = [['Exam', `${examOf(p.exam).title}${p.date ? `, ${format(new Date(p.date), 'd MMMM yyyy')}` : ''}`, 'date'], ['Time', `${weeks(p.daysLeft)}, ${p.hours} ${p.hours === 1 ? 'hour' : 'hours'} a day`, 'hours'], ['Extra hours for', extra.length ? extra.join(', ') : 'No subject', 'levels'], ['Target', `${p.target} of ${examOf(p.exam).of}`, 'target']];
  return <Flow key="review" {...flow} nextLabel="Make my plan" title="Ready?" sub="You can edit the plan at any time."><div className="dk-rv">{rows.map(([k, v, s]) => <div className="dk-row" key={k}><span className="k">{k}</span><b>{v}</b><Lk onClick={() => p.setStep(s)}>Change</Lk></div>)}</div></Flow>;
}

const doneOn = (uid: string | undefined, d: Date): string[] => { try { return JSON.parse(localStorage.getItem(`study_completed_${uid}_${d.toISOString().split('T')[0]}`) || '[]'); } catch { return []; } };
const dayOfYear = (d: Date) => Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / 86400000);
interface PlanProps { uid?: string; plan: { exam: ExamId; examDate: string; hoursPerDay: number; targetScore: number }; daysLeft: number; phase: string; split: Subject[]; onEdit: () => void; onDelete: () => void }
/** The same daily tasks the dashboard shows, laid out over this week. */
export function PlanWeek(p: PlanProps) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const today = new Date();
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const week = Array.from({ length: 7 }, (_, k) => addDays(monday, k));
  const done = week.map((d) => doneOn(p.uid, d));
  const all = p.split.length * 7;
  const ticked = done.reduce((a, l) => a + l.filter((n) => p.split.some((s) => s.name === n)).length, 0);
  const split = [...p.split].sort((a, b) => (b.minsPerDay || 0) - (a.minsPerDay || 0));
  const name = p.phase.startsWith('Foundation') ? 'First the theory, then the questions.' : p.phase.startsWith('Practice') ? 'Mostly questions now, more of them on your weak subjects.' : 'Full mocks and quick revision until the exam.';
  let next = true;
  return (
    <Page>
      <Back to="/dashboard">Home</Back>
      <H1 sub={p.daysLeft > 0 ? `${weeks(p.daysLeft)} left, ${p.plan.hoursPerDay} ${p.plan.hoursPerDay === 1 ? 'hour' : 'hours'} a day${p.plan.targetScore ? `, target ${p.plan.targetScore} of ${examOf(p.plan.exam).of}` : ''}. ${name}` : 'Your exam date has passed. Edit the plan for the next one.'} right={<><Lk onClick={() => setAsking(true)} style={{ marginRight: 20 }}>Delete</Lk><Btn q onClick={p.onEdit}>Edit plan</Btn></>}>Study plan</H1>
      <div className="dk-wkh"><b>{format(monday, 'd MMMM')} to {format(week[6], 'd MMMM')}</b><span className="dk-mut">{ticked} of {all} done</span></div>
      <div className="dk-wk">{week.map((d, k) => {
        const now = isSameDay(d, today);
        return <div key={k} className={cx(now && 'is-now')}><p>{format(d, 'EEE d')}</p>{split.map((s) => {
          const ok = done[k].includes(s.name);
          const mark = now && !ok && next; if (mark) next = false;
          const body = <><b>{s.name}</b><span title={s.topics[dayOfYear(d) % s.topics.length]}>{s.topics[dayOfYear(d) % s.topics.length]}</span>{mins((s.minsPerDay || 0) * 60)}{ok && <Icon n="ok" s={17} w={2.4} />}</>;
          const css = { height: Math.max(74, (s.minsPerDay || 0) * 1.7 + 20) };
          return now ? <button type="button" key={s.subject} className={cx('dk-bl', ok && 'is-done', mark && 'is-next')} style={css} title={`Practise ${s.name}`} onClick={() => navigate(`/start-test?subject=${encodeURIComponent(s.subject)}&mode=practice`)}>{body}</button> : <div key={s.subject} className={cx('dk-bl', ok && 'is-done')} style={css}>{body}</div>;
        })}</div>;
      })}</div>
      {p.daysLeft > 0 && <section style={{ marginTop: 44 }}><H2 right="By weight in the test, plus your weak subjects">Where the hours go</H2><div className="dk-hrs">{split.map((s, k) => <div key={s.subject} style={{ flex: s.minsPerDay }}><i style={{ background: SHADES[k] || SHADES[5] }} /><b>{Math.max(1, Math.round(((s.minsPerDay || 0) * p.daysLeft) / 60))} h</b><span>{s.name}</span></div>)}</div></section>}
      <Modal open={asking} onClose={() => setAsking(false)} title="Delete this plan?" foot={<><Btn danger onClick={p.onDelete}>Delete plan</Btn><Btn q onClick={() => setAsking(false)}>Keep it</Btn></>}><p>Your results and saved questions stay.</p></Modal>
    </Page>
  );
}
