import { useState } from 'react';
import { addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isBefore, isSameDay, isSameMonth, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { Bar, Btn, Chips, Cta, IconBtn, KV, LinkBtn, Meter, Page, PageBar, Ruler, Screen, Section, Title } from './kit';

type Level = 'weak' | 'medium' | 'strong';
type ExamId = 'imat' | 'cent-s' | 'til-i';
interface Subject { name: string; subject: string; topics: string[]; minsPerDay?: number }
const EXAMS: { id: ExamId; label: string; full: string }[] = [
  { id: 'imat', label: 'IMAT', full: 'Medicine in English' },
  { id: 'cent-s', label: 'CEnT-S', full: 'Science and health degrees in English' },
  { id: 'til-i', label: 'TIL-I', full: 'Engineering at Politecnico di Torino' },
];
const examName = (id?: string | null) => EXAMS.find((e) => e.id === id)?.label || 'Exam';
const LEVELS: { id: Level; label: string }[] = [{ id: 'weak', label: 'Weak' }, { id: 'medium', label: 'Okay' }, { id: 'strong', label: 'Strong' }];
const PHASE: Record<string, [string, string]> = {
  'Foundation Phase': ['Foundations', 'Learn the ideas in every subject.'],
  'Practice Phase': ['Practice', 'Many questions, mostly on your weak subjects.'],
  'Mock Sprint Phase': ['Mocks', 'Full timed mocks and quick revision.'],
};
const mins = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

const Split = ({ items }: { items: Subject[] }) => {
  const top = Math.max(...items.map((s) => s.minsPerDay || 0), 1);
  return <div className="au-lines">{items.map((s) => <div className="au-row" key={s.subject}><span className="au-row-t"><b>{s.name}</b></span><Meter v={((s.minsPerDay || 0) / top) * 100} w={92} /><strong className="au-min">{mins(s.minsPerDay || 0)}</strong></div>)}</div>;
};
const Phases = ({ start, total }: { start: Date; total: number }) => {
  const a = addDays(start, Math.floor(total * 0.4));
  const b = addDays(start, Math.floor(total * 0.8));
  return <><KV k="Foundations" v={`until ${format(a, 'd MMMM')}`} /><KV k="Practice" v={`until ${format(b, 'd MMMM')}`} /><KV k="Mocks" v="until your exam" /></>;
};

function Calendar({ value, onPick, min }: { value: string; onPick: (d: string) => void; min: Date }) {
  const [month, setMonth] = useState(startOfMonth(value ? new Date(value) : min));
  const days = eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) });
  return (
    <div className="au-cal">
      <div className="au-cal-h"><IconBtn n="back" label="Month before" disabled={isSameMonth(month, min)} onClick={() => setMonth(subMonths(month, 1))} /><b>{format(month, 'MMMM yyyy')}</b><IconBtn n="go" label="Month after" onClick={() => setMonth(addMonths(month, 1))} /></div>
      <div className="au-cal-d">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, k) => <small key={k}>{d}</small>)}
        {days.map((d) => {
          const id = format(d, 'yyyy-MM-dd');
          return isSameMonth(d, month) ? <button type="button" key={id} disabled={isBefore(d, min) && !isSameDay(d, min)} aria-pressed={id === value} aria-label={format(d, 'd MMMM yyyy')} onClick={() => onPick(id)}>{format(d, 'd')}</button> : <i key={id} />;
        })}
      </div>
    </div>
  );
}

interface CurrentProps { plan: { exam: ExamId; examDate: string; hoursPerDay: number; targetScore: number }; start: Date; total: number; daysLeft: number; phase: string; split: Subject[]; onDelete: () => void; onBack: () => void; onPractise: () => void }
export function CurrentPlan(p: CurrentProps) {
  const weeks = Math.max(1, Math.round(p.total / 7));
  const week = Math.min(weeks, Math.max(1, Math.floor((p.total - p.daysLeft) / 7) + 1));
  const [name, text] = PHASE[p.phase] || PHASE['Foundation Phase'];
  return (
    <>
      <PageBar title="Study plan" onBack={p.onBack}><LinkBtn onClick={p.onDelete}>New plan</LinkBtn></PageBar>
      <Page>
        {p.daysLeft > 0 ? <><Title sub={`${name}. ${text}`}>Week {week} of {weeks}</Title><Ruler n={weeks} at={week} label={`Week ${week} of ${weeks}`} /></> : <Title sub="Make a new plan for your next exam.">Your exam date has passed</Title>}
        <Section title="Every day"><Split items={p.split} /></Section>
        <Section title="Your plan"><KV k="Exam" v={examName(p.plan.exam)} /><KV k="Exam date" v={format(new Date(p.plan.examDate), 'd MMMM yyyy')} /><KV k="Study time" v={`${p.plan.hoursPerDay} h a day`} />{p.plan.targetScore ? <KV k="Target score" v={p.plan.targetScore} /> : null}</Section>
        <Section title="Stages"><Phases start={p.start} total={p.total} /></Section>
        <div className="au-gap"><Btn onClick={p.onPractise}>Start practising</Btn></div>
      </Page>
    </>
  );
}

