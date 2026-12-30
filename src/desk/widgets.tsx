import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Btn, H2, Icon, IconBtn, Lk, Modal, plural, cx } from './kit';
import { bookName, openStore, picture, useShop, type Book } from './shop';
import './home.css';

/** A row of cards that scrolls sideways, with arrows when there is more to see. */
export function Shelf({ title, right, children, three, count }: { title: ReactNode; right?: ReactNode; children: ReactNode; three?: boolean; count: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<[boolean, boolean]>([false, false]);
  const look = () => { const e = ref.current; if (e) setAt([e.scrollLeft > 4, e.scrollLeft + e.clientWidth < e.scrollWidth - 4]); };
  useEffect(() => { look(); const r = new ResizeObserver(look); if (ref.current) r.observe(ref.current); return () => r.disconnect(); }, [count]);
  const go = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.75, behavior: 'smooth' });
  return (
    <section className="dk-sec">
      <H2 right={<span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{right}{(at[0] || at[1]) && <><IconBtn n="back" label="Back" disabled={!at[0]} onClick={() => go(-1)} /><IconBtn n="go" label="More" disabled={!at[1]} onClick={() => go(1)} /></>}</span>}>{title}</H2>
      <div ref={ref} onScroll={look} className={cx('dk-strip', three && 'is-3')}>{children}</div>
    </section>
  );
}

export function StoreShelf({ books }: { books: Book[] }) {
  const navigate = useNavigate();
  const shop = useShop();
  return (
    <Shelf title="From the book store" count={books.length} right={<Lk onClick={() => navigate('/bookstore')}>Open the store</Lk>}>
      {books.map((b) => {
        const own = shop.has(b);
        return (
          <div key={b.id}>
            {b.images?.[0] && <img src={picture(b.images[0], 480)} alt="" loading="lazy" />}<b>{bookName(b)[0]}</b><small>{bookName(b)[1]}</small>
            <div className="dk-ends">{own ? <span className="dk-mut">Yours</span> : <span><strong>{shop.price(b)}</strong> {shop.was(b) && <s>{shop.was(b)}</s>}</span>}<Btn q sm onClick={() => (own ? navigate('/bookstore') : openStore(b))}>{own ? 'Open' : 'Buy'}</Btn></div>
          </div>
        );
      })}
    </Shelf>
  );
}

export interface CourseTile { id: string; img?: string | null; title: string; note: string; act: string; onAct: (e: any) => void; onOpen: () => void; busy?: boolean; done?: boolean }
export function CourseShelf({ items, onAll, title = 'Video courses' }: { items: CourseTile[]; onAll: () => void; title?: string }) {
  return (
    <Shelf title={title} three count={items.length} right={<Lk onClick={onAll}>All courses</Lk>}>
      {items.map((c) => (
        <div key={c.id}>
          <button type="button" className="dk-vid" onClick={c.onOpen} aria-label={c.title}>{c.img && <img src={picture(c.img, 720)} alt="" loading="lazy" />}</button><b>{c.title}</b>
          <div className="dk-ends"><span className="dk-mut">{c.note}</span><Btn q sm busy={c.busy} disabled={c.done} onClick={c.onAct}>{c.act}</Btn></div>
        </div>
      ))}
    </Shelf>
  );
}

export interface Clip { id: string; title: string; text?: string; img: string; open: boolean; onOpen: () => void; course?: { price?: string; onOpen: () => void } }
/** The first video large, the others in a row under it. */
export function Lessons({ clips, title }: { clips: Clip[]; title: string }) {
  const [first, ...rest] = clips;
  const thumb = (c: Clip) => <button type="button" className="dk-vid" onClick={c.onOpen} aria-label={`Watch ${c.title}`}><img src={c.img} alt="" loading="lazy" /><i>{c.open ? <Icon n="playSolid" s={26} /> : <Icon n="lock" s={22} w={2} />}</i></button>;
  return (
    <>
      <section className="dk-lesson">
        {thumb(first)}
        <div><p>{title}</p><h2>{first.title}</h2>{first.text && <p>{first.text}</p>}
          <div className="dk-buy"><Btn q={Boolean(first.course)} lg onClick={first.onOpen}>{first.open ? 'Watch free' : 'See the course'}</Btn>{first.course && <Btn lg onClick={first.course.onOpen}>Get the course{first.course.price ? `, ${first.course.price}` : ''}</Btn>}</div>
        </div>
      </section>
      {rest.length > 0 && <Shelf title="More lessons" three count={rest.length}>{rest.map((c) => <div key={c.id}>{thumb(c)}<b>{c.title}</b>{c.text && <small>{c.text}</small>}</div>)}</Shelf>}
    </>
  );
}

