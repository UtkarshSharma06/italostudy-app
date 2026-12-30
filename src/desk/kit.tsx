import { createContext, useContext, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ICONS, type IconName } from './icons';

export type { IconName };
export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const Icon = ({ n, s = 20, w = 1.7 }: { n: IconName; s?: number; w?: number }) => (
  <svg className="dk-i" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
);

/* ---------- page ---------- */

export const TopSlot = createContext<HTMLElement | null>(null);
/** The way back, shown in the top bar. */
export const Back = ({ to, onClick, children }: { to?: string; onClick?: () => void; children: ReactNode }) => {
  const slot = useContext(TopSlot);
  const navigate = useNavigate();
  const el = <button type="button" className="dk-back" onClick={onClick ?? (() => navigate(to!))}><Icon n="back" w={2} />{children}</button>;
  return slot ? createPortal(el, slot) : el;
};

export const Page = ({ children, className, narrow }: { children: ReactNode; className?: string; narrow?: boolean }) => (
  <div className={cx('dk-pg', narrow && 'is-narrow', className)}>{children}</div>
);
export const H1 = ({ children, sub, right }: { children: ReactNode; sub?: ReactNode; right?: ReactNode }) => (
  <div className="dk-h1"><div><h1>{children}</h1>{sub && <p>{sub}</p>}</div>{right && <div className="dk-h1-r">{right}</div>}</div>
);
export const H2 = ({ children, right }: { children: ReactNode; right?: ReactNode }) => <div className="dk-h2"><h2>{children}</h2>{right && <span>{right}</span>}</div>;
export const Section = ({ title, right, children, className, id }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; id?: string }) => (
  <section className={cx('dk-sec', className)} id={id}>{title && <H2 right={right}>{title}</H2>}{children}</section>
);

/* ---------- buttons ---------- */

interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> { q?: boolean; white?: boolean; sm?: boolean; lg?: boolean; danger?: boolean; busy?: boolean; wide?: boolean }
export const Btn = ({ q, white, sm, lg, danger, busy, wide, className, children, ...rest }: BtnProps) => (
  <button type="button" {...rest} disabled={rest.disabled || busy} aria-busy={busy || undefined} className={cx('dk-btn', q && 'is-q', white && 'is-white', sm && 'is-sm', lg && 'is-lg', danger && 'is-danger', wide && 'is-wide', className)}>{busy ? <Spin /> : children}</button>
);
export const Lk = ({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...rest} className={cx('dk-lk', className)} />;
export const IconBtn = ({ n, label, on, s, className, ...rest }: { n: IconName; label: string; on?: boolean; s?: number } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...rest} className={cx('dk-ib', on && 'is-on', className)} title={label} aria-label={label} aria-pressed={on}><Icon n={n} s={s} /></button>
);
export const Spin = ({ s = 20 }: { s?: number }) => <span className="dk-spin" style={{ width: s, height: s }} role="status" aria-label="Loading" />;

export interface Option<T> { id: T; label: ReactNode; disabled?: boolean }
export function Seg<T extends string | number>({ items, value, onPick, label }: { items: Option<T>[]; value: T; onPick: (id: T) => void; label?: string }) {
  return (
    <div className="dk-seg" role="group" aria-label={label}>
      {items.map((x) => <button key={x.id} type="button" className={value === x.id ? 'on' : ''} aria-pressed={value === x.id} disabled={x.disabled} onClick={() => onPick(x.id)}>{x.label}</button>)}
    </div>
  );
}
export function Pills<T extends string | number>({ items, value, onPick, label }: { items: Option<T>[]; value: T | T[]; onPick: (id: T) => void; label?: string }) {
  const on = (id: T) => (Array.isArray(value) ? value.includes(id) : value === id);
  return (
    <div className="dk-pills" role="group" aria-label={label}>
      {items.map((x) => <button key={x.id} type="button" className={on(x.id) ? 'on' : ''} aria-pressed={on(x.id)} disabled={x.disabled} onClick={() => onPick(x.id)}>{x.label}</button>)}
    </div>
  );
}

