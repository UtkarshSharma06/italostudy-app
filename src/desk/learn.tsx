import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
import { Back, Btn, cx, Empty, H1, Icon, IconBtn, Lk, Loading, Meter, Page, Pills, plural, Row, Search, subjectArt } from './kit';
import { noteLink } from '@/lib/noteFile';
import { examShort } from './shop';
import './learn.css';

/* ---------- subjects ---------- */

const HOW: [RegExp, string][] = [
  [/math/i, 'Learn where each formula comes from, then do past problems with a timer. Speed comes from repetition.'],
  [/reason/i, 'Read the question before the text. Write down what is given and what is asked, and only then look at the options.'],
  [/bio/i, 'Test yourself instead of reading again. If you can draw a process and label it from memory, you know it.'],
  [/chem/i, 'Start with the periodic table and its trends. After that, practise mole and concentration problems until the steps feel automatic.'],
  [/phys/i, 'Check the units first. Most problems come down to finding which law of conservation applies.'],
  [/read|compreh|general/i, 'Answer from the text only, even when you know more about the topic. Look for the exact line that proves the answer.'],
];
interface Stat { subject: string; solved_count: number; total_questions: number; accuracy: number }
export function Subjects({ stats, onPractise }: { stats: Stat[]; onPractise: (subject: string) => void }) {
  const navigate = useNavigate();
  const { user } = useAuth() as any;
  const { activeExam } = useExam() as any;
  const [picked, setPicked] = useState<string | null>(null);
  const now = stats.find((s) => s.subject === picked) || stats[0];
  const topics: { id: string; name: string; subtopics: string[] }[] = (now && activeExam?.syllabus?.[now.subject]) || [];
  const { data } = useQuery({
    queryKey: ['desk_topics', activeExam?.id, now?.subject, user?.id], enabled: Boolean(now && topics.length), staleTime: 1000 * 60 * 5,
    queryFn: async () => {
      const sb = supabase as any;
      const [bank, mine] = await Promise.all([
        (async () => { const all: any[] = []; for (let k = 0; ; k += 1000) { const { data } = await sb.from('practice_questions').select('id, topic').eq('subject', now!.subject).eq('exam_type', activeExam.id).range(k, k + 999); all.push(...(data || [])); if (!data || data.length < 1000) return all; } })(),
        sb.from('user_practice_responses').select('question_id').eq('user_id', user.id).eq('exam_type', activeExam.id).eq('subject', now!.subject),
      ]);
      const seen = new Set((mine.data || []).map((x: any) => x.question_id));
      const by: Record<string, { all: number; done: number }> = {};
      bank.forEach((q: any) => { const t = (by[(q.topic || '').toLowerCase()] ||= { all: 0, done: 0 }); t.all++; if (seen.has(q.id)) t.done++; });
      return by;
    },
  });
  if (!now) return <Page><H1>Subjects</H1><Empty title="No subjects yet">Choose an exam at the top of the menu to see its syllabus.</Empty></Page>;
  const share = (s: Stat) => (s.total_questions ? Math.min(100, Math.round((s.solved_count / s.total_questions) * 100)) : 0);
  const how = HOW.find(([re]) => re.test(now.subject))?.[1];
  return (
    <Page>
      <H1 sub={[`${examShort(activeExam?.name)} syllabus`, topics.length ? plural(topics.length, 'topic') : '', now.solved_count ? `${now.solved_count} of ${now.total_questions.toLocaleString('en')} questions done, ${now.accuracy}% right` : plural(now.total_questions, 'question')].filter(Boolean).join('. ')}
        right={<Btn onClick={() => onPractise(now.subject)}>Practise {now.subject.length < 14 ? now.subject.toLowerCase() : 'this subject'}</Btn>}>{now.subject}</H1>
      <div className="dk-sj">
        <nav className="dk-sn" aria-label="Subjects">{stats.map((s) => <button key={s.subject} type="button" className={s === now ? 'on' : ''} aria-current={s === now || undefined} onClick={() => setPicked(s.subject)}><b>{s.subject}</b><Meter v={share(s)} n={34} w={200} h={10} label={`${share(s)}% of the questions done`} /></button>)}</nav>
        <div>
          {topics.map((t) => {
            const q = data?.[t.name.toLowerCase()], v = q?.all ? Math.round((q.done / q.all) * 100) : 0;
            return <Row key={t.id} tall title={t.name} sub={t.subtopics.slice(0, 4).join(', ')} onClick={() => navigate(`/start-test?${new URLSearchParams({ subject: now.subject, count: '10', mode: 'practice', ...(q?.all ? { topic: t.name } : {}) })}`)}
              right={<>{v >= 100 ? <span className="dk-ok"><Icon n="ok" s={19} w={2.2} />Done</span> : v ? <><Meter v={v} n={34} w={150} h={12} /><strong>{v}%</strong></> : <span className="dk-mut">{q?.all ? plural(q.all, 'question') : 'Not started'}</span>}<Icon n="go" s={18} w={2} /></>} />;
          })}
          {!topics.length && <p className="dk-mut" style={{ fontSize: 17 }}>There’s no topic list for this section yet. You can practise it as a whole.</p>}
          {how && <div className="dk-tip"><img src={subjectArt(now.subject)} alt="" /><p><b>How to study it</b>{how}</p></div>}
        </div>
      </div>
    </Page>
  );
}

