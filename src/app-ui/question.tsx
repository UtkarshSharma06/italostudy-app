import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MathText } from '@/components/MathText';
import QuestionMedia from '@/components/QuestionMedia';
import DiagramRenderer from '@/components/DiagramRenderer';
import { ReportQuestionDialog } from '@/components/ReportQuestionDialog';
import { Bar, Btn, Cta, Icon, IconBtn, LinkBtn, Marks, Screen, Sheet, type Mark } from './kit';

const LETTERS = 'ABCDEFGHIJ';
const MEDIA_TYPES = ['image', 'chart', 'graph', 'pie', 'bar', 'line', 'scatter', 'diagram', 'table'];

export const clock = (seconds: number) => {
  const h = Math.floor(seconds / 3600);
  const rest = `${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return h ? `${h}:${rest}` : rest;
};

/** The picture, chart or table that belongs to a question. */
export function Media({ q }: { q: any }) {
  const m = q?.media;
  if (m && (MEDIA_TYPES.includes(m.type) || m.url || m.imageUrl || m.image_url || m.image || m.data || m.table)) return <div className="au-media"><QuestionMedia media={m} /></div>;
  return q?.diagram ? <div className="au-media"><DiagramRenderer diagram={q.diagram} /></div> : null;
}

/** A long text the question is about. It starts short so the question stays in view. */
export function Passage({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 420;
  return (
    <div className={`au-passage ${long && !open ? 'is-short' : ''}`}>
      <div><MathText content={text} /></div>
      {long && <LinkBtn onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Show less' : 'Read the whole text'}</LinkBtn>}
    </div>
  );
}

export interface PaletteItem { index: number; answered: boolean; flagged?: boolean; current: boolean }
export interface PaletteGroup { title?: string; items: PaletteItem[] }

export const Palette = ({ groups, onPick }: { groups: PaletteGroup[]; onPick: (index: number) => void }) => (
  <>
    {groups.map((g, k) => (
      <div key={k}>
        {g.title && <h3 className="au-h3">{g.title}</h3>}
        <div className="au-pal">
          {g.items.map((x) => (
            <button key={x.index} type="button" onClick={() => onPick(x.index)} aria-current={x.current || undefined}
              className={[x.answered && 'f', x.current && 'on', x.flagged && 'mk'].filter(Boolean).join(' ')}
              aria-label={`Question ${x.index + 1}${x.answered ? ', answered' : ', not answered'}${x.flagged ? ', marked to check' : ''}`}>{x.index + 1}</button>
          ))}
        </div>
      </div>
    ))}
  </>
);

interface QuestionProps {
  timer: ReactNode;
  onLeave?: () => void;
  onFinish?: () => void;
  finishing?: boolean;
  /** Hides the buttons next to the clock while something covers the question. */
  quiet?: boolean;
  /** Shown above the question, e.g. the section name. */
  heading?: ReactNode;
  q: any;
  at: number;
  total: number;
  answer: number | null | undefined;
  onAnswer: (index: number) => void;
  locked?: boolean;
  onFlag: () => void;
  onSave: () => void;
  saveOff?: boolean;
  onReport: (reason: string, details?: string) => Promise<void>;
  groups: PaletteGroup[];
  onPick: (index: number) => void;
  /** Extra lines in the list of questions, e.g. the exam's sections. */
  sheetTop?: ReactNode;
  onBack: () => void;
  next: { label: string; run: () => void; off?: boolean };
  finishLabel?: string;
  children?: ReactNode;
}

/** One question of a practice test or a mock. */
export function QuestionScreen(p: QuestionProps) {
  const [listOpen, setListOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const main = useRef<HTMLElement>(null);
  const { q } = p;
  useEffect(() => { main.current?.scrollTo({ top: 0 }); }, [q.id]);

  const all = p.groups.flatMap((g) => g.items);
  const answered = all.filter((x) => x.answered).length;
  const flagged = all.filter((x) => x.flagged).length;
  const marks: Mark[] = Array.from({ length: p.total }, (_, k) => (k === p.at ? 'now' : k < p.at ? 'done' : ''));
  const level = q.difficulty && q.difficulty !== 'mixed' ? `, ${String(q.difficulty).toLowerCase()}` : '';

  return (
    <Screen name="question" mainRef={main}
      bar={
        <div className="au-bar">
          {p.onLeave && <button type="button" data-android-back className="au-ib is-back" onClick={p.onLeave} aria-label="Leave the test"><Icon n="x" s={24} w={2} /></button>}
          <b className="au-clock" aria-label="Time left">{p.timer}</b>
          {!p.quiet && <span>
            <IconBtn n="grid" label="All questions" onClick={() => setListOpen(true)} />
            {p.onFinish && <LinkBtn onClick={p.onFinish} disabled={p.finishing}>{p.finishLabel || 'Finish'}</LinkBtn>}
          </span>}
        </div>
      }
      foot={
        <Cta two>
          <Btn soft onClick={p.onBack} disabled={p.at === 0}>Back</Btn>
          <Btn onClick={p.next.run} disabled={p.next.off} busy={p.finishing}>{p.next.label}</Btn>
        </Cta>
      }>
      <div className="au-pg au-q">
        <Marks marks={marks} />
        <div className="au-qh">
          <span>{p.heading && <b>{p.heading}</b>}Question {p.at + 1} of {p.total}{level}</span>
          {q.is_reported_by_user ? <em>Reported</em> : <IconBtn n="warn" label="Report this question" onClick={() => setReporting(true)} />}
          <IconBtn n="flag" label="Mark to check later" on={Boolean(all.find((x) => x.current)?.flagged)} onClick={p.onFlag} disabled={p.locked} />
          <IconBtn n={p.saveOff ? 'lock' : 'mark'} label="Save this question" on={Boolean(q.is_saved)} onClick={p.onSave} disabled={p.locked || p.saveOff} />
        </div>
        {q.passage && <Passage key={q.id} text={q.passage} />}
        <Media q={q} />
        <MathText className="au-qt" content={q.question_text || ''} />
        <div className="au-ans" role="group" aria-label="Answers">
          {(q.options as string[] || []).map((o, k) => (
            <button key={k} type="button" className={p.answer === k ? 'on' : ''} aria-pressed={p.answer === k} onClick={() => p.onAnswer(k)} disabled={p.locked}>
              <i>{LETTERS[k]}</i><MathText content={o} />
            </button>
          ))}
        </div>
      </div>

      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="All questions">
        {p.sheetTop}
        <Palette groups={p.groups} onPick={(i) => { p.onPick(i); setListOpen(false); }} />
        <div className="au-legend">
          <p><i className="f" />Answered, {answered}</p>
          {flagged > 0 && <p><i className="mk" />Marked to check, {flagged}</p>}
          <p><i />Not answered, {all.length - answered}</p>
        </div>
        {p.onFinish && <Btn onClick={() => { setListOpen(false); p.onFinish!(); }}>{p.finishLabel || 'Finish test'}</Btn>}
      </Sheet>
      <ReportQuestionDialog isOpen={reporting} onOpenChange={setReporting} onReport={p.onReport} />
      {p.children}
    </Screen>
  );
}

interface AnswersProps { options: string[]; correct: number; chosen?: number | null; html?: boolean }
/** The answers after the test: the right one, and the student's if it was wrong. */
export const Checked = ({ options, correct, chosen, html }: AnswersProps) => (
  <div className="au-ans is-small">
    {options.map((o, k) => {
      const right = k === correct;
      const wrong = !right && k === chosen;
      return (
        <div key={k} className={right ? 'r' : wrong ? 'w' : ''}>
          <i>{LETTERS[k]}</i><MathText content={o || ''} isHtml={html} />
          {right && <Icon n="ok" s={20} w={2.4} />}{wrong && <Icon n="x" s={18} w={2.4} />}
          {(right || wrong) && <span className="sr-only">{right ? 'Right answer' : 'Your answer, wrong'}</span>}
        </div>
      );
    })}
  </div>
);
export const letter = (k?: number | null) => LETTERS[k ?? 0];

interface SolutionProps {
  title: ReactNode;
  onClose: () => void;
  q: any;
  chosen?: number | null;
  /** null: the plan doesn't include explanations. */
  explanation: string | null;
  lock?: ReactNode;
  onSave?: () => void;
  saved?: boolean;
  onReport?: (reason: string, details?: string) => Promise<void> | void;
  barEnd?: ReactNode;
  list: ReactNode;
  onBack: () => void;
  onNext: () => void;
  first: boolean;
  last: boolean;
  html?: boolean;
  children?: ReactNode;
}
/** One question with its answer explained. */
export function SolutionScreen(p: SolutionProps) {
  const [listOpen, setListOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const main = useRef<HTMLElement>(null);
  const { q } = p;
  useEffect(() => { main.current?.scrollTo({ top: 0 }); setListOpen(false); }, [q?.id]);
  return (
    <Screen name="solution" mainRef={main}
      bar={
        <Bar title={p.title} onBack={p.onClose} asks>
          {p.barEnd}
          {p.onReport && q && !q.is_reported && <IconBtn n="warn" label="Report this question" onClick={() => setReporting(true)} />}
          {p.onSave && q && <IconBtn n="mark" label="Save this question" on={p.saved} onClick={p.onSave} />}
          <LinkBtn onClick={() => setListOpen(true)}>All</LinkBtn>
        </Bar>
      }
      foot={<Cta two><Btn soft onClick={p.onBack} disabled={p.first}>Back</Btn><Btn onClick={p.onNext} disabled={p.last}>Next</Btn></Cta>}>
      <div className="au-pg au-q">
        {q ? (
          <>
            {q.passage && <Passage key={q.id} text={q.passage} />}
            <MathText className="au-qt" content={q.question_text || ''} isHtml={p.html} />
            <Media q={q} />
            <Checked options={q.options || []} correct={q.correct_index} chosen={p.chosen} html={p.html} />
            {p.chosen === null && <p className="au-mut" style={{ marginTop: 4 }}>You skipped this one.</p>}
            <section className="au-sec">
              <h2>Why it’s {letter(q.correct_index)}</h2>
              {p.explanation === null ? p.lock : <MathText className="au-body" content={p.explanation} isHtml={p.html} />}
            </section>
          </>
        ) : <p className="au-mut" style={{ padding: '60px 0', textAlign: 'center' }}>No question matches this filter.</p>}
      </div>
      <Sheet open={listOpen} onClose={() => setListOpen(false)} title="All questions">{p.list}</Sheet>
      {p.onReport && <ReportQuestionDialog isOpen={reporting} onOpenChange={setReporting} onReport={async (r, d) => { await p.onReport!(r, d); setReporting(false); }} />}
      {p.children}
    </Screen>
  );
}

const IMAT_PARTS = [['Logical reasoning and general knowledge', 9], ['Biology', 23], ['Chemistry', 15], ['Physics and mathematics', 13]] as const;
/** The list of questions, split by subject when a test has several. */
export function groupQuestions(questions: any[], examType: string | undefined, current: number): PaletteGroup[] {
  const item = (q: any, index: number): PaletteItem => ({ index, answered: q.user_answer !== undefined && q.user_answer !== null, flagged: q.is_marked_for_review, current: index === current });
  const items = questions.map(item);
  if (/iat|imat/.test(examType?.toLowerCase() || '')) {
    let from = 0;
    return IMAT_PARTS.map(([title, n]) => { const g = { title, items: items.slice(from, from + n) }; from += n; return g; }).filter((g) => g.items.length);
  }
  const groups: { title: string; items: PaletteItem[] }[] = [];
  questions.forEach((q, i) => {
    const title = q.section_name || 'General';
    if (groups[groups.length - 1]?.title !== title) groups.push({ title, items: [] });
    groups[groups.length - 1].items.push(items[i]);
  });
  return groups.length > 1 ? groups : [{ items }];
}
