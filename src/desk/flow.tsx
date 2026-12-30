import { useState, type ReactNode } from 'react';
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isBefore, isSameDay, isSameMonth, startOfMonth, startOfWeek, subMonths } from 'date-fns';
import { Btn, cx, IconBtn } from './kit';
import './flow.css';

/** Little marks that fill up as the steps go by. */
export const Ticks = ({ at, of }: { at: number; of: number }) => <span className="dk-tk" aria-hidden>{Array.from({ length: of }, (_, k) => <i key={k} className={cx(k < at && 'on')} />)}</span>;

interface FlowProps { at?: number; of?: number; right?: ReactNode; title?: ReactNode; sub?: ReactNode; children?: ReactNode; back?: () => void; backLabel?: string; next?: () => void; nextLabel?: ReactNode; ready?: boolean; busy?: boolean; mid?: ReactNode; foot?: ReactNode }
/** One question on a page of its own, with Back and Next at the bottom. */
export const Flow = (p: FlowProps) => (
  <div className="dk dk-fw">
    <header><img src="/logo.webp" alt="ItaloStudy" width={132} /><div>{p.right ?? (p.of ? <><Ticks at={p.at!} of={p.of} />{p.at} of {p.of}</> : null)}</div></header>
    <main className="dk-fm">{p.title && <h1>{p.title}</h1>}{p.sub && <p className="s">{p.sub}</p>}{p.children && <div className="b">{p.children}</div>}</main>
    {(p.back || p.next || p.foot) && <footer>{p.back ? <Btn q lg onClick={p.back}>{p.backLabel || 'Back'}</Btn> : <span />}{p.mid}{p.foot}{p.next ? <Btn lg disabled={p.ready === false} busy={p.busy} onClick={p.next}>{p.nextLabel || 'Next'}</Btn> : !p.foot && <span />}</footer>}
  </div>
);

export function Choices<T extends string>({ items, value, onPick, two, label }: { items: { id: T; title: ReactNode; text?: ReactNode }[]; value?: T | null; onPick: (id: T) => void; two?: boolean; label: string }) {
  return <div className={cx('dk-ch2', two && 'is-2')} role="radiogroup" aria-label={label}>{items.map((x) => <button type="button" role="radio" key={x.id} aria-checked={value === x.id} onClick={() => onPick(x.id)}><b>{x.title}</b>{x.text}</button>)}</div>;
}

/** A big number over a ruler you can drag. */
export function Dial({ value, set, min, max, step = 1, major, unit, label, labels, note, best }: { value: number; set: (n: number) => void; min: number; max: number; step?: number; major: number; unit: string; label: string; labels?: number[]; note?: ReactNode; best?: number }) {
  const n = Math.round((max - min) / step), W = 840, x = (v: number) => ((v - min) / (max - min)) * (W - 3);
  return (
    <div className="dk-dial"><p><b>{value}</b><span>{unit}</span></p>
      <div className="dk-rl">
        <svg viewBox={`0 0 ${W} 62`} preserveAspectRatio="none" aria-hidden>{Array.from({ length: n + 1 }, (_, k) => {
          const v = min + k * step, me = Math.abs(v - value) < step / 2, was = best !== undefined && Math.abs(v - best) < step / 2, big = Math.abs((v - min) / major - Math.round((v - min) / major)) < 1e-6;
          return <rect key={k} x={x(v) - (me ? 1 : 0)} y={me ? 0 : was ? 18 : big ? 26 : 38} width={me ? 4 : 2} height={me ? 62 : was ? 44 : big ? 36 : 24} rx="1" fill={me ? 'var(--acc)' : was ? '#f08a1d' : v < value ? 'var(--acc)' : 'var(--tick)'} opacity={!me && !was && v < value ? 0.45 : 1} />;
        })}</svg>
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} aria-label={label} aria-valuetext={`${value} ${unit}`} />
        {labels && <div aria-hidden>{labels.map((l) => <span key={l}>{l}</span>)}</div>}
        {best !== undefined && best > min && best < max && <em style={{ left: `${((best - min) / (max - min)) * 100}%` }}>Best so far, {+best.toFixed(2)}</em>}
      </div>
      {note && <small>{note}</small>}
    </div>
  );
}

export function Calendar({ value, onPick, min }: { value: string; onPick: (d: string) => void; min: Date }) {
  const [month, setMonth] = useState(startOfMonth(value ? new Date(value) : min));
  const days = eachDayOfInterval({ start: startOfWeek(month, { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) });
  return (
    <div className="dk-cal">
      <div><IconBtn n="back" label="Month before" disabled={isSameMonth(month, min)} onClick={() => setMonth(subMonths(month, 1))} /><b>{format(month, 'MMMM yyyy')}</b><IconBtn n="go" label="Month after" onClick={() => setMonth(addMonths(month, 1))} /></div>
      <div className="dk-cal-d">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, k) => <small key={k}>{d}</small>)}
        {days.map((d) => { const id = format(d, 'yyyy-MM-dd'); return isSameMonth(d, month) ? <button type="button" key={id} disabled={isBefore(d, min) && !isSameDay(d, min)} aria-pressed={id === value} aria-label={format(d, 'd MMMM yyyy')} onClick={() => onPick(id)}>{format(d, 'd')}</button> : <span key={id} />; })}
      </div>
    </div>
  );
}