/* ---------- notes ---------- */

export interface Material { id: string; chapter_id: string; title: string; pdf_url: string; is_free: boolean; position: number }
interface NotesProps { loading: boolean; subjects: { id: string; title: string }[]; chapters: { id: string; subject_id: string; title: string }[]; materials: Material[]; hasPlan: boolean; onDownload: (m: any) => void; only?: boolean }
const driveId = (url: string) => url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/)?.[1];
/** "Cell Biology Short Revision notes " is "Cell Biology" on the page, with "Short notes" under it. */
const noteName = (t: string) => { const name = t.trim().replace(/[\s,-]*(short\s+)?(revis\w*\s+)?(short\s+)?notes\s*$/i, '').replace(/\s*-\s*(\d+)$/, ' $1').trim(); return name.length > 2 ? name : t.trim(); };
const isSheet = (t: string) => /sheet/i.test(t);

const Sheet = ({ m, subject }: { m: Material; subject: string }) => {
  const [bad, setBad] = useState(false);
  const id = driveId(m.pdf_url);
  useEffect(() => setBad(false), [m.id]);
  if (id && !bad) return <img src={`https://drive.google.com/thumbnail?id=${id}&sz=w700`} alt="" onError={() => setBad(true)} />;
  return <div className="dk-sheet"><h3>{noteName(m.title)}</h3>{[100, 92, 97, 60].map((w) => <i key={w} style={{ width: `${w}%` }} />)}<img src={subjectArt(subject)} alt="" />{[98, 90, 95, 40].map((w) => <i key={w} style={{ width: `${w}%` }} />)}</div>;
};
export function Notes(p: NotesProps) {
  const { openPricingModal } = usePricing();
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  const [reading, setReading] = useState<Material | null>(null);
  if (p.loading) return <Loading />;
  const chapter = (m: Material) => p.chapters.find((c) => c.id === m.chapter_id);
  // Subjects and chapters arrive in the order set in the admin panel. Files of one chapter keep their own order.
  const place = (m: Material) => { const c = p.chapters.findIndex((x) => x.id === m.chapter_id); return p.subjects.findIndex((s) => s.id === p.chapters[c]?.subject_id) * 1e4 + c; };
  const files = p.materials.map((m) => ({ m, at: place(m) })).sort((x, y) => x.at - y.at).map((x) => x.m);
  const of = (id: string) => files.filter((m) => chapter(m)?.subject_id === id);
  const now = p.subjects.find((s) => s.id === picked) || p.subjects.find((s) => of(s.id).length) || p.subjects[0];
  const want = search.trim().toLowerCase();
  const rows = want ? files.filter((m) => { const c = chapter(m), s = p.subjects.find((x) => x.id === c?.subject_id); return s && [m.title, c?.title, s.title].some((t) => t?.toLowerCase().includes(want)); }) : now ? of(now.id) : [];
  const open = (m: Material) => m.is_free || p.hasPlan;
  const show = rows.find((m) => m.id === seen) || rows.find(open) || rows[0];
  const locked = p.materials.filter((m) => !open(m)).length;
  const subjectOf = (m: Material) => p.subjects.find((s) => s.id === chapter(m)?.subject_id)?.title || '';
  return (
    <Page>
      {p.only && <Back to="/notes">Notes and PDFs</Back>}
      <H1 sub={p.only ? plural(rows.length, 'file') : 'Read here or download.'} right={!p.only && <Search value={search} onChange={setSearch} placeholder="Search notes" w={300} />}>{p.only ? now?.title.trim() : 'Notes and PDFs'}</H1>
      {!p.subjects.length ? <Empty title="No notes for this exam yet">They’ll appear here as soon as they’re ready.</Empty> : (
        <div className="dk-two">
          <div>
            {!p.only && !want && <div style={{ marginBottom: 20 }}><Pills label="Subject" items={p.subjects.map((s) => ({ id: s.id, label: s.title.trim() }))} value={now!.id} onPick={(id) => setPicked(String(id))} /></div>}
            {rows.map((m) => {
              const c = chapter(m)?.title.trim(), sub = want ? subjectOf(m) : isSheet(m.title) ? `Questions on ${c?.toLowerCase()}` : 'Short notes, PDF';
              return (
                <div key={m.id} className="dk-row" onMouseEnter={() => setSeen(m.id)} onFocus={() => setSeen(m.id)}>
                  <Icon n="file" s={24} /><span className="dk-row-t"><b>{noteName(m.title)}</b><small>{sub}{m.is_free && !p.hasPlan && ', free'}</small></span>
                  {open(m) ? <><Lk onClick={() => setReading(m)}>Read</Lk><IconBtn n="dl" label={`Download ${noteName(m.title)}`} onClick={() => p.onDownload(m)} /></> : <button type="button" className="dk-lockt" onClick={() => p.onDownload(m)}><Icon n="lock" s={18} />With Global</button>}
                </div>
              );
            })}
            {!rows.length && <Empty title={want ? 'No notes with that name' : 'Not here yet'}>{want ? 'Check the spelling or try a shorter word.' : `The ${now?.title.trim().toLowerCase()} notes will appear here when they’re ready.`}</Empty>}
          </div>
          {show && (
            <aside className="dk-pv">
              {open(show) ? <><button type="button" onClick={() => setReading(show)} aria-label={`Read ${noteName(show.title)}`}><Sheet m={show} subject={subjectOf(show)} /></button><b>{noteName(show.title)}</b><span className="dk-mut">{chapter(show)?.title}</span></>
                : <div style={{ height: 'auto', boxShadow: 'none', background: 'var(--tint)', color: 'var(--ink)', borderRadius: 20, padding: '22px 24px' }}><b style={{ fontSize: 18, display: 'block' }}>{locked === 1 ? 'This file comes with Global' : `All ${locked} files come with Global`}</b><p style={{ margin: '4px 0 14px' }}>You also get every explanation and practice without a daily limit.</p><Btn sm onClick={() => openPricingModal()}>See plans</Btn></div>}
            </aside>
          )}
        </div>
      )}
      {reading && <PdfPage title={noteName(reading.title)} url={reading.pdf_url} onDownload={() => p.onDownload(reading)} onClose={() => setReading(null)} />}
    </Page>
  );
}

