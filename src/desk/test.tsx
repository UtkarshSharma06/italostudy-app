import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MathText } from '@/components/MathText';
import QuestionMedia from '@/components/QuestionMedia';
import DiagramRenderer from '@/components/DiagramRenderer';
import { ReportQuestionDialog } from '@/components/ReportQuestionDialog';
import { Btn, cx, Icon, Lk, Modal, Seg, Tag, type IconName } from './kit';
import './test.css';

const LETTERS = 'ABCDEFGHIJ';
export const letter = (k?: number | null) => LETTERS[k ?? 0];

/** A page with nothing around it but its own bar: tests, results and solutions. */
export const Focus = ({ left, mid, right, children, foot, scroll }: { left?: ReactNode; mid?: ReactNode; right?: ReactNode; children: ReactNode; foot?: ReactNode; scroll?: boolean }) => (
  <div className={cx('dk dk-fc', scroll && 'is-scroll')}>
    <header><div>{left}</div><div>{mid}</div><div>{right}</div></header>
    <main>{children}</main>
    {foot && <footer>{foot}</footer>}
  </div>
);
export const Leave = ({ label, onClick, icon = 'x' }: { label: ReactNode; onClick: () => void; icon?: IconName }) => (
  <button type="button" className="dk-leave" onClick={onClick}><Icon n={icon} s={22} w={2} /><b>{label}</b></button>
);
/** One thing to say, in the middle of an empty page. */
export const Notice = ({ title, children, actions, top }: { title: ReactNode; children?: ReactNode; actions?: ReactNode; top?: ReactNode }) => (
  <div className="dk dk-note"><div>{top}<h1>{title}</h1>{children && <p>{children}</p>}{actions && <div className="dk-note-a">{actions}</div>}</div></div>
);
export const Opening = ({ children = 'Opening your test' }: { children?: ReactNode }) => (
  <div className="dk dk-note is-wait" role="status"><div><span className="dk-sweep" aria-hidden="true">{Array.from({ length: 24 }, (_, k) => <i key={k} style={{ animationDelay: `${k * 45}ms` }} />)}</span><h2>{children}</h2></div></div>
);

const MEDIA_TYPES = ['image', 'chart', 'graph', 'pie', 'bar', 'line', 'scatter', 'diagram', 'table'];
const mediaOf = (q: any) => {
  const m = q?.media;
  if (m && (m.url || m.imageUrl || m.image_url || m.src || m.image || m.data || m.table || m.rows || m.chart || m.diagram || m.svg || (m.description && MEDIA_TYPES.includes(m.type)))) return 'media';
  return q?.diagram ? 'diagram' : null;
};
/** The picture, chart or table that belongs to a question. */
export const Media = ({ q }: { q: any }) => {
  const kind = mediaOf(q);
  if (!kind) return null;
  return <div className="dk-media">{kind === 'media' ? <QuestionMedia media={q.media} /> : <DiagramRenderer diagram={q.diagram} />}</div>;
};

export interface Cell { index: number; answered?: boolean; flagged?: boolean; current?: boolean; tone?: 'right' | 'wrong'; locked?: boolean }
export const Grid = ({ items, onPick, n = 5, strip }: { items: Cell[]; onPick: (index: number) => void; n?: number; strip?: boolean }) => {
  const box = useRef<HTMLDivElement>(null);
  const at = items.find((x) => x.current)?.index;
  useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('.c');
    if (strip && el && box.current) box.current.scrollLeft = el.offsetLeft - box.current.clientWidth / 2;
  }, [at, strip]);
  return (
    <div ref={box} className={cx('dk-ng', strip && 'is-strip')} style={strip ? undefined : { gridTemplateColumns: `repeat(${n},1fr)` }}>
      {items.map((x) => (
        <button key={x.index} type="button" disabled={x.locked} onClick={() => onPick(x.index)} aria-current={x.current || undefined}
          className={cx(x.answered && 'd', x.flagged && 'm', x.current && 'c', x.tone && `is-${x.tone}`)}
          aria-label={`Question ${x.index + 1}${x.tone ? `, ${x.tone}` : x.answered ? ', answered' : ', not answered'}${x.flagged ? ', marked to check' : ''}`}>{x.index + 1}</button>
      ))}
    </div>
  );
};

