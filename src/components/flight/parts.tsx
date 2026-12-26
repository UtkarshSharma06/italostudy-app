import { ReactNode, useEffect, useRef } from 'react';
import { INK, SUN, VIOLET } from './art';
import './flight.css';

/** Draws an illustration from art.ts. `box` is the SVG viewBox. */
export const Art = ({ svg, box = '0 0 390 844', className = 'fl-bg', fit = 'xMidYMax slice' }: { svg: string; box?: string; className?: string; fit?: string }) => (
  <svg className={className} viewBox={box} preserveAspectRatio={fit} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
);

export const Tick = ({ size = 17, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 12.5l5 5L20 7" />
  </svg>
);

export const Plane = ({ size = 24, turn = 0 }: { size?: number; turn?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ transform: `rotate(${turn}deg)` }} aria-hidden="true">
    <path d="M22 12c0-1-1-1.8-2.2-1.8h-5L9 1.8H6.9l2.8 8.4H5L3.1 7.6H1.4L2.7 12l-1.3 4.4h1.7L5 13.8h4.7l-2.8 8.4H9l5.8-8.4h5c1.2 0 2.2-.8 2.2-1.8z" />
  </svg>
);

/** The ticket-shaped main button. */
export const Cta = ({ children, tone = 'ink', busy, ...props }: { children: ReactNode; tone?: 'ink' | 'sun' | 'violet' | 'white' | 'gold'; busy?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...props} disabled={props.disabled || busy} aria-busy={busy || undefined} className={`fl-cta fl-${tone}`}>
    {busy ? <span className="fl-spin" aria-label="Loading" /> : children}
  </button>
);

/** Full-screen stage: a phone-wide column on phones, a card over a skyline on bigger screens. */
export const Stage = ({ children, bg, ink, name }: { children: ReactNode; bg: string; ink: string; name: string }) => (
  <div className="fl-root" style={{ '--fl-bg': bg, '--fl-ink': ink } as React.CSSProperties}>
    <main key={name} className={`fl-stage fl-s-${name}`}>{children}</main>
  </div>
);

export const Title = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => {
  const ref = useRef<HTMLHeadingElement>(null);
  // Each screen is a new page to a screen reader.
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div className="fl-title">
      <h1 ref={ref} tabIndex={-1}>{children}</h1>
      {sub && <p>{sub}</p>}
    </div>
  );
};

export const TopBar = ({ pct, onBack }: { pct: number; onBack?: () => void }) => (
  <div className="fl-top">
    <button type="button" className="fl-back" onClick={onBack} aria-label="Back" style={onBack ? undefined : { visibility: 'hidden' }}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
    <div className="fl-track" role="progressbar" aria-label="Setup progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${pct}%` }} />
      <span style={{ left: `${pct}%` }}><Plane size={26} /></span>
    </div>
    <svg width="20" height="24" viewBox="0 0 20 24" fill="currentColor" aria-hidden="true"><path d="M10 0a9 9 0 0 0-9 9c0 6.500 9 15 9 15s9-8.500 9-15a9 9 0 0 0-9-9zm0 12.500A3.500 3.500 0 1 1 10 5.500a3.500 3.500 0 0 1 0 7z" /></svg>
  </div>
);

export const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="fl-cell"><span>{label}</span><b>{children}</b></div>
);

/** The boarding pass that every answer fills in. */
export const BoardingPass = ({ to, when, children }: { to: string; when: string; children: ReactNode }) => (
  <div className="fl-pass">
    <div className="fl-pass-bar"><b>Boarding pass</b><Plane /></div>
    <div className="fl-pass-body">
      <div className="fl-route">
        <div><span>Today</span><b>Home</b></div>
        <svg viewBox="0 0 70 34" aria-hidden="true"><path d="M4 30 Q35 -14 66 30" fill="none" stroke={VIOLET} strokeWidth="3" strokeDasharray="1 7" strokeLinecap="round" /><circle cx="4" cy="30" r="4" fill={VIOLET} /><circle cx="66" cy="30" r="4" fill={VIOLET} /></svg>
        <div><span>{when}</span><b>{to}</b></div>
      </div>
      {children}
    </div>
  </div>
);

export const Barcode = () => {
  const bars: ReactNode[] = [];
  for (let x = 0, seed = 7; x < 52;) {
    seed = (seed * 73 + 41) % 97;
    const w = 1 + (seed % 4);
    bars.push(<rect key={x} x={x} width={w} height="56" fill={INK} />);
    x += w + 1 + (seed % 3);
  }
  return <svg className="fl-barcode" width="52" height="56" viewBox="0 0 52 56" aria-hidden="true">{bars}</svg>;
};

export const Radio = ({ on, color, tick = '#fff' }: { on: boolean; color: string; tick?: string }) => (
  <span className="fl-radio" style={on ? { background: color, borderColor: color } : { borderColor: color }}>{on && <Tick size={16} color={tick} />}</span>
);

export const Week = ({ marks, today }: { marks: ('done' | 'today' | '')[]; today?: ReactNode }) => (
  <div className="fl-week">
    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
      <div key={i}><i className={marks[i] ? `is-${marks[i]}` : ''} style={marks[i] === 'today' ? { background: SUN } : undefined}>{marks[i] === 'done' ? <Tick size={19} color="#fff" /> : marks[i] === 'today' ? today : null}</i>{d}</div>
    ))}
  </div>
);