type Step = 'exam' | 'date' | 'hours' | 'levels' | 'target' | 'review';
const STEPS: Step[] = ['exam', 'date', 'hours', 'levels', 'target', 'review'];
interface SetupProps {
  step: Step; onBack: () => void; onNext: () => void; ready: boolean; onSave: () => void; saving: boolean;
  exam: ExamId | null; setExam: (e: ExamId) => void; activeExam?: string;
  date: string; setDate: (d: string) => void; daysLeft: number; start: Date; total: number;
  hours: number; setHours: (h: number) => void; bestHours: number; split: Subject[];
  subjects: Subject[]; levels: Record<string, Level>; setLevel: (s: string, l: Level) => void; stats: Record<string, { accuracy: number; total: number }>; advice: (s: string) => Level | null; onFill: () => void;
  target: number; setTarget: (n: number) => void;
}
export function PlanSetup(p: SetupProps) {
  const at = STEPS.indexOf(p.step);
  const min = addDays(new Date(), 7);
  const [lo, hi] = p.exam === 'imat' ? [30, 90] : p.exam === 'til-i' ? [15, 42] : [20, 65];
  const [mid, high] = p.exam === 'imat' ? [46, 58] : [29, 38];
  return (
    <Screen name={`plan-${p.step}`} bar={<Bar title={`Step ${at + 1} of ${STEPS.length}`} onBack={p.onBack} close={at === 0} asks />}
      foot={<Cta>{p.step === 'review' ? <Btn busy={p.saving} onClick={p.onSave}>Save my plan</Btn> : <Btn disabled={!p.ready} onClick={p.onNext}>Continue</Btn>}</Cta>}>
      <Page>
        {p.step === 'exam' && <><Title sub="We split your time by what counts most in the exam.">Which exam is the plan for?</Title><div className="au-opts" role="radiogroup" aria-label="Exam">{EXAMS.filter((e) => !p.activeExam || p.activeExam.includes(e.id)).map((e) => <button type="button" role="radio" key={e.id} aria-checked={p.exam === e.id} onClick={() => p.setExam(e.id)}><span><b>{e.label}</b>{e.full}</span><i /></button>)}</div></>}
        {p.step === 'date' && <><Title sub="A plan needs at least 7 days.">When is your exam?</Title><Calendar value={p.date} onPick={p.setDate} min={min} />{p.date && <Section title={`${p.daysLeft} days left`}><Phases start={p.start} total={p.total} /></Section>}</>}
        {p.step === 'hours' && (
          <>
            <Title sub={p.date ? `With ${p.daysLeft} days left, ${p.bestHours} hours a day works well.` : undefined}>How long can you study a day?</Title>
            <Chips label="Hours a day" items={[1, 1.5, 2, 2.5, 3, 3.5, 4, 5].map((h) => ({ id: h, label: `${h} h` }))} value={p.hours} onPick={p.setHours} />
            {p.date && <Section title="What a day looks like"><Split items={p.split} /></Section>}
          </>
        )}
        {p.step === 'levels' && (
          <>
            <Title sub="Weak subjects get more time.">How are you in each subject?</Title>
            {Object.keys(p.stats).length > 0 && <Btn soft small onClick={p.onFill}>Fill in from my answers</Btn>}
            {p.subjects.map((s) => {
              const own = p.stats[s.subject.toLowerCase()];
              const best = p.advice(s.subject);
              return <div className="au-level" key={s.subject}><b>{s.name}</b><p>{own ? `${own.accuracy}% right in ${own.total} questions${best ? `. We suggest ${LEVELS.find((l) => l.id === best)!.label.toLowerCase()}` : ''}` : s.topics.slice(0, 3).join(', ')}</p><Chips label={s.name} items={LEVELS} value={p.levels[s.subject]} onPick={(l) => p.setLevel(s.subject, l)} /></div>;
            })}
          </>
        )}
        {p.step === 'target' && <><Title sub="You can aim higher later.">What score do you want?</Title><p className="au-big">{p.target}</p><p className="au-mut au-centre">{p.target >= high ? 'For the most wanted places' : p.target >= mid ? 'Competitive at most universities' : 'Enough for some universities'}</p><input className="au-range" type="range" aria-label="Target score" min={lo} max={hi} value={p.target} onChange={(e) => p.setTarget(Number(e.target.value))} /><div className="au-ends"><span>{lo}</span><span>{hi}</span></div></>}
        {p.step === 'review' && <><Title>Your plan</Title><KV k="Exam" v={examName(p.exam)} /><KV k="Exam date" v={p.date && format(new Date(p.date), 'd MMMM yyyy')} /><KV k="Days left" v={p.daysLeft} /><KV k="Study time" v={`${p.hours} h a day`} /><KV k="Target score" v={p.target} /><Section title="Every day"><Split items={p.split} /></Section><Section title="Stages"><Phases start={p.start} total={p.total} /></Section></>}
      </Page>
    </Screen>
  );
}
