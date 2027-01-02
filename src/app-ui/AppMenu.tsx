import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from 'next-themes';
import { Browser } from '@capacitor/browser';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { openDoubtsterIntro } from '@/lib/doubtster';
import { usePurchasedBooks } from '@/hooks/usePurchasedBooks';
import { Avatar, Icon, Row, Sheet, Switch, useEscape, type IconName } from './kit';

interface Props {
  open: boolean;
  onClose: () => void;
  onSeats?: () => void;
  onReport: () => void;
  onHelp: () => void;
  unreadHelp: number;
}

/** Everything that isn't on the bottom bar, plus the exam switch, dark mode and sign out. */
export function AppMenu({ open, onClose, onSeats, onReport, onHelp, unreadHelp }: Props) {
  const { profile, signOut } = useAuth() as any;
  const { activeExam, setActiveExam, allExams, refreshExams } = useExam();
  const { theme, setTheme } = useTheme();
  const { books } = usePurchasedBooks();
  const navigate = useNavigate();
  const [pickingExam, setPickingExam] = useState(false);
  useEscape(open && !pickingExam, onClose);
  if (!open) return null;

  const go = (path: string) => {
    onClose();
    if (path.startsWith('http')) Browser.open({ url: path });
    else navigate(path);
  };
  const then = (fn: () => void) => () => { onClose(); fn(); };
  const switchExam = async (id: string) => {
    await setActiveExam(id);
    setPickingExam(false);
    onClose();
    navigate('/mobile/dashboard');
  };

  // The store sells outside Google Play and the marketing site links to the website's prices, so both are left out of the Play version.
  const items: { icon: IconName; label: string; path: string; right?: string; sells?: boolean }[] = [
    { icon: 'grid', label: 'Practice', path: '/mobile/practice' },
    { icon: 'clock', label: 'Mock exams', path: '/mobile/mock-exams' },
    { icon: 'play', label: 'Courses', path: '/courses' },
    { icon: 'file', label: 'Notes and PDFs', path: '/mobile/notes' },
    { icon: 'blog', label: 'My books', path: '/bookstore', right: books.length ? String(books.length) : undefined },
    { icon: 'bag', label: 'Store', path: 'https://store.italostudy.com', sells: true },
    { icon: 'bars', label: 'Subjects', path: '/mobile/subjects' },
    { icon: 'hist', label: 'History', path: '/mobile/history' },
    { icon: 'mark', label: 'Saved questions', path: '/mobile/bookmarks' },
    { icon: 'link', label: 'Resources', path: 'https://italostudy.com/resources', sells: true },
  ];

  return (
    <div className="au-menu" role="dialog" aria-modal="true" aria-label="Menu" data-state="open">
      <header>
        <img src={theme === 'dark' ? '/logo-dark-compact.webp' : '/sidebar-logo.webp'} alt="ItaloStudy" />
        <button type="button" className="au-ib" onClick={onClose} aria-label="Close menu"><Icon n="x" s={24} w={2} /></button>
      </header>
      <Row lead={<Avatar name={profile?.display_name} src={profile?.avatar_url} />} title={profile?.display_name || 'Student'} sub="View profile" onClick={() => go('/mobile/settings')} />
      <Row icon="swap" className="is-slim" title="Exam" right={<small>{activeExam?.name || 'Choose'}</small>} onClick={() => { setPickingExam(true); refreshExams(); }} />
      <div className="au-group" style={{ borderTop: '1px solid var(--line)' }}>
        {items.filter((x) => PURCHASES_ENABLED || !x.sells).map((x) => (
          <Row key={x.label} icon={x.icon} className="is-slim" title={x.label} plain right={x.right && <small>{x.right}</small>} onClick={() => go(x.path)} />
        ))}
        {onSeats && <Row icon="seat" className="is-slim" title="Free exam seats" plain onClick={then(onSeats)} />}
        <Row lead={<img className="au-doubt" src="/doubtster-icon.svg" alt="" />} className="is-slim" title="Doubtster" plain right={<small>Coming soon</small>} onClick={then(() => openDoubtsterIntro())} />
      </div>
      <div className="au-group">
        <Row icon="moon" className="is-slim" title="Dark mode" right={<Switch on={theme === 'dark'} label="Dark mode" onChange={(v) => setTheme(v ? 'dark' : 'light')} />} />
        <Row icon="chat" className="is-slim" title="Help and contact" plain right={unreadHelp ? <small>{unreadHelp} new</small> : undefined} onClick={then(onHelp)} />
        <Row icon="warn" className="is-slim" title="Report a problem" plain onClick={then(onReport)} />
        <Row icon="out" className="is-slim" title="Sign out" plain onClick={() => signOut()} />
      </div>

      <Sheet open={pickingExam} onClose={() => setPickingExam(false)} title="Your exam">
        {/* Live and "soon" exams from the admin panel. Drafts stay hidden. */}
        {Object.values(allExams as Record<string, any>)
          .filter((exam) => exam.isLive !== false || exam.isSoon)
          .sort((a, b) => (a.isSoon === b.isSoon ? 0 : a.isSoon ? 1 : -1))
          .slice(0, 5)
          .map((exam) => (
            <Row key={exam.id} title={exam.name} disabled={exam.isSoon} onClick={() => switchExam(exam.id)}
              right={exam.isSoon ? <small>Soon</small> : activeExam?.id === exam.id ? <span className="au-right"><Icon n="ok" s={20} w={2.4} /></span> : undefined} />
          ))}
      </Sheet>
    </div>
  );
}
