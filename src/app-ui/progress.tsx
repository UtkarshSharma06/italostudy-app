import type { ReactNode } from 'react';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Btn, Chips, Empty, Icon, KV, Meter, Note, Nums, Page, Section, Seg, Title } from './kit';

type Span = '7d' | '30d' | '6m';
interface Day { day: string; questions: number; score: number; accuracy: number }
interface Props {
  name?: string; /** Under a student's name, where a second title is one too many. */ embedded?: boolean; locked: boolean; upgrade: () => void; report: ReactNode;
  stats: { accuracy: string; timeSpent: string; verifiedSkills: string; percentile: string }; rank: number; points: number;
  days: Day[]; span: Span; setSpan: (s: Span) => void;
  subjects: { subject: string; accuracy: number; total: number }[]; subject: string | null; setSubject: (s: string) => void;
  topics: { topic: string; accuracy_percentage: number; total_answered?: number }[];
  mocks: { gross: number; penalty: number; net: number; skipped: number; wrong: number; correct: number };
  scores: { date: string; score: number }[]; unit: string;
  stages: { segment: string; accuracy: number; avgTime: number }[];
  answers: { time_spent: number; is_correct: boolean }[];
}

/** At most ten columns: single days for a week, otherwise several days added together. */
function columns(days: Day[]) {
  const size = Math.max(1, Math.ceil(days.length / 10));
  const out: { label: string; n: number }[] = [];
  for (let i = 0; i < days.length; i += size) out.push({ label: days[i].day, n: days.slice(i, i + size).reduce((sum, d) => sum + d.questions, 0) });
  return { cols: out, size };
}
const Bars = ({ items, unit = '' }: { items: { label: string; n: number }[]; unit?: string }) => {
  const top = Math.max(...items.map((x) => x.n), 1);
  const best = items.length - 1;
  return (
    <div className="au-cols">
      {items.map((x, k) => (
        <div key={k}><b>{items.length <= 7 || k === best ? `${x.n}${unit}` : ''}</b><i className={k === best ? 'f' : ''} style={{ height: Math.max(3, (Math.max(0, x.n) / top) * 96) }} /><small>{items.length <= 7 || k === 0 || k === best ? x.label : ''}</small></div>
      ))}
    </div>
  );
};
const STAGE: Record<string, string> = { Start: 'First quarter', Middle: 'Second quarter', Late: 'Third quarter', Final: 'Last quarter' };
const average = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);

