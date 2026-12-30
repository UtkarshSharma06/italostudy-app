import { useId, type ReactNode } from 'react';

type Draw = [from: string, to: string, art: ReactNode];
const w = { stroke: '#fff', strokeWidth: 2.8, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;

/** The first pattern that fits the name wins. */
const SET: [RegExp, Draw][] = [
  [/bio/, ['#3ccf82', '#0f9a5c', <>
    <path d="M18.4 14.5h11.2M20.5 19h7M20.5 29h7M18.4 33.5h11.2" {...w} stroke="#0a6f43" strokeWidth={2.4} />
    <path d="M31 10c0 8-14 7-14 14s14 6 14 14" {...w} stroke="#c9f5b8" /><path d="M17 10c0 8 14 7 14 14s-14 6-14 14" {...w} />
  </>]],
  [/chem/, ['#ffb13d', '#f4720c', <>
    <path d="M20 11v9.5L12.6 33a3.4 3.4 0 0 0 2.9 5.2h17A3.4 3.4 0 0 0 35.4 33L28 20.500V11Z" fill="#fff" />
    <path d="M18.6 27h10.800l3.5 5.900a1.6 1.6 0 0 1-1.4 2.400h-15a1.6 1.6 0 0 1-1.4-2.400Z" fill="#e2437b" /><circle cx="22" cy="31.5" r="1.5" fill="#fff" /><circle cx="27" cy="29.8" r="1.1" fill="#fff" />
    <path d="M18 10.500h12" {...w} />
  </>]],
  [/phys/, ['#7f7bff', '#3f33d6', <>
    <ellipse cx="24" cy="24" rx="15" ry="6" {...w} strokeWidth={2.4} /><ellipse cx="24" cy="24" rx="15" ry="6" transform="rotate(60 24 24)" {...w} strokeWidth={2.4} stroke="#a9f0ff" /><ellipse cx="24" cy="24" rx="15" ry="6" transform="rotate(120 24 24)" {...w} strokeWidth={2.4} />
    <circle cx="24" cy="24" r="3.6" fill="#ffd34d" />
  </>]],
  [/math|algebra|geometry|quant/, ['#4db4ff', '#1763e6', <>
    <path d="M17 12.500v9M12.5 17h9" {...w} /><path d="M27 17h8.5" {...w} stroke="#ffe27a" /><path d="m13.8 27.8 6.4 6.400M20.2 27.800l-6.4 6.4" {...w} stroke="#ffe27a" /><path d="M27 28.800h8.500M27 33.400h8.5" {...w} />
  </>]],
  [/reason.*(text|data)|data|problem/, ['#2bd1bd', '#078a88', <>
    <rect x="11.5" y="25" width="6" height="11.5" rx="2" fill="#fff" /><rect x="21" y="19.5" width="6" height="17" rx="2" fill="#ffe27a" /><rect x="30.5" y="13" width="6" height="23.5" rx="2" fill="#fff" />
    <path d="M12 13h9M12 18h5" {...w} strokeWidth={2.5} />
  </>]],
  [/logic|critical/, ['#ff7ab8', '#d92479', <>
    <path d="M24 18v5.500M24 23.500h-8.500V29M24 23.500h8.500V29" {...w} strokeWidth={2.5} />
    <rect x="18.8" y="9.5" width="10.4" height="9" rx="3" fill="#fff" /><circle cx="15.5" cy="33" r="4.8" fill="#ffe27a" /><rect x="27.9" y="28.4" width="9.2" height="9.2" rx="2.2" fill="#fff" />
  </>]],
  [/listen/, ['#ff8f6b', '#e2425b', <><path d="M12.5 29v-5a11.5 11.5 0 0 1 23 0v5" {...w} /><rect x="10.5" y="26" width="7.5" height="11" rx="3.2" fill="#ffe27a" /><rect x="30" y="26" width="7.5" height="11" rx="3.2" fill="#ffe27a" /></>]],
  [/speak/, ['#45cf9a', '#0c8f83', <><path d="M13 12h22a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H23l-7.5 5.500V32H13a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4Z" fill="#fff" /><path d="M17 20v4M22 18v8M27 20.500v3M32 19v6" {...w} stroke="#0c8f83" strokeWidth={2.6} /></>]],
  [/writ|express/, ['#7d9bff', '#3a55df', <><path d="m13 35 1.8-7.200L29.4 13.200a3.2 3.2 0 0 1 4.6 0l.8.800a3.2 3.2 0 0 1 0 4.600L20.2 33.200Z" fill="#fff" /><path d="m13 35 1.3-5.2 3.9 3.900Z" fill="#ffd34d" /><path d="M26 36.500h10" {...w} /></>]],
  [/read|compreh|text|english|craft/, ['#ff7d66', '#df3029', <>
    <path d="M23 15.500c-3.5-2.6-7.6-3.4-12-3.200V33c4.4-.2 8.5.700 12 3.300Z" fill="#fff" /><path d="M25 15.500c3.5-2.6 7.6-3.4 12-3.200V33c-4.4-.2-8.5.700-12 3.300Z" fill="#ffe1b8" />
    <path d="M14.5 18.300c1.9.1 3.5.4 5 1M14.5 23.300c1.9.1 3.5.4 5 1M33.5 18.300c-1.9.1-3.5.4-5 1M33.5 23.300c-1.9.1-3.5.4-5 1" {...w} stroke="#df3029" strokeWidth={2} />
  </>]],
  [/general|knowledge|cultur/, ['#c17bff', '#7431dc', <><circle cx="24" cy="24" r="13.5" fill="#fff" /><path d="M24 10.500c-8 8.5-8 18.5 0 27M24 10.500c8 8.5 8 18.5 0 27M11 24h26" {...w} stroke="#7431dc" strokeWidth={2.2} /><circle cx="33.5" cy="14.5" r="4.3" fill="#ffd34d" stroke="#9a50ec" strokeWidth={2} /></>]],
];
const OTHER: Draw = ['#8f86b8', '#5a5185', <><path d="M14 11.500h16.500a3.5 3.5 0 0 1 3.5 3.500v21.500H17.500A3.5 3.5 0 0 1 14 33Z" fill="#fff" /><path d="M19 18h10M19 23h10M19 28h6" {...w} stroke="#5a5185" strokeWidth={2.3} /></>];

/** A small colour drawing for a subject, by its name. */
export const SubjectIcon = ({ name, s = 48 }: { name?: string | null; s?: number }) => {
  const id = useId();
  const t = (name || '').toLowerCase();
  const [from, to, art] = SET.find(([r]) => r.test(t))?.[1] ?? OTHER;
  return (
    <svg className="dk-si" width={s} height={s} viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <rect width="48" height="48" rx="12.5" fill={`url(#${id})`} />{art}
    </svg>
  );
};
