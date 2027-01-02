import { Suspense, lazy, useState, type ReactNode, type RefObject } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from 'next-themes';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { PLANS_ENABLED, PLAY_BILLING } from '@/lib/nativeApp';
import { usePricing } from '@/context/PricingContext';
import { Bar, BarSlot, Icon, LinkBtn, Skeleton, type IconName } from './kit';
import { AppMenu } from './AppMenu';
import { openShop } from './books';

const AnnouncementBar = lazy(() => import('@/components/AnnouncementBar'));
const FeedbackDialog = lazy(() => import('@/components/FeedbackDialog').then((m) => ({ default: m.FeedbackDialog })));
const SupportWidget = lazy(() => import('@/components/SupportWidget'));

// Without a path, the store's website opens over the app.
const TABS: { icon: IconName; label: string; path?: string }[] = [
  { icon: 'play', label: 'Courses', path: '/courses' },
  { icon: 'chat', label: 'Chat', path: '/mobile/community' },
  { icon: 'home', label: 'Home', path: '/mobile/dashboard' },
  PLAY_BILLING ? { icon: 'blog', label: 'My books', path: '/bookstore' } : { icon: 'bag', label: 'Store' },
  { icon: 'bars', label: 'Analytics', path: '/mobile/analytics' },
];

// These open with the logo and menu. Every other page has a back arrow and its own name.
const MAIN_PAGES = ['/mobile/dashboard', '/mobile/practice', '/mobile/mock-exams', '/mobile/analytics', '/courses', '/bookstore'];
const TITLES: [RegExp, string][] = [
  [/mobile\/notes/, 'Notes and PDFs'], [/subjects/, 'Subjects'], [/learning/, 'Lessons and files'], [/labs/, 'Virtual labs'],
  [/history/, 'History'], [/bookmarks/, 'Saved questions'], [/settings/, 'Settings'], [/billing/, 'Plan and billing'],
  [/notifications/, 'Notifications'], [/apply-university/, 'University admission'], [/pricing/, 'Plans'],
  [/community/, 'Student chat'], [/study-planner/, 'Study plan'],
];

/** The bottom bar. On pages that aren't on it, such as Practice, Home stays marked. */
export function AppDock({ unreadChat, onReselect }: { unreadChat: boolean; onReselect: () => void }) {
  const { pathname } = useLocation();
  const found = TABS.findIndex((t) => t.path && pathname.startsWith(t.path));
  const active = found < 0 ? 2 : found;
  const tap = () => { Haptics.impact({ style: ImpactStyle.Light }).catch(() => {}); };
  return (
    <nav className="au-dock" aria-label="Main">
      {TABS.map((tab, i) => {
        const on = i === active;
        const inside = (
          <>
            <Icon n={on && tab.icon === 'home' ? 'homeSolid' : tab.icon} s={24} w={on ? 2.2 : 1.7} />
            {tab.icon === 'chat' && unreadChat && !on && <em />}
            <b>{tab.label}</b>
            {tab.icon === 'chat' && unreadChat && <span className="sr-only">, unread messages</span>}
          </>
        );
        if (!tab.path) return <button type="button" key={tab.label} id="store-mobile-dock-btn" onClick={() => { tap(); openShop(); }}>{inside}</button>;
        return (
          <NavLink key={tab.label} to={tab.path} className={on ? 'on' : ''} onClick={(e) => { tap(); if (pathname === tab.path) { e.preventDefault(); onReselect(); } }}>{inside}</NavLink>
        );
      })}
    </nav>
  );
}

interface Props {
  children: ReactNode;
  isLoading?: boolean;
  hideHeader?: boolean;
  mainRef: RefObject<HTMLElement>;
  unreadChat: boolean;
  unreadNews: boolean;
  canSeeNews: boolean;
  canUpgrade: boolean;
  isExpired: boolean;
  onSeats?: () => void;
  /** Dialogs that can appear on any page. */
  extras?: ReactNode;
}

/** The app's frame around every page. MobileLayout does the thinking and hands over the results. */
export function Shell({ children, isLoading, hideHeader, mainRef, unreadChat, unreadNews, canSeeNews, canUpgrade, isExpired, onSeats, extras }: Props) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { openPricingModal } = usePricing();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [unreadHelp, setUnreadHelp] = useState(0);
  const upgrade = PLANS_ENABLED && canUpgrade;

  const [slot, setSlot] = useState<HTMLElement | null>(null);
  let top: ReactNode = null;
  if (!hideHeader) {
    top = MAIN_PAGES.includes(pathname) ? (
      <header className="au-head">
        <button type="button" id="doubtster-header-btn" className="au-ib" onClick={() => setMenuOpen(true)} aria-label="Menu"><Icon n="menu" s={24} />{unreadHelp > 0 && <em />}</button>
        <img src={theme === 'dark' ? '/logo-dark-compact.webp' : '/sidebar-logo.webp'} alt="ItaloStudy" />
        <span />
        {upgrade && <LinkBtn onClick={openPricingModal}>{isExpired ? 'Renew' : 'Upgrade'}</LinkBtn>}
        {canSeeNews && <button type="button" className="au-ib" onClick={() => navigate('/mobile/notifications')} aria-label={unreadNews ? 'Notifications, new' : 'Notifications'}><Icon n="bell" s={24} />{unreadNews && <em />}</button>}
      </header>
    ) : (
      <Bar title={TITLES.find(([at]) => at.test(pathname))?.[1]} onBack={() => (window.history.length > 1 ? navigate(-1) : navigate('/mobile/dashboard'))} />
    );
  }

  return (
    <div className="au-frame">
      <Suspense fallback={null}><AnnouncementBar /></Suspense>
      <div className="au-top"><div>{top}</div><div ref={setSlot} /></div>
      <main ref={mainRef} className="au-main">{isLoading ? <Skeleton /> : <BarSlot.Provider value={slot}>{children}</BarSlot.Provider>}</main>
      <AppDock unreadChat={unreadChat} onReselect={() => mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' })} />
      <AppMenu open={menuOpen} onClose={() => setMenuOpen(false)} onSeats={onSeats} onReport={() => setReporting(true)} onHelp={() => setHelpOpen(true)} unreadHelp={unreadHelp} />
      <Suspense fallback={null}>
        <SupportWidget open={helpOpen} onOpenChange={setHelpOpen} onUnread={setUnreadHelp} />
        <FeedbackDialog trigger={<span hidden />} open={reporting} onOpenChange={setReporting} />
      </Suspense>
      {extras}
    </div>
  );
}
