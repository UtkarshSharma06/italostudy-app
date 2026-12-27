import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { IS_NATIVE_APP, PURCHASES_ENABLED } from '@/lib/nativeApp';
import './dock.css';

const STORE = 'https://store.italostudy.com';

/** Each icon is drawn twice: outlined, and solid for the tab that is open. */
const icon = (line: ReactNode, solid: ReactNode) => (
  <>
    <svg className="dk-line" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{line}</svg>
    <svg className="dk-solid" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{solid}</svg>
  </>
);

const TABS = [
  {
    id: 'courses', path: '/courses', label: 'Courses',
    icon: icon(<><rect x="2.8" y="4.8" width="18.4" height="14.4" rx="4" /><path d="M10.2 9.2v5.6l4.6-2.8z" /></>,
      <path fillRule="evenodd" d="M6.6 4h10.8A4.6 4.6 0 0 1 22 8.6v6.8a4.6 4.6 0 0 1-4.6 4.6H6.6A4.6 4.6 0 0 1 2 15.4V8.6A4.6 4.6 0 0 1 6.6 4Zm3.1 4.9v6.2c0 .6.6 1 1.1.7l5.1-3.1a.8.8 0 0 0 0-1.4l-5.1-3.1a.8.8 0 0 0-1.1.7Z" />),
  },
  {
    id: 'chat', path: '/mobile/community', label: 'Chat',
    icon: icon(<><path d="M12 3.8c5 0 9 3.4 9 7.8s-4 7.8-9 7.8c-1.1 0-2.2-.2-3.2-.5L4.2 20.3l1-3.7A7.3 7.3 0 0 1 3 11.6c0-4.4 4-7.8 9-7.8Z" /><path d="M8.5 11.6h.01M12 11.6h.01M15.5 11.6h.01" strokeWidth="2.4" /></>,
      <path fillRule="evenodd" d="M12 3c5.5 0 10 3.8 10 8.6s-4.5 8.6-10 8.6c-1.1 0-2.2-.2-3.2-.5l-4.3 1.5a.8.8 0 0 1-1-1l.8-3.2A8.1 8.1 0 0 1 2 11.6C2 6.8 6.5 3 12 3ZM8.3 10.3a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm3.7 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Zm3.7 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6Z" />),
  },
  {
    id: 'home', path: '/mobile/dashboard', label: 'Home',
    icon: icon(<><path d="M3.6 10.6 12 3.8l8.4 6.8v7.2a2.6 2.6 0 0 1-2.6 2.6H6.2a2.6 2.6 0 0 1-2.6-2.6Z" /><path d="M9.3 20.2v-4.7a2.7 2.7 0 0 1 5.4 0v4.7" /></>,
      <path d="M13 3a1.7 1.7 0 0 0-2.1 0L3.2 9.2c-.4.3-.6.8-.6 1.3v7.4a3.3 3.3 0 0 0 3.3 3.3h2.7v-5.5a3.4 3.4 0 0 1 6.8 0v5.5h2.7a3.3 3.3 0 0 0 3.3-3.3v-7.4c0-.5-.2-1-.6-1.3Z" />),
  },
  PURCHASES_ENABLED
    ? {
        id: 'store', path: STORE, label: 'Store',
        icon: icon(<><path d="M5.3 8.2h13.4l1 9.7a2.3 2.3 0 0 1-2.3 2.6H6.6a2.3 2.3 0 0 1-2.3-2.6Z" /><path d="M8.6 10.8V7.2a3.4 3.4 0 0 1 6.8 0v3.6" /></>, null),
      }
    : {
        id: 'mocks', path: '/mobile/mock-exams', label: 'Mocks',
        icon: icon(<><rect x="4.2" y="4.6" width="15.6" height="16" rx="3.4" /><path d="M9 3.2h6v3.2H9zM8.4 13.2l2.5 2.5 4.7-4.9" /></>,
          <path fillRule="evenodd" d="M8 4.1C8 3 8.8 2.2 9.8 2.2h4.4c1 0 1.8.8 1.8 1.9h.7a4 4 0 0 1 4 4v9.7a4 4 0 0 1-4 4H7.3a4 4 0 0 1-4-4V8.1a4 4 0 0 1 4-4Zm8.6 7.3a1.2 1.2 0 0 0-1.7-1.7l-4 4.1-1.7-1.7a1.2 1.2 0 1 0-1.7 1.7l2.5 2.5c.5.5 1.3.5 1.8 0Z" />),
      },
  {
    id: 'analytics', path: '/mobile/analytics', label: 'Analytics',
    icon: icon(<path d="M5 20v-6.5M12 20V4M19 20V9.5" strokeWidth="3.2" />,
      <><rect x="2.6" y="11.5" width="4.9" height="10" rx="2.1" /><rect x="9.55" y="2.5" width="4.9" height="19" rx="2.1" /><rect x="16.5" y="7.5" width="4.9" height="14" rx="2.1" /></>),
  },
];

const HOME = 2;

/** The bottom bar: a dark strip with a yellow ticket that slides to the open tab. */
export function Dock({ compact, unreadChat, onReselect }: { compact: boolean; unreadChat: boolean; onReselect: () => void }) {
  const { pathname } = useLocation();
  const found = TABS.findIndex((t) => pathname.startsWith(t.path));
  // Practice, settings and the other pages are opened from Home.
  const active = found < 0 ? HOME : found;

  // The ticket slides between tabs, but shouldn't slide in from the side when the page first opens.
  const ticket = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => ticket.current?.classList.add('is-ready'));
    return () => cancelAnimationFrame(frame);
  }, []);

  const tap = () => { if (IS_NATIVE_APP) Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); };

  return (
    <div className={`dk ${compact ? 'is-compact' : ''}`}>
      <nav aria-label="Main">
        <span ref={ticket} className="dk-ticket" style={{ transform: `translateX(${active * 100}%)` }} aria-hidden="true"><i /></span>
        {TABS.map((tab, i) => {
          const inside = (
            <>
              <span className="dk-icon">{tab.icon}{tab.id === 'chat' && unreadChat && active !== i && <em />}</span>
              <b>{tab.label}</b>
              {tab.id === 'chat' && unreadChat && <span className="sr-only">, unread messages</span>}
            </>
          );
          if (tab.path === STORE) {
            return (
              <a key={tab.id} id="store-mobile-dock-btn" href={STORE} onClick={(e) => { tap(); if (IS_NATIVE_APP) { e.preventDefault(); Browser.open({ url: STORE }); } }}>
                {inside}
              </a>
            );
          }
          return (
            <NavLink key={tab.id} to={tab.path} className={i === active ? 'is-on' : ''} onClick={(e) => { tap(); if (pathname === tab.path) { e.preventDefault(); onReselect(); } }}>
              {inside}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