/* ---------- lists and numbers ---------- */

export const Row = ({ lead, title, sub, right, onClick, className, tall }: { lead?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; className?: string; tall?: boolean }) => {
  const body = <>{lead}<span className="dk-row-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right ?? (onClick ? <Icon n="go" s={18} w={2} /> : null)}</>;
  const cls = cx('dk-row', tall && 'is-tall', className);
  return onClick ? <button type="button" className={cls} onClick={onClick}>{body}</button> : <div className={cls}>{body}</div>;
};
/** The row of ticks: the one mark used for every share or count on the site. */
export const Meter = ({ v, n = 40, w = 160, h = 14, label }: { v: number; n?: number; w?: number | string; h?: number; label?: string }) => (
  <span className="dk-meter" style={{ width: w, height: h }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    {Array.from({ length: n }, (_, k) => <i key={k} className={k < Math.round((Math.max(0, Math.min(100, v || 0)) * n) / 100) ? 'f' : ''} />)}
  </span>
);
export const Nums = ({ items }: { items: { n: ReactNode; t: ReactNode; tone?: 'right' | 'wrong' }[] }) => (
  <div className="dk-nums">{items.map((x, k) => <p key={k}><b className={x.tone && `dk-${x.tone}`}>{x.n}</b>{x.t}</p>)}</div>
);
export const initials = (name?: string | null) => (name || 'S').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
export const Avatar = ({ src, name, s = 34 }: { src?: string | null; name?: string | null; s?: number }) => {
  const [bad, setBad] = useState(false);
  return <span className="dk-av" style={{ width: s, height: s, fontSize: s * 0.38 }}>{src && !bad ? <img src={src} alt="" onError={() => setBad(true)} /> : initials(name)}</span>;
};
export const Tag = ({ children, tone }: { children: ReactNode; tone?: 'right' | 'wrong' | 'acc' }) => <span className={cx('dk-tag', tone && `is-${tone}`)}>{children}</span>;

/* ---------- fields ---------- */

export const Search = ({ value, onChange, placeholder, w = 320 }: { value: string; onChange: (v: string) => void; placeholder: string; w?: number | string }) => (
  <label className="dk-search" style={{ width: w }}><Icon n="search" s={19} /><input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />{value && <button type="button" aria-label="Clear" onClick={() => onChange('')}><Icon n="x" s={16} w={2} /></button>}</label>
);
export const Field = ({ label, note, error, right, className, ...rest }: { label: ReactNode; note?: ReactNode; error?: ReactNode; right?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={cx('dk-field', className)}><span>{label}</span><span className="dk-in"><input {...rest} />{right}</span>{(error || note) && <small className={error ? 'dk-wrong' : ''}>{error || note}</small>}</label>
);
export const Area = ({ label, note, className, ...rest }: { label?: ReactNode; note?: ReactNode } & TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <label className={cx('dk-field', className)}>{label && <span>{label}</span>}<textarea {...rest} />{note && <small>{note}</small>}</label>
);
export const Select = ({ label, note, className, children, ...rest }: { label?: ReactNode; note?: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) => (
  <label className={cx('dk-field', className)}>{label && <span>{label}</span>}<span className="dk-in is-select"><select {...rest}>{children}</select><Icon n="down2" /></span>{note && <small>{note}</small>}</label>
);
export const Toggle = ({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={cx('dk-toggle', on && 'on')} onClick={() => onChange(!on)}><i /></button>
);

/* ---------- states ---------- */

export const Empty = ({ title, children, action, pic }: { title: ReactNode; children?: ReactNode; action?: ReactNode; pic?: ReactNode }) => (
  <div className="dk-empty">{pic ?? <Meter v={4} n={26} w={350} h={28} />}<h2>{title}</h2>{children && <p>{children}</p>}{action}</div>
);
export const Loading = ({ rows = 5 }: { rows?: number }) => (
  <div className="dk-pg dk-load" role="status" aria-label="Loading"><i style={{ width: 300, height: 44 }} />{Array.from({ length: rows }, (_, k) => <i key={k} style={{ height: 64, animationDelay: `${k * 90}ms` } as CSSProperties} />)}</div>
);

/* ---------- over the page ---------- */

/** A window over the page. Escape and a click outside close it unless `locked`. */
export const Modal = ({ open, onClose, title, children, foot, w = 520, locked, className }: { open: boolean; onClose: () => void; title?: ReactNode; children?: ReactNode; foot?: ReactNode; w?: number; locked?: boolean; className?: string }) => {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const inside = () => Array.from(box.current?.querySelectorAll<HTMLElement>('button:not(:disabled),[href],input:not(:disabled),select,textarea,[tabindex="0"]') ?? []);
    if (!box.current?.contains(document.activeElement)) box.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !locked) { e.stopPropagation(); close.current(); }
      if (e.key !== 'Tab') return;
      const all = inside();
      if (!all.length) return;
      const at = document.activeElement;
      if (e.shiftKey ? at === all[0] || at === box.current : at === all[all.length - 1]) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
    };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; before?.focus?.(); };
  }, [open, locked]);
  if (!open) return null;
  return createPortal(
    <div className="dk dk-over" onMouseDown={(e) => { if (e.target === e.currentTarget && !locked) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1} className={cx('dk-modal', className)} style={{ width: w }}>
        {(title || !locked) && <header>{title && <h2>{title}</h2>}{!locked && <IconBtn n="x" label="Close" onClick={onClose} s={22} />}</header>}
        <div className="dk-modal-b">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </div>, document.body);
};

