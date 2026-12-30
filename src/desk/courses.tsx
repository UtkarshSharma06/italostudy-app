import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { usePricing } from '@/context/PricingContext';
import { usePlanAccess } from '@/hooks/usePlanAccess';
import SecureYouTubePlayer from '@/components/courses/SecureYouTubePlayer';
import { Back, Btn, cx, day, Empty, H1, Icon, IconBtn, Lk, Loading, Meter, Modal, Page, Pills, plural, Search, Section, Seg, subjectArt } from './kit';
import { useShop } from './shop';
import './courses.css';

const Pic = ({ src, name, className, children }: { src?: string | null; name: string; className: string; children?: ReactNode }) => {
  const [bad, setBad] = useState(false);
  const own = Boolean(src) && !bad;
  return <span className={cx(className, !own && 'is-art')}><img src={own ? src! : subjectArt(name)} alt="" loading="lazy" onError={() => setBad(true)} />{children}</span>;
};
/** A long description from the admin panel: paragraphs, lists and small headings, folded after the start. */
export function Prose({ text, skip, max = 420 }: { text: string; skip?: string; max?: number }) {
  const [all, setAll] = useState(false);
  const same = (a: string) => a.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean).sort().join();
  const lines = text.replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '').split(/\n+/).map((x) => x.trim()).filter(Boolean).filter((x, k) => !(k === 0 && skip && same(x) === same(skip)));
  const parts: { t: 'p' | 'h' | 'l'; v: string[] }[] = [];
  lines.forEach((x) => {
    const li = /^[•\-*–]\s+/.test(x) || /^[A-Z][^.]{2,44} — /.test(x);
    if (li) { const last = parts[parts.length - 1]; const v = x.replace(/^[•\-*–]\s+/, '').replace(' — ', ': '); if (last?.t === 'l') last.v.push(v); else parts.push({ t: 'l', v: [v] }); } else parts.push({ t: x.length < 48 && !/[.!?]$/.test(x) ? 'h' : 'p', v: [x.replace(/ — /g, ', ')] });
  });
  let used = 0; const cut = parts.findIndex((x) => { used += x.v.join('').length; return used > max; });
  const fold = cut >= 0 && cut < parts.length - 1;
  const shown = all || !fold ? parts : parts.slice(0, Math.max(1, cut + (cut ? 0 : 1)));
  return (
    <div className="dk-prose">
      {shown.map((x, k) => (x.t === 'l' ? <ul key={k}>{x.v.map((v) => <li key={v}>{v}</li>)}</ul> : x.t === 'h' ? <h3 key={k}>{x.v[0].replace(/:$/, '')}</h3> : <p key={k}>{x.v[0]}</p>))}
      {fold && <Lk onClick={() => setAll(!all)} aria-expanded={all}>{all ? 'Show less' : 'Read all of it'}</Lk>}
    </div>
  );
}
/** What is in the yearly plan today, counted from the shop. */
export function usePlus() {
  const shop = useShop();
  const { config, openPricingModal } = usePricing();
  const { isGlobalPlus } = usePlanAccess();
  const plan = isGlobalPlus ? undefined : shop.plan('global_plus');
  const cycle = plan?.cycles?.find((c) => c.isOneTime) || plan?.cycles?.[0];
  return plan && cycle && config ? { price: shop.text(cycle.price, cycle.regionalPrices), books: (plan.includedProductIds || []).length, open: () => openPricingModal() } : null;
}

/* ---------- list ---------- */

