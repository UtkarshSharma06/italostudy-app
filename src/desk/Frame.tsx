import { Suspense, lazy, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from 'next-themes';
import { getOptimizedImageUrl } from '@/lib/image-optimizer';
import { Avatar, Icon, IconBtn, Menu, MenuItem, TopSlot, cx, type IconName } from './kit';
import { examShort } from './shop';
import './desk.css';
import './soften.css';

const NotificationDropdown = lazy(() => import('@/components/NotificationDropdown'));
const FeedbackDialog = lazy(() => import('@/components/FeedbackDialog').then((m) => ({ default: m.FeedbackDialog })));

export interface FrameProps {
  children: ReactNode;
  /** Pages that hide the side menu: none of the student's own, only the ones opened for editing. */
  bare?: boolean;
  announcement: ReactNode;
  exam: { id?: string; name?: string } | null;
  exams: { id: string; name: string; isSoon?: boolean; sections?: unknown[]; subjects?: unknown[] }[];
  onExam: (exam: any) => void;
  onNav: (path: string) => void;
  onDoubtster: () => void;
  onSlots: () => void;
  onSignOut: () => void;
  onPlans?: () => void;
  plansLabel: string;
  planName: string;
  person: { name: string; avatar?: string | null };
  isAdmin: boolean;
  community: boolean;
  unread: boolean;
  apply: boolean;
  storeCount: number;
  collapsed: boolean;
  onCollapse: (v: boolean) => void;
}

type Item = [IconName, string, string];
const NAV: Item[][] = [
  [['home', 'Home', '/dashboard'], ['pen', 'Practice', '/practice'], ['clock', 'Mock tests', '/mock-exams'], ['play', 'Courses', '/courses'], ['grid', 'Subjects', '/subjects'], ['file', 'Notes and PDFs', '/notes']],
  [['bars', 'Analytics', '/analytics'], ['hist', 'History', '/history'], ['mark', 'Saved', '/bookmarks']],
  [['bag', 'Book store', '/bookstore'], ['chat', 'Community', '/community'], ['uni', 'Apply to university', '/apply-university'], ['dl', 'Resources', '/resources'], ['blog', 'Blog', '/blog']],
];
/** Pages inside a section keep that section lit in the menu. */
const PARENT: [RegExp, string][] = [
  [/^\/study-planner|^\/student\/|^\/u\//, '/dashboard'], [/^\/start-test/, '/practice'], [/^\/(mock-|waiting-room|solutions|detailed-analysis)/, '/mock-exams'],
  [/^\/courses/, '/courses'], [/^\/(learning|labs)/, '/subjects'], [/^\/notes/, '/notes'], [/^\/community/, '/community'], [/^\/apply-university/, '/apply-university'], [/^\/results/, '/history'], [/^\/(settings|billing)/, '/settings'],
];

export function Frame(p: FrameProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const here = PARENT.find(([re]) => re.test(pathname))?.[1] ?? pathname;
  const shown = (path: string) => (path === '/community' ? p.community : path === '/apply-university' ? p.apply : true);

  return (
    <div className="dk dk-app">
      {!p.bare && (
        <aside className={cx('dk-side', p.collapsed && 'is-min')}>
          <div className="dk-side-h">
            {!p.collapsed && <Link to="/dashboard" aria-label="ItaloStudy, home"><img src="/logo.webp" alt="ItaloStudy" width={128} /></Link>}
            <IconBtn n="side" label={p.collapsed ? 'Open the menu' : 'Make the menu smaller'} onClick={() => p.onCollapse(!p.collapsed)} s={19} />
          </div>
          <Menu button={({ toggle, open }) => (
            <button type="button" className="dk-exam" onClick={toggle} aria-expanded={open} title="Change exam"><span>{p.exam?.name ? examShort(p.exam.name) : 'Choose an exam'}</span><Icon n={p.collapsed ? 'swap' : 'down2'} s={18} /></button>
          )} items={(close) => p.exams.map((e) => (
              <MenuItem key={e.id} disabled={e.isSoon} on={e.id === p.exam?.id} sub={e.isSoon ? 'Coming soon' : `${e.sections?.length || e.subjects?.length || 0} sections`} onClick={() => { close(); if (e.id !== p.exam?.id) p.onExam(e); }}>{e.name}</MenuItem>
            ))} />
          <div className="dk-side-n">
            {NAV.map((group, g) => (
              <nav key={g}>
                {group.filter((x) => shown(x[2])).map(([icon, label, path]) => {
                  const on = here === path;
                  return (
                    <button key={path} type="button" id={path === '/bookstore' ? 'store-sidebar-btn' : undefined} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} title={p.collapsed ? label : undefined} onClick={() => p.onNav(path)}>
                      <Icon n={icon} w={on ? 2 : 1.7} /><span>{label}</span>
                      {path === '/community' && p.unread && <em title="New messages" />}
                      {path === '/bookstore' && p.storeCount > 0 && <small>{p.storeCount} yours</small>}
                    </button>
                  );
                })}
              </nav>
            ))}
            <nav><button type="button" id="doubtster-sidebar-btn" title="Doubtster, coming soon" onClick={p.onDoubtster}><img src="/doubtster-icon.svg" alt="" /><span>Doubtster</span><small>Soon</small></button></nav>
          </div>
          <Menu up button={({ toggle, open }) => (
            <button type="button" className={cx('dk-me', here === '/settings' && 'on')} onClick={toggle} aria-expanded={open} title={p.collapsed ? p.person.name : undefined}>
              <Avatar src={p.person.avatar ? getOptimizedImageUrl(p.person.avatar, 80, 80) : null} name={p.person.name} />
              <span><b>{p.person.name}</b>{p.planName}</span><Icon n="gear" />
            </button>
          )} items={(close) => <>
              <MenuItem icon="gear" onClick={() => { close(); navigate('/settings'); }}>Settings</MenuItem>
              <MenuItem icon="card" onClick={() => { close(); navigate('/billing'); }}>Plan and billing</MenuItem>
              <MenuItem icon="mail" onClick={() => { close(); window.open('https://italostudy.com/contact', '_blank', 'noopener,noreferrer'); }}>Contact us</MenuItem>
              <MenuItem icon="out" onClick={() => { close(); p.onSignOut(); }}>Sign out</MenuItem>
            </>} />
        </aside>
      )}
      <div className="dk-main">
        {p.announcement}
        {!p.bare && (
          <div className="dk-top">
            <div ref={setSlot} />
            <div>
              <button type="button" onClick={p.onSlots}><Icon n="seat" s={19} />Slot tracker</button>
              <Suspense fallback={null}><FeedbackDialog trigger={<button type="button"><Icon n="warn" s={19} />Report a bug</button>} /></Suspense>
              {p.isAdmin && <IconBtn n="shield" label="Admin panel" onClick={() => navigate('/admin')} />}
              <IconBtn n={theme === 'dark' ? 'moon' : 'sun'} label={theme === 'dark' ? 'Use the light look' : 'Use the dark look'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
              <Suspense fallback={<span style={{ width: 36 }} />}><NotificationDropdown /></Suspense>
              {p.onPlans && <button type="button" className="is-up" onClick={p.onPlans}>{p.plansLabel}</button>}
            </div>
          </div>
        )}
        <TopSlot.Provider value={p.bare ? null : slot}><main className="dkx">{p.children}</main></TopSlot.Provider>
      </div>
    </div>
  );
}

