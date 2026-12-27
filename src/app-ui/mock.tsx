import type { ReactNode } from 'react';
import { Btn, Cta, Icon, Marks, Nums, Page, Row, Sheet, Title, useEscape } from './kit';

interface SectionsProps { sections: { number: number; name: string }[]; current: number; done: number[]; locked: boolean; onPick: (n: number) => void }
/** The exam's sections, above the list of questions. */
export const SectionList = (p: SectionsProps) => (
  <div className="au-list au-parts">
    {p.sections.map((s) => {
      const done = p.done.includes(s.number);
      const now = s.number === p.current;
      const shut = p.locked && s.number > p.current;
      return (
        <Row key={s.number} className="is-slim" title={s.name} disabled={p.locked} plain onClick={p.locked ? undefined : () => p.onPick(s.number)}
          right={done ? <span className="au-right"><Icon n="ok" s={20} w={2.4} /></span> : shut ? <Icon n="lock" s={18} /> : now ? <span className="au-dot" /> : undefined} />
      );
    })}
  </div>
);

interface DoneProps { at: number; of: number; name: string; next?: string; answered: number; skipped: number; marked: number; locks: boolean; busy: boolean; onNext: () => void; onStay: () => void }
/** After the last question of a section. The clock above it keeps running. */
export function SectionDone(p: DoneProps) {
  useEscape(!p.busy, p.onStay);
  return (
    <div className="au-over" role="dialog" aria-modal="true" data-state="open" aria-label={`Section ${p.at} is done`}>
      <Page>
        <Marks marks={Array.from({ length: p.of }, (_, k) => (k < p.at - 1 ? 'done' : k === p.at - 1 ? 'now' : ''))} />
        <Title sub={p.name}>{p.at < p.of ? `Section ${p.at} of ${p.of} is done` : 'That was the last section'}</Title>
        <Nums items={[{ n: p.answered, t: 'answered' }, { n: p.skipped, t: 'skipped' }, { n: p.marked, t: 'marked' }]} />
        {p.locks && <div className="au-note"><Icon n="lock" s={20} /><p>{p.next ? 'Once you go on, you can’t come back to this section.' : 'Once you finish, you can’t change your answers.'}</p></div>}
      </Page>
      <Cta note={<button type="button" className="au-link" onClick={p.onStay}>Check my answers</button>}><Btn onClick={p.onNext} busy={p.busy}>{p.next ? `Start ${p.next}` : 'Finish the mock'}</Btn></Cta>
    </div>
  );
}

export const LeftWarning = ({ open, count, onClose }: { open: boolean; count: number; onClose: () => void }): ReactNode => (
  <Sheet open={open} onClose={onClose} title="You left the exam">
    <p className="au-body au-mut">Switching to another app counts as a warning. This is warning {count} of 5. After the fifth, the exam is submitted.</p>
    <div className="au-stack"><Btn onClick={onClose}>Back to the exam</Btn></div>
  </Sheet>
);