interface CardProps { title: string; img?: string | null; enrolled: boolean; mine: boolean; progress: number; until?: string; soon: boolean; opens?: string; free: boolean; sample: boolean; price: string; was?: string; saved: boolean; onSave: (e: React.MouseEvent) => void; onOpen: () => void }
export const CourseCardView = (p: CardProps) => (
  <div className="dk-cc">
    <button type="button" onClick={p.onOpen}>
      <Pic src={p.img} name={p.title} className="dk-cv" />
      <b>{p.title}</b>
      {p.mine
        ? <span className="dk-cc-f"><span>{p.soon ? p.opens ? `Opens ${p.opens}` : 'Coming soon' : p.progress > 0 ? `${p.progress}% done` : p.until ? `Until ${p.until}` : 'Not started'}</span>{!p.soon && <Meter v={p.progress} n={30} w={130} h={12} />}</span>
        : <span className="dk-cc-f">
          {p.enrolled ? <span className="is-has">You have this course</span> : <span className={p.sample && !p.soon ? 'is-has' : undefined}>{p.soon ? p.opens ? `Opens ${p.opens}` : 'Coming soon' : p.sample ? 'One lesson is free' : 'Out now'}</span>}
          {!p.enrolled && <span><strong>{p.free ? 'Free' : p.price}</strong>{!p.free && p.was && <s>{p.was}</s>}</span>}
        </span>}
    </button>
    <IconBtn n="heart" label={p.saved ? 'Remove from wishlist' : 'Add to wishlist'} on={p.saved} onClick={p.onSave} s={19} />
  </div>
);

type Tab = 'My Batches' | 'All Courses' | 'Completed' | 'Wishlist';
const TABS: { id: Tab; label: string }[] = [{ id: 'All Courses', label: 'All courses' }, { id: 'My Batches', label: 'My courses' }, { id: 'Completed', label: 'Finished' }, { id: 'Wishlist', label: 'Wishlist' }];
interface ListProps { tab: Tab; setTab: (t: Tab) => void; search: string; setSearch: (s: string) => void; sort: string; setSort: (s: string) => void; loading: boolean; count: number; rows: ReactNode; picks: ReactNode; banner: boolean; hideBanner: () => void }
export function CourseList(p: ListProps) {
  const plus = usePlus();
  const none = { 'My Batches': 'You don’t have a course yet', Completed: 'No finished course yet', Wishlist: 'Your wishlist is empty', 'All Courses': 'No courses yet' }[p.tab];
  return (
    <Page>
      <H1 sub="Recorded lessons, one course for each section." right={<Search value={p.search} onChange={p.setSearch} placeholder="Search courses" w={300} />}>Courses</H1>
      {p.banner && plus && (
        <div className="dk-pb"><p><b>All of these, plus the books and mocks, come with Global Plus.</b>{plus.price} for one year, paid once.</p><Btn white onClick={plus.open}>See Global Plus</Btn><IconBtn n="x" label="Hide this" onClick={p.hideBanner} s={18} /></div>
      )}
      <div className="dk-bar">
        <Pills label="Show" items={TABS} value={p.tab} onPick={p.setTab} />
        <label className="dk-sort"><select aria-label="Sort by" value={p.sort} onChange={(e) => p.setSort(e.target.value)}><option value="newest">Newest first</option><option value="price_low">Lowest price</option><option value="price_high">Highest price</option></select><Icon n="down2" s={18} /></label>
      </div>
      {p.loading ? <div className="dk-load dk-3" role="status" aria-label="Loading">{Array.from({ length: 6 }, (_, k) => <i key={k} style={{ aspectRatio: '16/11' }} />)}</div>
        : p.count ? <div className="dk-3">{p.rows}</div>
          : <Empty title={p.search ? 'No course with that name' : none} action={p.search ? <Btn q onClick={() => p.setSearch('')}>Clear the search</Btn> : p.tab !== 'All Courses' ? <Btn onClick={() => p.setTab('All Courses')}>See all courses</Btn> : undefined}>
            {p.search ? 'Check the spelling or try a shorter word.' : p.tab === 'Wishlist' ? 'Press the heart on a course to keep it here.' : p.tab === 'Completed' ? 'A course moves here when you’ve watched all of it.' : undefined}
          </Empty>}
      {!p.loading && p.picks && <Section title="Good to start with"><div className="dk-3">{p.picks}</div></Section>}
    </Page>
  );
}

