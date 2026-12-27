import type { ReactNode } from 'react';
import { PLANS_ENABLED, PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Btn, Chips, Empty, Icon, IconBtn, KV, LinkBtn, Meter, Page, PageBar, Row, Search, Section, Seg, Spin, Title } from './kit';

export const Cover = ({ src, size }: { src?: string | null; size: number }) => (
  <span className="au-cover" style={{ width: size, height: size }}><Icon n="cap" s={size * 0.42} />{src && <img src={src} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}</span>
);

interface CourseRowProps { title: string; img?: string | null; facts: string; right: ReactNode; progress?: number; saved: boolean; onSave: (e: React.MouseEvent) => void; onOpen: () => void }
export const CourseRow = (p: CourseRowProps) => (
  <div className="au-course">
    <button type="button" onClick={p.onOpen}>
      <Cover src={p.img} size={66} />
      <span className="au-row-t"><b>{p.title}</b><small>{p.facts}</small>{p.progress !== undefined && <span className="au-inline"><Meter v={p.progress} w={92} />{p.progress}%</span>}</span>
      <strong>{p.right}</strong>
    </button>
    <IconBtn n="heart" label={p.saved ? 'Remove from wishlist' : 'Add to wishlist'} on={p.saved} onClick={p.onSave} />
  </div>
);

type Tab = 'My Batches' | 'All Courses' | 'Completed' | 'Wishlist';
interface CoursesProps { tab: Tab; setTab: (t: Tab) => void; search: string; setSearch: (s: string) => void; sort: string; setSort: (s: string) => void; loading: boolean; count: number; rows: ReactNode; picks: ReactNode; offer: ReactNode }
export const CourseList = (p: CoursesProps) => (
  <Page>
    <Title>Courses</Title>
    <Search value={p.search} onChange={p.setSearch} placeholder="Search courses" />
    <Chips scroll label="Show" items={[{ id: 'All Courses' as Tab, label: 'All' }, { id: 'My Batches' as Tab, label: 'Mine' }, { id: 'Completed' as Tab, label: 'Completed' }, { id: 'Wishlist' as Tab, label: 'Wishlist' }]} value={p.tab} onPick={p.setTab} />
    {p.loading ? <div className="au-load"><Spin /></div> : (
      <>
        {p.count > 1 && (
          <label className="au-select is-quiet"><b>{p.count} courses</b><select aria-label="Sort by" value={p.sort} onChange={(e) => p.setSort(e.target.value)}><option value="newest">Newest first</option>{PURCHASES_ENABLED && <><option value="price_low">Lowest price</option><option value="price_high">Highest price</option></>}</select><Icon n="go" s={16} /></label>
        )}
        {p.count ? <div className="au-list">{p.rows}</div> : (
          <Empty icon="play" title={p.search ? 'No course with that name' : p.tab === 'My Batches' ? 'You don’t have a course yet' : p.tab === 'Completed' ? 'No finished course yet' : p.tab === 'Wishlist' ? 'Your wishlist is empty' : 'No courses yet'}
            action={PLANS_ENABLED && !p.search && p.tab !== 'All Courses' ? <Btn onClick={() => p.setTab('All Courses')}>See all courses</Btn> : undefined}>
            {p.search ? 'Check the spelling or try a shorter word.' : p.tab === 'Wishlist' ? 'Tap the heart on a course to keep it here.' : PLANS_ENABLED ? undefined : 'Courses on your account appear here.'}
          </Empty>
        )}
        {p.offer}
        {p.picks && <Section title="Good to start with"><div className="au-list">{p.picks}</div></Section>}
      </>
    )}
  </Page>
);