/** A PDF over the whole window. Files on Google Drive use its own viewer. */
export function PdfPage({ title, url, onDownload, onClose }: { title: string; url: string; onDownload?: () => void; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [onClose]);
  const id = driveId(url);
  const [src, setSrc] = useState<string | null | undefined>(id ? `https://drive.google.com/file/d/${id}/preview` : undefined);
  useEffect(() => {
    if (id) return;
    let on = true;
    noteLink(url).catch(() => null).then((link) => on && setSrc(link));
    return () => { on = false; };
  }, [url, id]);
  return createPortal(
    <div className="dk dk-pdf" role="dialog" aria-modal="true" aria-label={title}>
      <header><div><IconBtn n="back" label="Close" onClick={onClose} s={24} autoFocus /><b>{title}</b></div>{onDownload && <Btn sm onClick={onDownload}><Icon n="dl" s={18} />Download</Btn>}</header>
      {src ? <iframe src={src} title={title} allow="fullscreen" /> : src === undefined ? <Loading /> : <Empty title="The file didn’t open">Check your connection, close this page and try again.</Empty>}
    </div>, document.body);
}

/* ---------- labs ---------- */

interface LabsProps { subjects: { id: string; name: string }[]; subject: string; onSubject: (id: any) => void; topics: Record<string, { id: string; model_title: string }[]>; model?: { id: string; model_title: string; description?: string; concepts?: string[]; embed_code?: string }; onModel: (id: string) => void; loading: boolean; stage: ReactNode }
export const Labs = (p: LabsProps) => (
  <Page>
    <H1 sub="3D models you can turn, zoom and take apart." right={<Pills label="Subject" items={p.subjects.map((s) => ({ id: s.id, label: s.name }))} value={p.subject} onPick={p.onSubject} />}>Labs</H1>
    {p.loading ? <Loading rows={3} /> : !p.model ? <Empty title="No models here yet">Try another subject. New ones are added from time to time.</Empty> : (
      <div className="dk-lb">
        <div>
          <div className="dk-lb-s">{p.stage}{!p.model.embed_code && <div className="cap"><b>{p.model.model_title}</b><span>Drag to turn, scroll to zoom</span></div>}</div>
          {p.model.embed_code && <p style={{ marginTop: 16, fontSize: 16 }}><b>{p.model.model_title}</b><span className="dk-mut"> Drag to turn, scroll to zoom.</span></p>}
          {p.model.description && <p style={{ marginTop: 10, fontSize: 17, lineHeight: '26px', maxWidth: 640 }}>{p.model.description}</p>}
          {!!p.model.concepts?.length && <p className="dk-mut" style={{ marginTop: 8, fontSize: 16 }}>In this model: {p.model.concepts.join(', ')}</p>}
        </div>
        <div>{Object.entries(p.topics).map(([t, models]) => <div key={t}><h3>{t}</h3>{models.map((m) => <Row key={m.id} title={m.model_title} className={cx(m.id === p.model!.id && 'is-on')} onClick={() => p.onModel(m.id)} />)}</div>)}</div>
      </div>
    )}
  </Page>
);