/* ---------- one course ---------- */

export interface Lecture { id: string; chapter_id: string; title: string; youtube_video_id: string; thumbnail_url?: string; duration_seconds: number | null; is_preview: boolean; position: number }
interface Chapter { id: string; title: string; subject_id: string; position: number }
const placeOf = (l: Pick<Lecture, 'youtube_video_id'>) => Number(localStorage.getItem(`yt_progress_${l.youtube_video_id}`)) || 0;
const long = (l: Pick<Lecture, 'duration_seconds'>) => (l.duration_seconds ? `${Math.max(1, Math.round(l.duration_seconds / 60))} min` : '');
const left = (l: Pick<Lecture, 'duration_seconds' | 'youtube_video_id'>) => { const at = placeOf(l); return at > 5 && l.duration_seconds && at < l.duration_seconds ? `${Math.max(1, Math.round((l.duration_seconds - at) / 60))} min left` : ''; };

/** Every chapter and lesson of the course, with what this student has finished. */
function useLessons(ids: string[]) {
  const { user } = useAuth() as any;
  return useQuery({
    queryKey: ['desk_course_lessons', ids.join(), user?.id], enabled: ids.length > 0, staleTime: 1000 * 30,
    queryFn: async () => {
      const sb = supabase as any;
      const { data: chapters } = await sb.from('course_chapters').select('id, title, subject_id, position').in('subject_id', ids).order('position');
      const all = (chapters || []) as Chapter[];
      const inside = all.map((c) => c.id);
      const [l, f, d] = await Promise.all([
        inside.length ? sb.from('course_lectures').select('*').in('chapter_id', inside).order('position') : { data: [] },
        inside.length ? sb.from('course_pdfs').select('chapter_id').in('chapter_id', inside) : { data: [] },
        user ? sb.from('course_progress').select('lecture_id').eq('user_id', user.id) : { data: [] },
      ]);
      return { chapters: all, lessons: (l.data || []) as Lecture[], files: (f.data || []) as { chapter_id: string }[], done: new Set<string>((d.data || []).map((x: any) => x.lecture_id)) };
    },
  });
}