export interface Part { name: string; done: number; total: number; current: boolean; closed: boolean; onPick?: () => void }
const shortPart = (t: string) => {
  const s = t.toLowerCase();
  if (/reading|compreh/.test(s)) return 'Reading';
  if (/physics.*math/.test(s)) return 'Physics, maths';
  if (/math/.test(s)) return 'Maths';
  if (/reason|logic/.test(s)) return 'Reasoning';
  return t.length > 14 ? t.split(/[\s&,]+/)[0] : t;
};
export const Parts = ({ parts }: { parts: Part[] }) => (
  <div className="dk-parts">
    {parts.map((p) => (
      <button key={p.name} type="button" title={p.name} disabled={!p.onPick || p.current} onClick={p.onPick} className={cx(p.current && 'on', p.closed && 'is-closed')} aria-current={p.current ? 'step' : undefined}>
        <i><u style={{ width: `${p.closed ? 100 : (p.done / Math.max(1, p.total)) * 100}%` }} /></i>{shortPart(p.name)}
      </button>
    ))}
  </div>
);

interface QuestionProps {
  title: ReactNode;
  timer: ReactNode;
  onFinish: () => void;
  finishLabel?: string;
  parts?: Part[];
  q: any;
  /** Place in the test, or in the section when the exam has sections. */
  at: number;
  total: number;
  onAnswer: (index: number) => void;
  onFlag: () => void;
  onSave: () => void;
  onReport: (reason: string, details?: string) => Promise<void>;
  onFull: () => void;
  items: Cell[];
  onPick: (index: number) => void;
  strip?: boolean;
  note?: ReactNode;
  onBack: () => void;
  noBack: boolean;
  next: { label: string; run: () => void };
  children?: ReactNode;
}
/** One question of a practice test or a mock. */
export function QuestionPage(p: QuestionProps) {
  const [reporting, setReporting] = useState(false);
  const { q } = p;
  const text = useRef<HTMLDivElement>(null);
  const ask = useRef<HTMLDivElement>(null);
  useEffect(() => { ask.current?.scrollTo({ top: 0 }); }, [q.id]);
  useEffect(() => { text.current?.scrollTo({ top: 0 }); }, [q.passage]);
  const media = mediaOf(q);
  const split = Boolean(q.passage || media);
  const strip = p.strip || split;
  const answered = p.items.filter((x) => x.answered).length;
  const level = q.difficulty && q.difficulty !== 'mixed' && !p.parts ? `, ${String(q.difficulty).toLowerCase()}` : '';
  const steps = <><Btn q onClick={p.onBack} disabled={p.noBack}>Back</Btn><Btn onClick={p.next.run}>{p.next.label}</Btn></>;

  return (
    <Focus left={<b className="dk-fc-t">{p.title}</b>} mid={p.parts?.length ? <Parts parts={p.parts} /> : p.timer}
      right={<>{Boolean(p.parts?.length) && p.timer}<button type="button" className="dk-ib" onClick={p.onFull} title="Full screen" aria-label="Full screen"><Icon n="full" /></button><Btn q sm onClick={p.onFinish}>{p.finishLabel || 'Finish'}</Btn></>}
      foot={strip ? <><Grid items={p.items} onPick={p.onPick} strip /><span className="dk-mut">{p.note}</span><div>{steps}</div></> : undefined}>
      <div className={split ? 'dk-ex' : cx('dk-qb', strip && 'is-solo')}>
        {split && <div className="dk-ps" ref={text}>{q.passage && <MathText className="dk-ps-t" content={q.passage} />}<Media q={q} /></div>}
        <div className="dk-qs" ref={ask}>
          <div className="dk-qt">
            <span>Question {p.at + 1} of {p.total}{level}</span>
            {q.is_reported_by_user ? <em>Reported</em> : <button type="button" onClick={() => setReporting(true)}><Icon n="warn" s={19} />Report</button>}
            <button type="button" className={cx(q.is_marked && 'am')} aria-pressed={Boolean(q.is_marked)} onClick={p.onFlag}><Icon n="flag" s={19} />{q.is_marked ? 'Marked' : 'Mark'}</button>
            <button type="button" className={cx(q.is_saved && 'on')} aria-pressed={Boolean(q.is_saved)} onClick={p.onSave}><Icon n="mark" s={19} />{q.is_saved ? 'Saved' : 'Save'}</button>
          </div>
          <MathText className={cx('dk-qh', (split || (q.question_text || '').length > 220) && 'is-small')} content={q.question_text || 'The text of this question is missing. Please report it.'} />
          <div className="dk-ops" role="group" aria-label="Answers">
            {(q.options as string[] || []).map((o, k) => (
              <button key={k} type="button" className={cx('dk-op', q.user_answer === k && 's')} aria-pressed={q.user_answer === k} onClick={() => p.onAnswer(k)}><i>{LETTERS[k]}</i><MathText content={o} /></button>
            ))}
          </div>
          {!strip && <div className="dk-ft">{steps}</div>}
        </div>
        {!strip && (
          <aside className="dk-rail">
            <h2>Questions<span>{answered} answered</span></h2>
            <Grid items={p.items} onPick={p.onPick} />
            <div className="dk-key"><p><i className="d" />Answered</p><p><i className="m" />Marked to check</p><p><i />Not answered</p></div>
          </aside>
        )}
      </div>
      <ReportQuestionDialog isOpen={reporting} onOpenChange={setReporting} onReport={p.onReport} />
      {p.children}
    </Focus>
  );
}

