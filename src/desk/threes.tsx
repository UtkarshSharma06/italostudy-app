import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MathText } from '@/components/MathText';
import { ReportQuestionDialog } from '@/components/ReportQuestionDialog';
import { PER_PAGE } from '@/lib/bocconi';
import { Btn, cx, Icon, Modal } from './kit';
import { letter, Media } from './test';
import './desk.css';
import './test.css';
import './threes.css';

interface Props {
  title: ReactNode; timer: ReactNode; questions: any[];
  /** Place of the first question of this page in the whole test. */
  from: number; total: number;
  onAnswer: (at: number, option: number) => void; onSave: (at: number) => void; onReport: (at: number, reason: string, details?: string) => Promise<void>;
  /** Missing on the last page. */
  onNext?: () => void; onFinish: () => void; busy: boolean; children?: ReactNode;
}
const sourceOf = (q: any): string => q.passage || (q.media || q.diagram ? JSON.stringify(q.media || q.diagram) : '');

/** A page of three questions under one clock, for tests that don't let you turn back. Used on computers and phones. */
export function ThreesPage(p: Props) {
  const [reporting, setReporting] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => { main.current?.scrollTo({ top: 0 }); setAsking(false); setReporting(null); }, [p.from]);

  const pages = Math.ceil(p.total / PER_PAGE), page = p.from / PER_PAGE;
  const empty = p.questions.filter((q) => q.user_answer === null || q.user_answer === undefined).length;
  // Questions about the same text stand next to it together.
  const blocks: { source: string; list: { q: any; at: number }[] }[] = [];
  p.questions.forEach((q, k) => {
    const source = sourceOf(q), before = blocks[blocks.length - 1];
    if (source && before?.source === source) before.list.push({ q, at: p.from + k });
    else blocks.push({ source, list: [{ q, at: p.from + k }] });
  });
  const go = () => { setAsking(false); p.onNext?.(); };

  return (
    <div className="dk dk-th">
      <header>
        <b className="dk-fc-t">{p.title}</b>
        <div>{p.timer}<Btn q sm onClick={p.onFinish}>Finish</Btn></div>
        <span className="dk-th-p" role="img" aria-label={`Page ${page + 1} of ${pages}`}>{Array.from({ length: pages }, (_, k) => <i key={k} className={cx(k < page && 'd', k === page && 'c')} />)}</span>
      </header>
      <main ref={main} key={p.from}>
        {blocks.map(({ list }) => {
          const { q: first } = list[0];
          const aside = Boolean(first.passage) || list.length > 1;
          return (
            <section key={first.id} className={cx(aside && 'is-split')}>
              {aside && <div className="dk-th-s">{first.passage && <MathText className="dk-ps-t" content={first.passage} />}<Media q={first} /></div>}
              <div>
                {list.map(({ q, at }) => (
                  <article key={q.id} aria-label={`Question ${at + 1}`}>
                    <div className="dk-qt">
                      <span>Question {at + 1}</span>
                      {q.is_reported_by_user ? <em>Reported</em> : <button type="button" onClick={() => setReporting(at)}><Icon n="warn" s={18} />Report</button>}
                      <button type="button" className={cx(q.is_saved && 'on')} aria-pressed={Boolean(q.is_saved)} onClick={() => p.onSave(at)}><Icon n="mark" s={18} />{q.is_saved ? 'Saved' : 'Save'}</button>
                    </div>
                    <MathText className="dk-th-q" content={q.question_text || 'The text of this question is missing. Please report it.'} />
                    {!aside && <Media q={q} />}
                    <div className="dk-ops" role="group" aria-label={`Answers to question ${at + 1}`}>
                      {((q.options as string[]) || []).map((o, k) => (
                        <button key={k} type="button" className={cx('dk-op', q.user_answer === k && 's')} aria-pressed={q.user_answer === k} onClick={() => p.onAnswer(at, k)}><i>{letter(k)}</i><MathText content={o} /></button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </main>
      <footer>
        <p><b>Page {page + 1} of {pages}</b><span>{p.onNext ? 'You can’t come back to a page' : 'This is the last page'}</span></p>
        <Btn lg busy={p.busy} onClick={p.onNext ? () => (empty ? setAsking(true) : go()) : p.onFinish}>{p.onNext ? 'Next page' : 'Hand in'}</Btn>
      </footer>
      <Modal open={asking} onClose={() => setAsking(false)} title={empty === 1 ? 'One question is empty' : `${empty} questions are empty`} w={440}>
        <p style={{ marginBottom: 22 }}>You can’t come back to this page. An empty answer costs nothing, a wrong one takes marks off.</p>
        <Btn wide q onClick={() => setAsking(false)}>Stay on this page</Btn>
        <Btn wide style={{ marginTop: 10 }} onClick={go}>Go to the next page</Btn>
      </Modal>
      <ReportQuestionDialog isOpen={reporting !== null} onOpenChange={(open) => !open && setReporting(null)} onReport={async (reason: string, details?: string) => { if (reporting !== null) await p.onReport(reporting, reason, details); }} />
      {p.children}
    </div>
  );
}