interface CourseProps {
  id: string; title: string; img?: string | null; exam?: string | null; text?: string | null; features: string[]; subjects: { id: string; title: string }[];
  hasAccess: boolean; until?: string; length: string; type?: string; isFree: boolean; soon: boolean; opens?: string; price: string; was?: string;
  sample?: () => void; onBuy: () => void; buying: boolean; listed: boolean; listing: boolean; onList: () => void; onShare: () => void; children?: ReactNode;
}
export function CoursePage(p: CourseProps) {
  const navigate = useNavigate();
  const plus = usePlus();
  const { data } = useLessons(p.subjects.map((s) => s.id));
  const [tab, setTab] = useState<'about' | 'classes'>(p.hasAccess ? 'classes' : 'about');
  const [open, setOpen] = useState<string | null>(null);

  /* The chapters in the order of their sections, and the lessons in the order of both. */
  const chapters = useMemo(() => p.subjects.flatMap((s) => (data?.chapters || []).filter((c) => c.subject_id === s.id)), [data, p.subjects]);
  const lessons = useMemo(() => chapters.flatMap((c) => (data?.lessons || []).filter((l) => l.chapter_id === c.id)), [data, chapters]);
  const done = lessons.filter((l) => data?.done.has(l.id)).length;
  const next = lessons.find((l) => !data?.done.has(l.id)) || lessons[0];
  const share = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const go = (l: Lecture) => { const c = chapters.find((x) => x.id === l.chapter_id)!; navigate(`/courses/${p.id}/subject/${c.subject_id}/chapter/${c.id}`, { state: { lesson: l.id } }); };
  const shown = open ?? (p.hasAccess ? next?.chapter_id : null) ?? null;
  const sample = p.sample || (lessons.some((l) => l.is_preview) ? () => go(lessons.find((l) => l.is_preview)!) : undefined);

  const list = (
    <div className="dk-chs">
      {!chapters.length && <p className="dk-mut" style={{ fontSize: 17 }}>{data ? 'The lessons will be added soon.' : 'Loading the lessons.'}</p>}
      {p.subjects.map((s) => {
        const mine = chapters.filter((c) => c.subject_id === s.id);
        return mine.length > 0 && [
          p.subjects.length > 1 && <h3 key={s.id}>{s.title}</h3>,
          ...mine.map((c) => {
            const its = lessons.filter((l) => l.chapter_id === c.id);
            const files = (data?.files || []).filter((f) => f.chapter_id === c.id).length;
            const on = shown === c.id && its.length > 0;
            const note = [its.length ? plural(its.length, 'lesson') : files ? '' : 'Coming soon', files ? plural(files, 'file') : ''].filter(Boolean).join(', ');
            return (
              <div key={c.id}>
                <button type="button" className="dk-ch" aria-expanded={its.length ? on : undefined} onClick={() => (its.length ? setOpen(on ? '' : c.id) : navigate(`/courses/${p.id}/subject/${s.id}/chapter/${c.id}`))}>{c.title}<span>{note}<Icon n={its.length ? 'down2' : 'go'} s={19} /></span></button>
                {on && its.map((l, k) => {
                  const ok = data!.done.has(l.id), can = p.hasAccess || l.is_preview;
                  return <button key={l.id} type="button" className="dk-le" onClick={() => go(l)}><i className={ok ? 'd' : p.hasAccess && l.id === next?.id ? 'n' : ''}>{ok ? <Icon n="ok" s={15} w={2.6} /> : can ? k + 1 : <Icon n="lock" s={15} />}</i><b>{l.title}</b><span>{l.is_preview && !p.hasAccess ? 'Free' : left(l) || long(l)}</span></button>;
                })}
              </div>
            );
          }),
        ];
      })}
    </div>
  );
  const about = (
    <>
      {p.text && <Prose text={p.text} skip={p.title} />}
      {p.features.length > 0 && <div className="dk-in-l">{p.features.map((f, k) => <p key={k}><Icon n="ok" s={20} w={2.2} />{f}</p>)}</div>}
      <div className="dk-f3">
        {chapters.length > 0 && <p><b>{plural(chapters.length, 'chapter')}</b>{chapters.slice(0, 2).map((c) => c.title.trim()).join(', ')}{chapters.length > 2 && ' and more'}</p>}
        <p><b>English</b>{p.type === 'Live' ? 'Live lessons' : 'Recorded, watch at any time'}</p>
        <p><b>{p.length}</b>{p.hasAccess ? 'Access to every lesson' : 'From the day you start'}</p>
      </div>
    </>
  );
  const tabs = <Seg<'about' | 'classes'> label="Show" items={p.hasAccess ? [{ id: 'classes' as const, label: 'All classes' }, { id: 'about' as const, label: 'About this course' }] : [{ id: 'about' as const, label: 'About this course' }, { id: 'classes' as const, label: 'All classes' }]} value={tab} onPick={setTab} />;
  const sub = p.exam ? `${p.exam} video course` : 'Video course';

  return (
    <Page>
      <Back to="/courses">Courses</Back>
      <div className="dk-cb">
        {p.hasAccess ? (
          <div><div className="dk-h1" style={{ marginBottom: 0 }}><div><h1>{p.title}</h1><p>{sub}</p></div></div>{tabs}{tab === 'classes' ? list : about}</div>
        ) : (
          <div>
            {sample
              ? <button type="button" onClick={sample} aria-label="Watch the free lesson" style={{ display: 'block', width: '100%' }}><Pic src={p.img} name={p.title} className="dk-vd"><i><svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.500z" fill="currentColor" /></svg></i><em>Free lesson</em></Pic></button>
              : <Pic src={p.img} name={p.title} className="dk-vd" />}
            {tabs}{tab === 'classes' ? list : about}
          </div>
        )}
        {p.hasAccess ? (
          <div className="dk-by">
            <Pic src={p.img} name={p.title} className="dk-vd" />
            {lessons.length > 0 && <><div className="dk-prg"><b>{done} of {plural(lessons.length, 'lesson')}</b><span className="dk-mut">{share}%</span></div><Meter v={share} n={56} w="100%" h={14} label={`${share}% done`} /><Btn lg onClick={() => go(next!)}>{done === lessons.length ? 'Watch again' : done || left(next!) ? `Continue lesson ${lessons.indexOf(next!) + 1}` : 'Start the first lesson'}</Btn></>}
            {p.until && <div className="dk-kv"><span>Access until</span><strong>{p.until}</strong></div>}
            <div className="dk-kv"><span>Language</span><strong>English</strong></div>
            <div className="dk-kv"><span>Practice for this course</span><Lk onClick={() => navigate('/practice')}>Open</Lk></div>
            <div className="dk-kv"><span>Know someone who needs it?</span><Lk onClick={p.onShare}>Copy the link</Lk></div>
          </div>
        ) : (
          <div className="dk-by">
            <h1>{p.title}</h1><p className="dk-mut">{sub}</p>
            {p.soon ? (
              <>
                <div className="dk-pr is-l">{p.opens ? `Opens ${p.opens}` : 'Coming soon'}</div>
                <Btn lg busy={p.listing} disabled={p.listed} onClick={p.onList}>{p.listed ? 'You’re on the list' : 'Tell me when it opens'}</Btn>
                <p className="dk-c">{p.listed ? 'We’ll write to you when it opens.' : `It will cost ${p.price}. You pay nothing now.`}</p>
              </>
            ) : (
              <>
                <div className="dk-pr">{p.isFree ? 'Free' : p.price}{!p.isFree && p.was && <s>{p.was}</s>}</div>
                <Btn lg busy={p.buying} onClick={p.onBuy}>{p.isFree ? 'Start the course' : 'Get the course'}</Btn>
                {sample && <Btn lg q onClick={sample}>Watch the free lesson</Btn>}
                {!p.isFree && <p className="dk-c">Paid once. Nothing renews.</p>}
              </>
            )}
            {plus && !p.isFree && <div className="dk-gp"><b>Or get everything for {plus.price}</b><p>All courses{plus.books ? ', the books' : ''}, the mock tests and unlimited practice for a year.</p><Lk onClick={plus.open}>Compare plans</Lk></div>}
          </div>
        )}
      </div>
      {p.children}
    </Page>
  );
}
/** The free lesson, over the page. */
export const SampleVideo = ({ title, videoId, src, onClose }: { title: string; videoId?: string; src: string; onClose: () => void }) => (
  <Modal open onClose={onClose} title={title} w={980} className="dk-play">
    <div style={{ borderRadius: 18, overflow: 'hidden', background: '#000', aspectRatio: '16/9' }}>
      {videoId ? <SecureYouTubePlayer videoId={videoId} title={title} /> : <video src={src} controls autoPlay style={{ width: '100%', height: '100%' }} />}
    </div>
  </Modal>
);