export const WatchNext = ({ clips }: { clips: Clip[] }) => (
  <Shelf title="Watch next" three count={clips.length}>{clips.map((c) => <div key={c.id}><button type="button" className="dk-vid" onClick={c.onOpen} aria-label={c.title}><img src={c.img} alt="" loading="lazy" /><i>{c.open ? <Icon n="playSolid" s={26} /> : <Icon n="lock" s={22} w={2} />}</i></button><b>{c.title}</b>{c.text && <small>{c.text}</small>}</div>)}</Shelf>
);

export const Offer = ({ title, children, action, onClick, onClose }: { title: string; children?: ReactNode; action: string; onClick: () => void; onClose: () => void }) => (
  <div className="dk-pg" style={{ paddingTop: 0, paddingBottom: 6 }}><div className="dk-notice" style={{ margin: 0 }}><p><b>{title}</b>{children}</p><Btn sm onClick={onClick}>{action}</Btn><IconBtn n="x" label="Hide" onClick={onClose} s={18} /></div></div>
);

/* ---------- study plan on the home page ---------- */

interface Task { name: string; topic: string; minsPerDay: number; practiceLink: string; completed: boolean; autoCompleted: boolean; questionsAnsweredToday: number; isCarryover: boolean; isWeakSpot: boolean }
export function TodaysPlan({ daysLeft, phase, tasks, goal, onToggle, onHow, onRemove }: { daysLeft: number; phase: string; tasks: Task[]; goal: number; onToggle: (name: string) => void; onHow: () => void; onRemove: () => void }) {
  const navigate = useNavigate();
  const done = tasks.filter((t) => t.completed).length;
  return (
    <div className="dk-tasks">
      <H2 right={`${done} of ${tasks.length} done`}>Today’s plan</H2>
      {tasks.map((t) => (
        <div key={t.name} className="dk-row">
          <button type="button" role="checkbox" aria-checked={t.completed} aria-label={`${t.name} done`} disabled={t.autoCompleted} className={cx('dk-box', t.completed && 'on')} onClick={() => onToggle(t.name)}>{t.completed && <Icon n="ok" s={16} w={2.6} />}</button>
          <p className="dk-row-t"><b>{t.name}</b><small>{[t.topic, !t.completed && t.questionsAnsweredToday > 0 && `${t.questionsAnsweredToday} of ${goal} questions`, !t.completed && t.isCarryover && 'missed yesterday', !t.completed && t.isWeakSpot && 'needs work'].filter(Boolean).join(', ')}</small></p>
          <span className="dk-mut">{t.minsPerDay} min</span>{!t.completed && <Btn q sm onClick={() => navigate(t.practiceLink)}>Start</Btn>}
        </div>
      ))}
      <p className="dk-mut" style={{ display: 'flex', gap: 20, marginTop: 14 }}><span style={{ flex: 1 }}>{phase}, {plural(daysLeft, 'day')} left</span><Lk onClick={() => navigate('/study-planner')}>Change the plan</Lk><Lk onClick={onHow}>How it works</Lk><Lk onClick={onRemove}>Remove</Lk></p>
    </div>
  );
}
export const NoPlanYet = () => {
  const navigate = useNavigate();
  return <div><H2>Study plan</H2><p className="dk-mut" style={{ fontSize: 17, lineHeight: '26px', margin: '2px 0 18px', maxWidth: 460 }}>Tell us your exam date and how much time you have. You get a list of what to study each day, with more of your weak subjects.</p><Btn onClick={() => navigate('/study-planner')}>Make my plan</Btn></div>;
};
export const PlanHow = ({ onClose, points }: { onClose: () => void; points: [string, string][] }) => (
  <Modal open onClose={onClose} title="How this plan works" foot={<Btn onClick={onClose}>Got it</Btn>}>{points.map(([a, b]) => <div key={a} className="dk-row"><p className="dk-row-t"><b>{a}</b><small>{b}</small></p></div>)}</Modal>
);
/** A code to use at checkout. */
export const CodePopup = ({ code, percent, copied, onCopy, onClaim, onClose, claim }: { code: string; percent: number; copied: boolean; onCopy: () => void; onClaim: () => void; onClose: () => void; claim: string }) => (
  <Modal open onClose={onClose} title={`${percent}% off with a code`} w={460} foot={<><Btn q onClick={onCopy}>{copied ? 'Copied' : 'Copy the code'}</Btn><Btn onClick={onClaim}>{claim}</Btn></>}>
    <p>Type it in at checkout.</p><div style={{ margin: '18px 0 26px', padding: '20px 0', borderRadius: 20, background: 'var(--soft)', textAlign: 'center', fontSize: 34, lineHeight: '42px', fontWeight: 650, letterSpacing: '.02em' }}>{code}</div>
  </Modal>
);