export function Progress(p: Props) {
  const title = p.name ? `${p.name}’s progress` : 'Your progress';
  if (p.locked) {
    return (
      <Page>
        {!p.embedded && <Title>{title}</Title>}
        <Empty icon="bars" title={PURCHASES_ENABLED ? 'See where you lose marks' : 'Not in your plan'} action={PURCHASES_ENABLED ? <Btn onClick={p.upgrade}>See plans</Btn> : undefined}>
          {PURCHASES_ENABLED ? 'Accuracy by subject and topic, your rank, and how your mocks are going. It comes with a paid plan.' : 'Your plan doesn’t include the progress report.'}
        </Empty>
      </Page>
    );
  }
  const { cols, size } = columns(p.days);
  const timed = p.answers.filter((a) => a.time_spent > 1);
  const right = average(timed.filter((a) => a.is_correct).map((a) => a.time_spent));
  const wrong = average(timed.filter((a) => !a.is_correct).map((a) => a.time_spent));
  const won = p.mocks.net + p.mocks.penalty;
  const lostShare = won > 0 ? 100 - Math.round((p.mocks.net / won) * 100) : 0;
  const drop = p.stages.length ? p.stages[0].accuracy - p.stages[p.stages.length - 1].accuracy : 0;
  const byDate = new Map<string, number[]>();
  [...p.scores].reverse().forEach((s) => byDate.set(s.date, [...(byDate.get(s.date) || []), s.score]));
  const trend = [...byDate].map(([label, list]) => ({ label, n: Math.round((list.reduce((a, b) => a + b, 0) / list.length) * 10) / 10 })).slice(-10);
  return (
    <Page>
      <div className="au-title au-withend"><h1 className={p.embedded ? "sr-only" : undefined}>{title}</h1>{p.report}</div>
      <Nums items={[{ n: p.stats.accuracy, t: 'accuracy' }, { n: p.stats.timeSpent.replace('h', ' h'), t: 'studied' }, { n: p.rank ? `#${p.rank.toLocaleString('en')}` : '–', t: 'rank' }]} />
      <div className="au-gap"><KV k="Points" v={p.points.toLocaleString('en')} /><KV k="Skills checked" v={p.stats.verifiedSkills} /><KV k="You are in the top" v={p.stats.percentile} /></div>
      <Section title="Questions answered">
        <Seg small label="Time span" items={[{ id: '7d', label: '7 days' }, { id: '30d', label: '30 days' }, { id: '6m', label: '6 months' }]} value={p.span} onPick={p.setSpan} />
        {cols.some((c) => c.n) ? <><Bars items={cols} />{size > 1 && <p className="au-mut au-under">Each column is {size} days.</p>}</> : <p className="au-mut au-gap">No questions answered in this time.</p>}
      </Section>
      {p.subjects.length > 0 && (
        <Section title="Subjects">
          <div className="au-lines">
            {p.subjects.map((s) => <button type="button" key={s.subject} className="au-row" aria-pressed={p.subject === s.subject} onClick={() => p.setSubject(s.subject)}><span className="au-row-t"><b className={p.subject === s.subject ? 'is-now' : ''}>{s.subject}</b><small>{s.total ? `${s.total} answered` : 'Not started'}</small></span><Meter v={s.accuracy} w={92} /><strong>{s.total ? `${s.accuracy}%` : '–'}</strong></button>)}
          </div>
        </Section>
      )}
      {p.subject && p.topics.length > 0 && (
        <Section title={`Topics in ${p.subject}`}>
          {p.subjects.length > 1 && <div style={{ marginBottom: 6 }}><Chips scroll label="Subject" items={p.subjects.map((s) => ({ id: s.subject, label: s.subject }))} value={p.subject} onPick={p.setSubject} /></div>}
          <div className="au-lines">
            {p.topics.map((t, k) => { const v = Number(t.accuracy_percentage); return <div className="au-row" key={k}><span className="au-row-t"><b>{t.topic}</b><small>{v >= 80 ? 'Strong' : v >= 50 ? 'Getting better' : v > 0 ? 'Needs work' : 'Not started'}</small></span><Meter v={v} w={92} /><strong>{v ? `${v}%` : '–'}</strong></div>; })}
          </div>
        </Section>
      )}
      {trend.length > 0 ? (
        <>
          <Section title="Mock scores"><Bars items={trend} unit={p.unit === '%' ? '%' : ''} /></Section>
          <Section title="Marks in all your mocks">
            <KV k="Won" v={won.toFixed(1)} tone="right" /><KV k="Lost to wrong answers" v={p.mocks.penalty ? `−${p.mocks.penalty.toFixed(1)}` : '0'} tone={p.mocks.penalty ? 'wrong' : undefined} /><KV k="Kept" v={p.mocks.net.toFixed(1)} />
            <KV k="Right, wrong, skipped" v={`${p.mocks.correct}, ${p.mocks.wrong}, ${p.mocks.skipped}`} />
            <Note>{lostShare > 30 ? 'Wrong guesses cost you a lot. Leave a question empty when you’re not sure.' : lostShare > 15 ? 'Some guesses cost you marks. Skip the ones you can’t narrow down.' : 'You keep almost every mark you win.'}</Note>
          </Section>
          <Section title="Accuracy during a mock">
            <div className="au-lines">{p.stages.map((s) => <div className="au-row" key={s.segment}><span className="au-row-t"><b>{STAGE[s.segment] || s.segment}</b><small>{s.avgTime ? `${s.avgTime} seconds a question` : ' '}</small></span><Meter v={s.accuracy} w={92} /><strong>{s.accuracy}%</strong></div>)}</div>
            {drop > 15 && <Note icon="clock">Your accuracy falls by {Math.round(drop)} points by the end. Full timed mocks help with that.</Note>}
          </Section>
          {(right > 0 || wrong > 0) && <Section title="Time on a question"><KV k="When you’re right" v={`${right} seconds`} /><KV k="When you’re wrong" v={`${wrong} seconds`} /></Section>}
        </>
      ) : <div className="au-note"><Icon n="file" s={20} /><p>Take a mock to see your scores and where you lose marks.</p></div>}
    </Page>
  );
}