interface CourseProps {
  title: string; img?: string | null; about: string; tab: 'description' | 'classes'; setTab: (t: 'description' | 'classes') => void;
  subjects: { id: string; title: string }[]; chapters: Record<string, number>; access: string; oneTime: boolean; type?: string; starts?: string; features: string[]; text?: string;
  onPreview?: () => void; onSubject: (id: string) => void; onBack: () => void; onShare: () => void; offer?: ReactNode; foot: ReactNode; children?: ReactNode;
}
export function CoursePage(p: CourseProps) {
  const total = Object.values(p.chapters).reduce((a, b) => a + b, 0);
  return (
    <>
      <PageBar onBack={p.onBack} asks><IconBtn n="share" label="Share" onClick={p.onShare} /></PageBar>
      <Page className="au-grow">
        <div className="au-chead"><Cover src={p.img} size={104} /><div><h1>{p.title}</h1><p>{p.about}</p></div></div>
        <Seg label="Show" items={[{ id: 'description', label: 'About' }, { id: 'classes', label: 'Lessons' }]} value={p.tab} onPick={p.setTab} />
        {p.tab === 'description' ? (
          <>
            <div className="au-gap-s">
              {p.subjects.length > 0 && <KV k="Subjects" v={p.subjects.length} />}{total > 0 && <KV k="Chapters" v={total} />}{p.type && <KV k="Lessons" v={p.type} />}<KV k="Access" v={p.access} />{p.starts && <KV k="Starts" v={p.starts} />}{p.oneTime && <KV k="Payment" v="One time" />}
            </div>
            {p.onPreview && <Section title="Free lesson"><div className="au-list"><Row icon="play" title="Watch the preview" onClick={p.onPreview} /></div></Section>}
            {p.features.length > 0 && <Section title="What’s inside"><div className="au-ticks">{p.features.map((f, k) => <p key={k}><Icon n="ok" s={20} w={2.2} />{f}</p>)}</div></Section>}
            {p.text && <Section title="About this course"><p className="au-body au-pre">{p.text}</p></Section>}
          </>
        ) : p.subjects.length ? (
          <div className="au-list is-tall">{p.subjects.map((s) => <Row key={s.id} title={s.title} sub={`${p.chapters[s.id] || 0} chapter${p.chapters[s.id] === 1 ? '' : 's'}`} onClick={() => p.onSubject(s.id)} />)}</div>
        ) : <p className="au-mut au-gap">Lessons will be added soon.</p>}
        {p.offer}
      </Page>
      {p.foot}
      {p.children}
    </>
  );
}
/** Price on the left, button on the right, fixed above the bottom bar. */
export const BuyBar = ({ price, was, note, children }: { price?: string; was?: string; note?: ReactNode; children: ReactNode }) => (
  <div className="au-buy">{(price || note) && <p>{price && <b>{price}</b>}{was && <s>{was}</s>}{note}</p>}{children}</div>
);

interface ChaptersProps { title: string; loading: boolean; chapters: { id: string; title: string; _lectureCount?: number; _pdfCount?: number }[]; onOpen: (c: any) => void; onBack: () => void }
export const Chapters = (p: ChaptersProps) => (
  <>
    <PageBar title={p.title} onBack={p.onBack} asks />
    <Page>
      <Title>{p.chapters.length} chapter{p.chapters.length === 1 ? '' : 's'}</Title>
      {p.chapters.length === 0 && <p className="au-mut">No chapters yet.</p>}
      <div className="au-list is-tall">
        {p.chapters.map((c, k) => <Row key={c.id} lead={<span className="au-num">{k + 1}</span>} title={c.title} sub={`${c._lectureCount || 0} lesson${c._lectureCount === 1 ? '' : 's'}${c._pdfCount ? `, ${c._pdfCount} note${c._pdfCount === 1 ? '' : 's'}` : ''}`} onClick={() => p.onOpen(c)} />)}
      </div>
    </Page>
  </>
);

