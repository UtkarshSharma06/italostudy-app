import { createContext, useContext, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ICONS, type IconName } from './icons';

export type { IconName };

export const Icon = ({ n, s = 22, w = 1.7 }: { n: IconName; s?: number; w?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
);

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

/** The row of ticks used for anything counted: weeks to the exam, setup steps, minutes of a video. */
export const Ruler = ({ n, at, tall = 26, label }: { n: number; at: number; tall?: number; label?: string }) => (
  <div className="au-ruler" style={{ height: tall }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {Array.from({ length: n }, (_, k) => <i key={k} className={cx(k < at && 'f', k === at - 1 && 'now')} />)}
  </div>
);

export type Mark = 'right' | 'wrong' | 'skip' | 'done' | 'now' | '';
/** One block per question. */
export const Marks = ({ marks, big, label }: { marks: Mark[]; big?: boolean; label?: string }) => (
  <div className={cx('au-marks', big && 'is-big', marks.length > 30 && 'is-many')} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {marks.map((m, k) => <i key={k} className={m} />)}
  </div>
);

export const Meter = ({ v, w }: { v: number; w?: number }) => (
  <span className="au-meter" style={{ '--v': `${Math.max(0, Math.min(100, v))}%`, width: w } as CSSProperties} aria-hidden="true"><i /></span>
);

export const Dial = ({ size = 260, n = 60, at, len = 18, children }: { size?: number; n?: number; at: number; len?: number; children?: ReactNode }) => (
  <div className="au-dial">
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {Array.from({ length: n }, (_, k) => (
        <rect key={k} x={size / 2 - 1.5} y="2" width="3" height={k === at - 1 ? len + 8 : len} rx="1.5" className={k < at ? 'f' : ''} transform={`rotate(${(k * 360) / n} ${size / 2} ${size / 2})`} />
      ))}
    </svg>
    <div>{children}</div>
  </div>
);

export const Page = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('au-pg', className)}>{children}</div>;

/** Back arrow, title, and up to a few actions. */
export const Bar = ({ title, onBack, close, asks, children }: { title?: ReactNode; onBack: () => void; close?: boolean; /** Leaving needs more than going back a page, so Android's back button presses this one. */ asks?: boolean; children?: ReactNode }) => (
  <div className="au-bar">
    <button type="button" className="au-ib is-back" data-android-back={asks || undefined} onClick={onBack} aria-label={close ? 'Close' : 'Back'}><Icon n={close ? 'x' : 'back'} s={24} w={2} /></button>
    <b>{title}</b>
    <span>{children}</span>
  </div>
);

export const BarSlot = createContext<HTMLElement | null>(null);
/** A page's own top bar. Inside the frame it takes the place of the usual one. */
export const PageBar = (props: React.ComponentProps<typeof Bar>) => {
  const slot = useContext(BarSlot);
  useLayoutEffect(() => {
    slot?.parentElement?.classList.add('is-own');
    return () => slot?.parentElement?.classList.remove('is-own');
  }, [slot]);
  return slot ? createPortal(<Bar {...props} />, slot) : <Bar {...props} />;
};

export const IconBtn = ({ n, label, on, ...rest }: { n: IconName; label: string; on?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...rest} className={cx('au-ib', on && 'is-on', rest.className)} aria-label={label} aria-pressed={on}><Icon n={n} /></button>
);

export const Title = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <div className="au-title"><h1>{children}</h1>{sub && <p>{sub}</p>}</div>
);

export const Section = ({ title, right, children, className }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cx('au-sec', className)}>{title && <h2>{title}{right}</h2>}{children}</section>
);