/* ---------- section and chapter ---------- */

interface ChaptersProps { title: string; course: string; courseId: string; loading: boolean; chapters: { id: string; title: string; _lectureCount?: number; _pdfCount?: number }[]; onOpen: (c: any) => void }
export const Chapters = (p: ChaptersProps) => p.loading ? <Loading /> : (
  <Page>
    <Back to={`/courses/${p.courseId}`}>{p.course || 'Course'}</Back>
    <H1 sub={p.chapters.length ? plural(p.chapters.length, 'chapter') : undefined}>{p.title}</H1>
    {p.chapters.length ? (
      <div className="dk-lg dk-chl">{p.chapters.map((c, k) => (
        <div key={c.id}><b className="dk-lg-n">{k + 1}</b><p><b>{c.title}</b>{[c._lectureCount ? plural(c._lectureCount, 'lesson') : '', c._pdfCount ? plural(c._pdfCount, 'file') : ''].filter(Boolean).join(', ') || 'Coming soon'}</p><Btn sm q onClick={() => p.onOpen(c)}>Open</Btn></div>
      ))}</div>
    ) : <Empty title="No chapters yet">They’ll appear here when they’re ready.</Empty>}
  </Page>
);

interface Note { id: string; title: string; pdf_url: string; is_preview: boolean }
interface LessonsProps {
  title: string; subject: string; courseId: string; tab: 'lectures' | 'pdfs'; setTab: (t: 'lectures' | 'pdfs') => void; hasAccess: boolean;
  lessons: Lecture[]; done: Set<string>; onPlay: (l: any) => void; notes: Note[]; playing: Lecture | null; onClose: () => void; onDone: (l: any) => void;
}
const NoteRow = ({ n, can }: { n: Note; can: boolean }) => (
  <div className="dk-row"><Icon n={can ? 'file' : 'lock'} s={24} /><span className="dk-row-t"><b>{n.title}</b><small>{can ? n.is_preview ? 'PDF, free' : 'PDF' : 'Comes with the course'}</small></span>
    {can && <><a className="dk-lk" href={n.pdf_url} target="_blank" rel="noopener noreferrer">Read</a><a className="dk-ib" href={n.pdf_url} download title="Download" aria-label={`Download ${n.title}`}><Icon n="down" /></a></>}
  </div>
);
export function Lessons(p: LessonsProps) {
  const navigate = useNavigate();
  const can = (l: Lecture) => p.hasAccess || l.is_preview;
  const now = p.lessons.find((l) => can(l) && !p.done.has(l.id));
  const free = p.lessons.find((l) => l.is_preview);
  return (
    <Page>
      <Back to={`/courses/${p.courseId}`}>Back to the course</Back>
      <H1 sub={p.subject} right={now && p.hasAccess ? <Btn onClick={() => p.onPlay(now)}>{p.done.size || left(now) ? 'Continue' : 'Start'} lesson {p.lessons.indexOf(now) + 1}</Btn> : !p.hasAccess ? <Btn onClick={() => navigate(`/courses/${p.courseId}`)}>Get the course</Btn> : undefined}>{p.title}</H1>
      <div style={{ marginBottom: 18 }}><Seg label="Show" items={[{ id: 'lectures', label: `Lessons ${p.lessons.length || ''}` }, { id: 'pdfs', label: `Notes ${p.notes.length || ''}` }]} value={p.tab} onPick={p.setTab} /></div>
      {p.tab === 'lectures' ? p.lessons.length ? (
        <div className="dk-lg">{p.lessons.map((l, k) => {
          const ok = p.done.has(l.id), at = placeOf(l), part = !ok && can(l) && l.duration_seconds && at > 5 ? Math.min(99, Math.round((at / l.duration_seconds) * 100)) : 0;
          return (
            <div key={l.id} className={l.id === now?.id ? 'is-now' : undefined}>
              <b className="dk-lg-n">{k + 1}</b><p><b>{l.title}</b>{[(!ok && left(l)) || long(l), !p.hasAccess && l.is_preview && 'free'].filter(Boolean).join(', ')}</p>
              {ok ? <span className="dk-ok"><Icon n="ok" s={19} w={2.3} />Done</span> : part ? <Meter v={part} n={30} w={130} label={`${part}% watched`} /> : null}
              {can(l) ? <Btn sm q={l.id !== now?.id} onClick={() => p.onPlay(l)}>{ok ? 'Watch again' : 'Watch'}</Btn> : <Btn sm q onClick={() => navigate(`/courses/${p.courseId}`)}><Icon n="lock" s={16} />Get the course</Btn>}
            </div>
          );
        })}</div>
      ) : <Empty title="No lessons yet">They’ll appear here when they’re ready.</Empty>
        : p.notes.length ? <div>{p.notes.map((n) => <NoteRow key={n.id} n={n} can={p.hasAccess || n.is_preview} />)}</div> : <Empty title="No notes yet">They’ll appear here when they’re ready.</Empty>}
      {!p.hasAccess && free && p.tab === 'lectures' && p.lessons.length > 1 && <p className="dk-mut" style={{ marginTop: 24 }}>“{free.title}” is free. The others come with the course.</p>}
      {p.playing && <Player {...p} lesson={p.playing} />}
    </Page>
  );
}