interface LessonsProps {
  title: string; tab: 'lectures' | 'pdfs'; setTab: (t: 'lectures' | 'pdfs') => void; onBack: () => void; hasAccess: boolean;
  lessons: { id: string; title: string; youtube_video_id: string; thumbnail_url?: string; duration_seconds: number | null; is_preview: boolean }[]; done: Set<string>; onPlay: (l: any) => void;
  notes: { id: string; title: string; pdf_url: string; is_preview: boolean }[]; offer?: ReactNode; children?: ReactNode;
}
const NO_ACCESS = PLANS_ENABLED ? 'With the course' : 'Not in your plan';
export const Lessons = (p: LessonsProps) => (
  <>
    <PageBar title={p.title} onBack={p.onBack} asks />
    <Page>
      <Seg label="Show" items={[{ id: 'lectures', label: `Lessons ${p.lessons.length || ''}` }, { id: 'pdfs', label: `Notes ${p.notes.length || ''}` }]} value={p.tab} onPick={p.setTab} />
      {p.tab === 'lectures' ? (
        p.lessons.length ? (
          <div className="au-list is-tall">
            {p.lessons.map((l) => {
              const open = p.hasAccess || l.is_preview;
              const done = p.done.has(l.id);
              const at = Number(localStorage.getItem(`yt_progress_${l.youtube_video_id}`)) || 0;
              const part = !done && open && at > 5 && l.duration_seconds ? Math.min(99, Math.round((at / l.duration_seconds) * 100)) : 0;
              const long = l.duration_seconds ? Math.max(1, Math.round(l.duration_seconds / 60)) : 0;
              const facts = [part ? `${Math.max(1, Math.round((l.duration_seconds! - at) / 60))} min left` : long && `${long} min`, done && 'done', !open && NO_ACCESS, l.is_preview && !p.hasAccess && 'free'].filter(Boolean).join(', ');
              const img = l.thumbnail_url || (l.youtube_video_id ? `https://img.youtube.com/vi/${l.youtube_video_id}/mqdefault.jpg` : null);
              return (
                <Row key={l.id} title={l.title} sub={facts || undefined} plain onClick={() => p.onPlay(l)} right={part ? <Meter v={part} w={56} /> : undefined}
                  lead={<span className={`au-thumb ${done ? 'is-done' : ''}`}>{img && <img src={img} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}<em><Icon n={done ? 'ok' : open ? 'playSolid' : 'lock'} s={16} w={done ? 2.6 : 1.9} /></em></span>} />
              );
            })}
          </div>
        ) : <Empty icon="play" title="No lessons yet">They’ll appear here when they’re ready.</Empty>
      ) : p.notes.length ? (
        <div className="au-list is-tall">
          {p.notes.map((n) => (p.hasAccess || n.is_preview) ? (
            <div className="au-row" key={n.id}><Icon n="file" /><a className="au-row-t" href={n.pdf_url} target="_blank" rel="noopener noreferrer"><b>{n.title}</b><small>{n.is_preview && !p.hasAccess ? 'PDF, free' : 'PDF'}</small></a><a className="au-ib" href={n.pdf_url} download aria-label={`Download ${n.title}`}><Icon n="down" s={20} /></a></div>
          ) : <Row key={n.id} icon="lock" title={n.title} sub={NO_ACCESS} />)}
        </div>
      ) : <Empty icon="file" title="No notes yet">They’ll appear here when they’re ready.</Empty>}
      {p.offer}
    </Page>
    {p.children}
  </>
);

/** One quiet line that offers something, with a way to close it. */
export const Offer = ({ title, children, action, onClick, onClose }: { title: ReactNode; children?: ReactNode; action: ReactNode; onClick: () => void; onClose?: () => void }) => (
  <div className="au-offer"><p><b>{title}</b>{children}</p><Btn small onClick={onClick}>{action}</Btn>{onClose && <button type="button" className="au-ib" onClick={onClose} aria-label="Hide this"><Icon n="x" s={18} /></button>}</div>
);
/** Global Plus, in the accent colour. */
export const PlusCard = ({ name, price, children, onClick, onClose }: { name: string; price: string; children: ReactNode; onClick: () => void; onClose?: () => void }) => (
  <div className="au-plus"><button type="button" onClick={onClick}><span><b>{name}</b>{children}</span><strong>{price}</strong></button>{onClose && <LinkBtn onClick={onClose}>Hide this</LinkBtn>}</div>
);
