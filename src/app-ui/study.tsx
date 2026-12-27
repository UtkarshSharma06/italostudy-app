import { MathText } from '@/components/MathText';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Btn, Chips, Empty, Icon, IconBtn, KV, Meter, Note, Page, PageBar, Row, Search, Section, Seg, Sheet, Spin, Title } from './kit';
import { Checked, letter, Media, Passage } from './question';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/* ---- notes and PDFs ---- */
export const Notes = (p: { search: string; setSearch: (s: string) => void; loading: boolean; subjects: { id: string; title: string; files: number; chapters: number }[]; onOpen: (id: string) => void }) => (
  <Page>
    <Search value={p.search} onChange={p.setSearch} placeholder="Search notes" />
    {p.loading ? <div className="au-load"><Spin /></div> : p.subjects.length ? (
      <div className="au-list is-tall au-below">{p.subjects.map((s) => <Row key={s.id} icon="file" title={s.title} sub={`${count(s.chapters, 'chapter')}, ${count(s.files, 'file')}`} onClick={() => p.onOpen(s.id)} />)}</div>
    ) : <Empty icon="file" title={p.search ? 'No notes with that name' : 'No notes yet'}>{p.search ? 'Check the spelling or try a shorter word.' : 'They’ll appear here when they’re ready for your exam.'}</Empty>}
  </Page>
);
interface File { id: string; title: string; is_free: boolean; chapter_id: string }
export const SubjectNotes = (p: { title?: string; chapters: { id: string; title: string }[]; files: File[]; all: boolean; busy: string | null; onFile: (f: any) => void; onBack: () => void }) => (
  <>
    <PageBar title={p.title} onBack={p.onBack} asks />
    <Page>
      {!p.title ? <Empty icon="file" title="We couldn’t find these notes" action={<Btn onClick={p.onBack}>All notes</Btn>} /> : !p.chapters.length ? <Empty icon="file" title="No notes yet">They’ll appear here when they’re ready.</Empty> : p.chapters.map((c) => {
        const files = p.files.filter((f) => f.chapter_id === c.id);
        return (
          <Section key={c.id} title={c.title}>
            {files.length ? <div className="au-lines">{files.map((f) => {
              const locked = !f.is_free && !p.all;
              return <Row key={f.id} icon={locked ? 'lock' : 'file'} title={f.title} sub={locked ? (PURCHASES_ENABLED ? 'With a paid plan' : 'Not in your plan') : f.is_free && !p.all ? 'PDF, free' : 'PDF'} onClick={() => p.onFile(f)} right={p.busy === f.id ? <Spin /> : locked ? undefined : <Icon n="down" s={20} />} />;
            })}</div> : <p className="au-mut">No files in this chapter yet.</p>}
          </Section>
        );
      })}
    </Page>
  </>
);

/* ---- subjects ---- */
interface SubjectStat { subject: string; solved: number; total: number; accuracy: number }
interface SubjectsProps { exam: string; stats: SubjectStat[]; open: SubjectStat | null; setOpen: (s: SubjectStat | null) => void; about: (s: string) => string; advice: (s: string) => string; topics: (s: string) => { name: string; subtopics: string[] }[] | undefined; onPractise: (s: string) => void }
export const Subjects = (p: SubjectsProps) => (
  <Page>
    <Title>{p.exam} syllabus</Title>
    <div className="au-lines">
      {p.stats.map((s) => <Row key={s.subject} title={s.subject} sub={`${s.solved.toLocaleString('en')} of ${s.total.toLocaleString('en')} solved`} right={<><Meter v={s.accuracy} w={84} /><strong className="au-pc">{s.solved ? `${s.accuracy}%` : '–'}</strong></>} plain onClick={() => p.setOpen(s)} />)}
    </div>
    <p className="au-mut au-under">The percentage is how often you answer right.</p>
    <Sheet open={!!p.open} onClose={() => p.setOpen(null)} title={p.open?.subject} full>
      {p.open && (
        <>
          <p className="au-mut">{p.about(p.open.subject)}</p>
          <div className="au-gap-s"><KV k="Accuracy" v={p.open.solved ? `${p.open.accuracy}%` : 'Not started'} /><KV k="Solved" v={`${p.open.solved.toLocaleString('en')} of ${p.open.total.toLocaleString('en')}`} /></div>
          <Section title="How to study it"><p className="au-body">{p.advice(p.open.subject)}</p></Section>
          {!!p.topics(p.open.subject)?.length && <Section title="What to know">{p.topics(p.open.subject)!.map((t, k) => <div className="au-topic" key={k}><b>{t.name}</b><p>{t.subtopics.join(', ')}</p></div>)}</Section>}
          <div className="au-sheet-foot"><Btn onClick={() => p.onPractise(p.open!.subject)}>Practise {p.open.subject}</Btn></div>
        </>
      )}
    </Sheet>
  </Page>
);