export const LinkBtn = ({ children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...rest} className={cx('au-link', rest.className)}>{children}</button>;

interface RowProps {
  icon?: IconName;
  lead?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  onClick?: () => void;
  href?: string;
  disabled?: boolean;
  className?: string;
  plain?: boolean;
}
/** A line in a list. It gets an arrow when it opens something. */
export const Row = ({ icon, lead, title, sub, right, onClick, href, disabled, className, plain }: RowProps) => {
  const body = (
    <>
      {lead ?? (icon && <Icon n={icon} />)}
      <span className="au-row-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>
      {right ?? ((onClick || href) && !plain ? <Icon n="go" s={18} w={1.9} /> : null)}
    </>
  );
  const cls = cx('au-row', className);
  if (href) return <a className={cls} href={href} onClick={onClick}>{body}</a>;
  return onClick ? <button type="button" className={cls} onClick={onClick} disabled={disabled}>{body}</button> : <div className={cls}>{body}</div>;
};

export const KV = ({ k, v, tone, total }: { k: ReactNode; v: ReactNode; tone?: 'right' | 'wrong'; total?: boolean }) => (
  <div className={cx('au-kv', total && 'is-total')}><b>{k}</b><span className={tone && `au-${tone}`}>{v}</span></div>
);

export const Nums = ({ items }: { items: { n: ReactNode; t: ReactNode; tone?: 'right' | 'wrong' }[] }) => (
  <div className="au-nums">{items.map((x, i) => <p key={i}><b className={x.tone && `au-${x.tone}`}>{x.n}</b>{x.t}</p>)}</div>
);

export interface Option<T> { id: T; label: ReactNode; disabled?: boolean }
export function Chips<T extends string | number>({ items, value, onPick, label, scroll }: { items: Option<T>[]; value: T | T[]; onPick: (id: T) => void; label?: string; scroll?: boolean }) {
  const on = (id: T) => (Array.isArray(value) ? value.includes(id) : value === id);
  return (
    <div className={cx('au-chips', scroll && 'is-scroll')} role="group" aria-label={label}>
      {items.map((x) => <button key={x.id} type="button" className={on(x.id) ? 'on' : ''} aria-pressed={on(x.id)} disabled={x.disabled} onClick={() => onPick(x.id)}>{x.label}</button>)}
    </div>
  );
}
export function Seg<T extends string | number>({ items, value, onPick, label, small }: { items: Option<T>[]; value: T; onPick: (id: T) => void; label?: string; small?: boolean }) {
  return (
    <div className={cx('au-seg', small && 'is-small')} role="group" aria-label={label}>
      {items.map((x) => <button key={x.id} type="button" className={value === x.id ? 'on' : ''} aria-pressed={value === x.id} disabled={x.disabled} onClick={() => onPick(x.id)}>{x.label}</button>)}
    </div>
  );
}

/** A page without the bottom bar: its own top bar, the page, and a button that stays in place. */
export const Screen = ({ bar, children, foot, mainRef, name }: { bar?: ReactNode; children: ReactNode; foot?: ReactNode; mainRef?: React.RefObject<HTMLElement>; name?: string }) => (
  <div className="au-frame" data-screen={name}>{bar}<main ref={mainRef} className="au-main">{children}</main>{foot}</div>
);
/** One icon, one line, and what to do next. */
export const Message = ({ icon, title, children, foot, bar }: { icon: IconName; title: ReactNode; children?: ReactNode; foot?: ReactNode; bar?: ReactNode }) => (
  <Screen bar={bar} foot={foot}><div className="au-pg au-mid"><Empty icon={icon} title={title}>{children}</Empty></div></Screen>
);
export const Preparing = ({ title, children }: { title: string; children?: ReactNode }) => (
  <Screen><div className="au-pg au-mid" data-app-loading><div className="au-empty"><i><Spin /></i><h1>{title}</h1>{children && <p>{children}</p>}</div></div></Screen>
);

interface BtnProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { soft?: boolean; small?: boolean; danger?: boolean; busy?: boolean }
export const Btn = ({ soft, small, danger, busy, children, className, ...rest }: BtnProps) => (
  <button type="button" {...rest} disabled={rest.disabled || busy} aria-busy={busy || undefined} className={cx('au-btn', soft && 'is-soft', small && 'is-small', danger && 'is-danger', className)}>{busy ? <Spin /> : children}</button>
);
/** Buttons that stay at the bottom of the screen. */
export const Cta = ({ children, note, two }: { children: ReactNode; note?: ReactNode; two?: boolean }) => (
  <div className="au-cta"><div className={two ? 'is-two' : ''}>{children}</div>{note && <p>{note}</p>}</div>
);

export const Note = ({ icon = 'info', children }: { icon?: IconName; children: ReactNode }) => <div className="au-note"><Icon n={icon} s={20} /><p>{children}</p></div>;
export const Spin = () => <i className="au-spin" role="status" aria-label="Loading" />;
/** Grey lines in the shape of a page while it loads. */
export const Skeleton = () => (
  <div className="au-pg au-sk" data-app-loading aria-busy="true" aria-label="Loading">
    <i style={{ width: '62%', height: 30, marginTop: 24 }} /><i style={{ width: '38%' }} />
    {Array.from({ length: 6 }, (_, k) => <p key={k}><i style={{ width: `${64 - (k % 3) * 12}%` }} /><i style={{ width: '34%' }} /></p>)}
  </div>
);
export const Loading = () => <div className="au-load" data-app-loading><Spin /></div>;

export const Empty = ({ icon, title, children, action }: { icon: IconName; title: ReactNode; children?: ReactNode; action?: ReactNode }) => (
  <div className="au-empty"><i><Icon n={icon} s={32} w={1.8} /></i><h1>{title}</h1>{children && <p>{children}</p>}{action}</div>
);

export const Avatar = ({ name, src, size = 44 }: { name?: string | null; src?: string | null; size?: number }) => {
  const initials = (name || 'S').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
  return (
    <span className="au-av" style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }} aria-hidden="true">
      {initials}
      {src && <img src={src} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
    </span>
  );
};

export const Switch = ({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={cx('au-sw', on && 'on')} onClick={(e) => { e.stopPropagation(); onChange(!on); }}><i /></button>
);

export const Search = ({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
  <label className="au-search"><Icon n="search" s={20} /><input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>
);

export const Field = ({ label, note, right, left, error, ...rest }: { label: string; note?: ReactNode; right?: ReactNode; left?: ReactNode; error?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label className={cx('au-field', error && 'is-bad')}><b>{label}</b><span>{left}<input {...rest} />{right}</span>{(error || note) && <small>{error || note}</small>}</label>
);

/** Escape, which Android's back button sends while something with role="dialog" is open. */
export function useEscape(active: boolean, onEscape: () => void) {
  const run = useRef(onEscape);
  run.current = onEscape;
  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') run.current(); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [active]);
}

/** A panel that slides up from the bottom. Its role and data-state make Android's back button close it. */
export function Sheet({ open, onClose, title, children, full }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; full?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEscape(open, onClose);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus?.();
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="au-dim" onClick={() => onClose()}>
      <div ref={box} className={cx('au-sheet', full && 'is-full')} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} data-state="open" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        {title && <h2>{title}<button type="button" className="au-ib" onClick={() => onClose()} aria-label="Close"><Icon n="x" w={2} /></button></h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