/** A small menu under a button. */
export const Menu = ({ button, items, align = 'left', up, className }: { button: (p: { open: boolean; toggle: () => void }) => ReactNode; items: (close: () => void) => ReactNode; align?: 'left' | 'right'; up?: boolean; className?: string }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key); };
  }, [open]);
  return <div ref={ref} className={cx('dk-menu', className)}>{button({ open, toggle: () => setOpen((o) => !o) })}{open && <div className={cx('dk-menu-l', align === 'right' && 'is-right', up && 'is-up')} role="menu">{items(() => setOpen(false))}</div>}</div>;
};
export const MenuItem = ({ icon, children, sub, on, ...rest }: { icon?: IconName; sub?: ReactNode; on?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" role="menuitem" {...rest} className={cx(on && 'on', rest.className)}>{icon && <Icon n={icon} s={19} />}<span>{children}{sub && <small>{sub}</small>}</span>{on && <Icon n="ok" s={18} w={2.300} />}</button>
);

/* ---------- words and pictures ---------- */

/** One drawing per subject, the same set the website uses. */
export const subjectArt = (name?: string | null) => {
  const t = (name || '').toLowerCase();
  if (/bio/.test(t)) return '/desk/biology.webp';
  if (/chem/.test(t)) return '/desk/chemistry.webp';
  if (/phys/.test(t)) return '/desk/physics.webp';
  if (/math/.test(t)) return '/desk/mathematics.webp';
  if (/reading|compreh|general/.test(t)) return '/desk/reading-and-comprehension.webp';
  return '/desk/reasoning-on-texts-and-data.webp';
};
export const Art = ({ name, h = 148 }: { name?: string | null; h?: number }) => <span className="dk-art"><img src={subjectArt(name)} alt="" style={{ height: h }} /></span>;

export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
export const day = (d: string | number | Date, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) => new Date(d).toLocaleDateString('en-GB', o);
export const clock = (d: string | number | Date) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const mins = (s: number) => { const m = Math.round(s / 60); return m < 1 ? `${Math.round(s)} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