/** Asked before a test is handed in. */
export const HandIn = ({ open, onClose, items, busy, onSend, onGo }: { open: boolean; onClose: () => void; items: Cell[]; busy: boolean; onSend: () => void; onGo?: (index: number) => void }) => {
  const done = items.filter((x) => x.answered).length;
  const marked = items.filter((x) => x.flagged).length;
  const empty = items.length - done;
  const first = items.find((x) => !x.answered && !x.locked) || items.find((x) => x.flagged && !x.locked);
  return (
    <Modal open={open} onClose={onClose} title="Hand in your answers?" w={460}>
      <p>{done} answered{marked > 0 && `, ${marked} marked`}{empty > 0 && `, ${empty} empty. Empty ones count as skipped`}.</p>
      <div className="dk-hand" aria-hidden="true">{items.map((x) => <i key={x.index} className={x.flagged ? 'm' : x.answered ? 'd' : ''} />)}</div>
      <Btn wide q={!first} onClick={() => { onClose(); if (first) onGo?.(first.index); }}>{first ? `Go back to question ${first.index + 1}` : 'Go back'}</Btn>
      <Btn wide q={Boolean(first)} style={{ marginTop: 10 }} busy={busy} onClick={onSend}>Hand in</Btn>
    </Modal>
  );
};

/** The answers after the test: the right one, and the student's if it was wrong. */
export const Checked = ({ options, correct, chosen, html }: { options: string[]; correct: number; chosen?: number | null; html?: boolean }) => (
  <div className="dk-ops">
    {options.map((o, k) => {
      const right = k === correct;
      const wrong = !right && k === chosen;
      return <div key={k} className={cx('dk-op', right && 'r', wrong && 'w')}><i>{LETTERS[k]}</i><MathText content={o || ''} isHtml={html} />{right && <Icon n="ok" w={2.300} />}{wrong && <Icon n="x" w={2.300} />}{(right || wrong) && <span className="sr-only">{right ? 'Right answer' : 'Your answer, wrong'}</span>}</div>;
    })}
  </div>
);

interface SolutionProps {
  title: ReactNode;
  note?: ReactNode;
  onClose: () => void;
  filter?: ReactNode;
  /** Above the numbers, e.g. a choice of subject. */
  side?: ReactNode;
  items: Cell[];
  numbers?: number[];
  onPick: (index: number) => void;
  q: any;
  number: ReactNode;
  chosen?: number | null;
  /** null: the plan doesn't include explanations. */
  explanation: string | null;
  lock?: ReactNode;
  saved?: boolean;
  onSave?: () => void;
  onReport?: (reason: string, details?: string) => Promise<void> | void;
  onNext?: () => void;
  onBack?: () => void;
  html?: boolean;
  /** Nobody answered these, so there is nothing to colour. */
  plain?: boolean;
  children?: ReactNode;
}
/** One question with its answer explained. */
export function SolutionPage(p: SolutionProps) {
  const [reporting, setReporting] = useState(false);
  const { q } = p;
  const mid = useRef<HTMLDivElement>(null);
  const why = useRef<HTMLDivElement>(null);
  useEffect(() => { mid.current?.scrollTo({ top: 0 }); why.current?.scrollTo({ top: 0 }); }, [q?.id]);
  return (
    <Focus left={<Leave icon="back" label="Solutions" onClick={p.onClose} />} mid={p.filter} right={<span className="dk-mut">{p.note ?? p.title}</span>}>
      <div className="dk-sl">
        <div className="dk-rail">
          {p.side}
          <h2>Questions</h2>
          <Grid items={p.items} n={4} onPick={p.onPick} />
          {!p.plain && <div className="dk-key"><p><i className="r" />Right</p><p><i className="w" />Wrong</p><p><i />Skipped</p></div>}
        </div>
        <div ref={mid}>
          {q ? (
            <>
              <div className="dk-qt">
                <span>Question {p.number}{q.difficulty && q.difficulty !== 'mixed' ? `, ${String(q.difficulty).toLowerCase()}` : ''}</span>
                {p.onSave && <button type="button" className={cx(p.saved && 'on')} aria-pressed={p.saved} onClick={p.onSave}><Icon n="mark" s={19} />{p.saved ? 'Saved' : 'Save'}</button>}
                {p.onReport && (q.is_reported ? <em>Reported</em> : <button type="button" onClick={() => setReporting(true)}><Icon n="warn" s={19} />Report</button>)}
              </div>
              {q.passage && <details className="dk-pass" open={q.passage.length < 700}><summary>The text for this question</summary><MathText content={q.passage} isHtml={p.html} /></details>}
              <MathText className="dk-qh is-small" content={q.question_text || ''} isHtml={p.html} />
              <Media q={q} />
              <Checked options={q.options || []} correct={q.correct_index} chosen={p.chosen} html={p.html} />
              {p.chosen === null && <p className="dk-mut" style={{ marginTop: 16, fontSize: 16 }}>You skipped this one.</p>}
            </>
          ) : <p className="dk-mut" style={{ textAlign: 'center', padding: '90px 0', fontSize: 17 }}>No question here. Try another filter.</p>}
        </div>
        <div className="dk-wy" ref={why}>
          {q && <><h2>Why it’s {letter(q.correct_index)}</h2>{p.explanation === null ? p.lock : <MathText className="dk-wy-t" content={p.explanation} isHtml={p.html} />}</>}
          {(p.onNext || p.onBack) && <div className="dk-wy-b">{p.onBack && <Btn q onClick={p.onBack}>Back</Btn>}{p.onNext && <Btn onClick={p.onNext}>Next solution</Btn>}</div>}
        </div>
      </div>
      {p.onReport && <ReportQuestionDialog isOpen={reporting} onOpenChange={setReporting} onReport={async (r, d) => { await p.onReport!(r, d); setReporting(false); }} />}
      {p.children}
    </Focus>
  );
}