/** One lesson, with the chapter beside it. */
function Player({ lesson, lessons, notes, done, hasAccess, onPlay, onClose, onDone, title, subject }: LessonsProps & { lesson: Lecture }) {
  const [side, setSide] = useState<'lessons' | 'notes'>('lessons');
  const k = lessons.findIndex((l) => l.id === lesson.id);
  const next = lessons.slice(k + 1).find((l) => hasAccess || l.is_preview);
  const key = `yt_progress_${lesson.youtube_video_id}`;
  useEffect(() => { document.querySelector<HTMLElement>('.dk-pl header button')?.focus(); }, []);
  return createPortal(
    <div className="dk dk-pl" role="dialog" aria-modal="true" aria-label={lesson.title}>
      <header><IconBtn n="back" label="Close the lesson" onClick={onClose} s={24} /><div><b>{lesson.title}</b><span>{title}</span></div></header>
      <div className="dk-pl-b">
        <div>
          <div className="dk-pl-v">
            <SecureYouTubePlayer key={lesson.id} videoId={lesson.youtube_video_id} title={lesson.title} thumbnail={lesson.thumbnail_url} startSeconds={Number(localStorage.getItem(key)) || 0}
              onProgress={(sec) => { if (sec > 5) localStorage.setItem(key, sec.toString()); }} onEnded={() => { onDone(lesson); localStorage.removeItem(key); }} />
          </div>
          <div className="dk-pl-t">
            <div><h1>{lesson.title}</h1><p>Lesson {k + 1} of {lessons.length} in {title}{subject && `, ${subject}`}</p></div>
            <div style={{ display: 'flex', gap: 10 }}>
              {hasAccess && (done.has(lesson.id) ? <span className="dk-ok" style={{ color: '#4cc795' }}><Icon n="ok" s={19} w={2.3} />Done</span> : <Btn white onClick={() => onDone(lesson)}><Icon n="ok" s={19} w={2.2} />Mark as done</Btn>)}
              {next && <Btn q onClick={() => onPlay(next)}>Next lesson</Btn>}
            </div>
          </div>
        </div>
        <div>
          <div className="tb"><button type="button" className={side === 'lessons' ? 'on' : ''} onClick={() => setSide('lessons')}>Lessons</button>{notes.length > 0 && <button type="button" className={side === 'notes' ? 'on' : ''} onClick={() => setSide('notes')}>Notes</button>}</div>
          {side === 'lessons' ? lessons.map((l, i) => {
            const can = hasAccess || l.is_preview;
            return <button key={l.id} type="button" className={cx('l', l.id === lesson.id && 'on')} disabled={!can} aria-current={l.id === lesson.id || undefined} onClick={() => onPlay(l)}><i>{done.has(l.id) ? <Icon n="ok" s={17} w={2.4} /> : can ? i + 1 : <Icon n="lock" s={16} />}</i><span><b>{l.title}</b>{can ? long(l) : 'Comes with the course'}</span></button>;
          }) : notes.map((n) => <NoteRow key={n.id} n={n} can={hasAccess || n.is_preview} />)}
        </div>
      </div>
    </div>, document.body);
}
export const untilDay = (d?: string | null) => (d && !Number.isNaN(Date.parse(d)) ? day(d, { day: 'numeric', month: 'long', year: 'numeric' }) : undefined);