/* ---- saved questions ---- */
interface Saved { id: string; created_at: string; display: any; is_reported_by_user?: boolean; admin_message?: string | null }
interface SavedProps {
  list: Saved[]; total: number; reported: number; tab: 'all' | 'reported'; setTab: (t: 'all' | 'reported') => void;
  search: string; setSearch: (s: string) => void; subjects: string[]; subject: string; setSubject: (s: string) => void;
  status: string; setStatus: (s: string) => void; sort: string; setSort: (s: string) => void;
  open: Saved | null; setOpen: (b: any) => void; onRemove: (b: any) => void; onStart: () => void;
}
const day = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const plainText = (s: string) => (s.length > 150 ? `${s.substring(0, 150)}…` : s);
export function SavedQuestions(p: SavedProps) {
  const kept = (b: Saved) => !!b.is_reported_by_user && !b.display.is_corrected;
  const state = (b: Saved) => (b.display.is_corrected ? 'Fixed' : b.is_reported_by_user ? 'We’re checking it' : '');
  if (!p.total) {
    return <><PageBar title="Saved questions" onBack={() => history.back()} /><Page><Empty icon="mark" title="No saved questions yet" action={<Btn onClick={p.onStart}>Start practising</Btn>}>Tap the bookmark on any question to keep it here.</Empty></Page></>;
  }
  const q = p.open?.display;
  return (
    <>
      <PageBar title="Saved questions" onBack={() => history.back()} />
      <Page>
        <div className="au-gap-s"><Search value={p.search} onChange={p.setSearch} placeholder="Search saved questions" /></div>
        {p.reported > 0 && <Seg small label="Show" items={[{ id: 'all', label: `All ${p.total}` }, { id: 'reported', label: `Reported ${p.reported}` }]} value={p.tab} onPick={p.setTab} />}
        {p.subjects.length > 1 && <div className="au-gap-s"><Chips scroll label="Subject" items={['All Subjects', ...p.subjects].map((s) => ({ id: s, label: s === 'All Subjects' ? `All ${p.total}` : s }))} value={p.subject} onPick={p.setSubject} /></div>}
        <div className="au-two">
          <label className="au-select is-quiet"><select aria-label="Sort by" value={p.sort} onChange={(e) => p.setSort(e.target.value)}><option value="Newest First">Newest first</option><option value="Oldest First">Oldest first</option></select><Icon n="go" s={16} /></label>
          {p.reported > 0 && <label className="au-select is-quiet"><select aria-label="Status" value={p.status} onChange={(e) => p.setStatus(e.target.value)}><option value="All Status">Every status</option><option value="Standard">Not reported</option><option value="Under Review">Being checked</option><option value="Fixed">Fixed</option></select><Icon n="go" s={16} /></label>}
        </div>
        {p.list.length ? (
          <div className="au-saved">
            {p.list.map((b) => (
              <div key={b.id}>
                <button type="button" onClick={() => p.setOpen(b)}><MathText content={plainText(b.display.text)} /><small>{[b.display.subject, `saved ${day(b.created_at)}`, state(b)].filter(Boolean).join(', ')}</small></button>
                <IconBtn n="mark" on label={kept(b) ? 'Kept until your report is checked' : 'Remove from saved'} disabled={kept(b)} onClick={() => p.onRemove(b)} />
              </div>
            ))}
          </div>
        ) : <Empty icon="search" title="Nothing matches">Try another word or subject.</Empty>}
      </Page>
      <Sheet open={!!p.open} onClose={() => p.setOpen(null)} title={q?.subject || 'Question'} full>
        {q && p.open && (
          <div className="au-q">
            {p.open.admin_message && <Note>Our answer to your report: {p.open.admin_message}</Note>}
            {q.passage && <Passage text={q.passage} />}
            <MathText className="au-qt" content={q.text || ''} />
            <Media q={q} />
            {q.options && <Checked options={q.options} correct={q.correct_index} />}
            {q.explanation && <Section title={q.correct_index != null ? `Why it’s ${letter(q.correct_index)}` : 'Explanation'}><MathText className="au-body" content={q.explanation} /></Section>}
            <div className="au-sheet-foot"><Btn soft disabled={kept(p.open)} onClick={() => { p.onRemove(p.open); p.setOpen(null); }}>{kept(p.open) ? 'Kept until your report is checked' : 'Remove from saved'}</Btn></div>
          </div>
        )}
      </Sheet>
    </>
  );
}