interface SolutionsProps {
  questions: any[]; shown: any[]; index: number; setIndex: (i: number) => void;
  filter: string; setFilter: (f: any) => void; right: number; wrong: number; skipped: number;
  subjects?: string[]; subject?: string; setSubject?: (s: string) => void;
  canExplain: boolean; saved: (id: string) => boolean;
  onSave: (q: any) => void; onReport: (q: any, reason: string, details?: string) => void; onUpgrade: () => void; onClose: () => void;
}
/** Every question of a finished test. */
export const Solutions = (p: SolutionsProps) => {
  const at = Math.min(p.index, Math.max(0, p.shown.length - 1));
  const q = p.shown[at];
  useEffect(() => { const before = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = before; }; }, []);
  const byNumber = new Map(p.shown.map((x, i) => [x.question_number - 1, i]));
  return (
    <div className="dk-top-most">
      <SolutionPage title="" note={`${p.right} of ${p.questions.length} right`} onClose={p.onClose} html
        filter={<Seg label="Show" value={p.filter} onPick={(f) => { p.setFilter(f); p.setIndex(0); }} items={[{ id: 'all', label: `All ${p.questions.length}` }, { id: 'correct', label: `Right ${p.right}` }, { id: 'incorrect', label: `Wrong ${p.wrong}` }, { id: 'skipped', label: `Skipped ${p.skipped}` }]} />}
        side={p.subjects && p.subjects.length > 2 && (
          <label className="dk-subj"><span className="sr-only">Subject</span><select value={p.subject} onChange={(e) => { p.setSubject?.(e.target.value); p.setIndex(0); }}>{p.subjects.map((s) => <option key={s} value={s}>{s === 'All' ? 'All subjects' : s}</option>)}</select></label>
        )}
        items={p.shown.map((x, i) => ({ index: x.question_number - 1, current: i === at, tone: x.user_answer === null ? undefined : x.user_answer === x.correct_index ? 'right' : 'wrong' }))}
        onPick={(n) => p.setIndex(byNumber.get(n) ?? 0)}
        q={q} number={q?.question_number} chosen={q?.user_answer}
        explanation={p.canExplain ? q?.explanation || 'We haven’t written an explanation for this question yet.' : null}
        lock={<div className="dk-locked"><p>Explanations for every question come with Global. You can still see your answer and the right one.</p><Btn onClick={p.onUpgrade}>See plans</Btn></div>}
        saved={q && p.saved(q.id)} onSave={q ? () => p.onSave(q) : undefined} onReport={q ? (r, d) => p.onReport(q, r, d) : undefined}
        onBack={at > 0 ? () => p.setIndex(at - 1) : undefined} onNext={at < p.shown.length - 1 ? () => p.setIndex(at + 1) : undefined} />
    </div>
  );
};
export { Lk, Tag };
