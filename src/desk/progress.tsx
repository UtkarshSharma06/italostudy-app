import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MathText } from '@/components/MathText';
import { cx, day, Empty, H1, H2, Icon, IconBtn, Btn, Lk, Loading, Meter, mins, Modal, Nums, Page, Pills, plural, Row, Search, Section, Seg, Spin } from './kit';
import { Checked, letter, Media } from './test';
import './courses.css';
import './mocks.css';
import './practice.css';
import './progress.css';

const mark = (n: number) => (Math.round(n * 100) / 100).toLocaleString('en', { maximumFractionDigits: 2 }).replace('-', '−');

/* ---------- analytics report ---------- */

interface ReportProps { open: boolean; onClose: () => void; subjects: string[]; picked: string[]; toggle: (s: string) => void; mocks: boolean; setMocks: (v: boolean) => void; busy: boolean; make: () => void }
export const ReportPick = (p: ReportProps) => (
  <Modal open={p.open} onClose={p.onClose} title="Download a report" foot={<><Btn busy={p.busy} disabled={!p.picked.length && !p.mocks} onClick={p.make}>{p.busy ? <><Spin s={18} />Making the PDF</> : 'Download PDF'}</Btn><Btn q onClick={p.onClose}>Close</Btn></>}>
    <p>Choose what goes in it.</p>
    <div style={{ marginTop: 14 }}>
      {p.subjects.map((s) => <label key={s} className="dk-ck"><input type="checkbox" checked={p.picked.includes(s)} onChange={() => p.toggle(s)} /><i><Icon n="ok" s={16} w={2.8} /></i>{s}</label>)}
      <label className="dk-ck"><input type="checkbox" checked={p.mocks} onChange={(e) => p.setMocks(e.target.checked)} /><i><Icon n="ok" s={16} w={2.8} /></i>Mock tests</label>
    </div>
  </Modal>
);

/* ---------- history ---------- */

interface Test { id: string; subject: string; topic?: string | null; difficulty?: string | null; total_questions?: number; correct_answers?: number | null; wrong_answers?: number | null; skipped_answers?: number | null; time_taken_seconds?: number | null; date: string; type?: string; status: string; score?: number | null; raw_score?: number; max_score?: number }
interface HistoryProps { loading: boolean; ielts: boolean; tab: string; setTab: (t: string) => void; practice: Test[]; mocks: Test[]; other: Test[]; open: (t: any) => void; limited: boolean; upgrade: () => void }
const when = (d: string) => { const a = new Date(d), n = new Date(); n.setHours(0, 0, 0, 0); const ago = Math.ceil((n.getTime() - a.getTime()) / 86400000); return ago <= 0 ? 'Today' : ago === 1 ? 'Yesterday' : day(d, { weekday: 'long', day: 'numeric', month: 'long', ...(a.getFullYear() !== n.getFullYear() && { year: 'numeric' }) }); };
const share = (t: Test) => (t.total_questions ? Math.round(((t.correct_answers || 0) / t.total_questions) * 100) : 0);
export function History(p: HistoryProps) {
  const navigate = useNavigate();
  const [subject, setSubject] = useState('All');
  const [n, setN] = useState(20);
  if (p.loading) return <Loading />;
  const subjects = Array.from(new Set(p.practice.map((t) => t.subject)));
  const list = p.ielts ? p.other : p.practice.filter((t) => subject === 'All' || t.subject === subject);
  const spent = [...p.practice, ...p.mocks].reduce((a, t) => a + (t.time_taken_seconds || 0), 0);
  const avg = p.practice.length ? Math.round(p.practice.reduce((a, t) => a + share(t), 0) / p.practice.length) : 0;
  const best = p.mocks.reduce((a, t) => Math.max(a, t.raw_score ?? -Infinity), -Infinity);
  const tabs = p.ielts ? [['reading', 'Reading'], ['listening', 'Listening'], ['writing', 'Writing'], ['speaking', 'Speaking'], ['mock-exams', 'Mock tests']] : [['practice', 'Practice'], ['mock', 'Mock tests']];
  const mocking = p.tab === 'mock' || p.tab === 'mock-exams';
  let last = '';
  return (
    <Page>
      <H1 right={<Seg label="Show" items={tabs.map(([id, label]) => ({ id, label }))} value={p.tab} onPick={(t) => { p.setTab(t); setN(20); }} />}>History</H1>
      {!p.ielts && (p.practice.length > 0 || p.mocks.length > 0) && <div style={{ marginBottom: 30 }}><Nums items={[{ n: p.practice.length, t: p.practice.length === 1 ? 'set done' : 'sets done' }, { n: p.practice.length ? `${avg}%` : '–', t: 'average' }, { n: spent ? mins(spent) : '–', t: 'time spent' }, { n: p.mocks.length, t: p.mocks.length === 1 ? 'mock' : 'mocks' }]} /></div>}
      {p.tab === 'mock' ? p.mocks.length ? (
        <table className="dk-tbl"><thead><tr><th>Mock</th><th>Date</th><th className="n">Right</th><th className="n">Wrong</th><th className="n">Skipped</th><th className="n">Score</th><th /></tr></thead>
          <tbody>{p.mocks.slice(0, n).map((t) => <tr key={t.id} onClick={() => p.open(t)}><td><b>{t.subject}</b></td><td className="dk-mut">{day(t.date, { day: 'numeric', month: 'long' })}</td><td className="n">{t.correct_answers ?? '–'}</td><td className="n">{t.wrong_answers ?? '–'}</td><td className="n">{t.skipped_answers ?? '–'}</td><td className="n"><b className="m" style={t.raw_score === best ? { color: 'var(--acc)' } : undefined}>{t.raw_score !== undefined ? mark(t.raw_score) : '–'}</b></td><td className="n" style={{ width: 140 }}><Lk>See result</Lk></td></tr>)}</tbody>
        </table>
      ) : <Empty title="No mocks yet" action={<Btn onClick={() => navigate('/mock-exams')}>See the mocks</Btn>}>Your scores stay here, so you can compare them.</Empty>
        : list.length || (!p.ielts && p.practice.length) ? (
          <>
            {!p.ielts && subjects.length > 1 && <Pills label="Subject" items={[{ id: 'All', label: 'All subjects' }, ...subjects.map((s) => ({ id: s, label: s }))]} value={subject} onPick={(s) => { setSubject(s); setN(20); }} />}
            <div className="dk-hr">{list.slice(0, n).map((t) => {
              const d = when(t.date), head = d !== last; last = d;
              const waiting = t.status === 'pending' || t.status === 'evaluating';
              const topic = t.topic && !/^(all|all topics|mixed|general)$/i.test(t.topic) ? t.topic : null;
              return [
                head && <h3 key={`${t.id}d`} className="dk-dy">{d}</h3>,
                <div key={t.id} className="dk-row" onClick={() => p.open(t)}>
                  <span className="dk-row-t"><b>{topic || t.subject}{t.total_questions ? `, ${plural(t.total_questions, 'question')}` : ''}</b><small>{[topic && t.subject, t.difficulty && t.difficulty.toLowerCase()].filter(Boolean).join(', ').replace(/^\w/, (c) => c.toUpperCase())}</small></span>
                  {waiting ? <span className="dk-mut">Being checked</span> : <>
                    <span className="t">{t.time_taken_seconds ? `${Math.floor(t.time_taken_seconds / 60)}:${String(t.time_taken_seconds % 60).padStart(2, '0')}` : ''}</span>
                    {t.total_questions ? <Meter v={share(t)} n={34} w={150} h={12} label={`${share(t)}% right`} /> : null}<strong>{t.raw_score !== undefined ? mark(t.raw_score) : t.score ?? '–'}</strong></>}
                  <Lk>See result</Lk>
                </div>,
              ];
            })}</div>
            {!list.length && <p className="dk-mut" style={{ padding: '40px 0' }}>Nothing in this subject yet.</p>}
          </>
        ) : <Empty title={mocking ? 'No mocks yet' : 'Nothing here yet'} action={<Btn onClick={() => navigate(mocking ? '/mock-exams' : p.tab === 'writing' ? '/writing/lobby' : p.tab === 'speaking' ? '/speaking' : '/practice')}>{mocking ? 'See the mocks' : 'Start practising'}</Btn>}>Every set you finish is kept here with its solutions.</Empty>}
      {(p.tab === 'mock' ? p.mocks : list).length > n && <div style={{ textAlign: 'center', marginTop: 28 }}><Btn q onClick={() => setN(n + 20)}>Show more</Btn></div>}
      {p.limited && <div className="dk-pb" style={{ marginTop: 40, paddingRight: 22 }}><p><b>The free plan keeps your last two sets and mocks here.</b>With Global you see all of them, with every explanation.</p><Btn white onClick={p.upgrade}>See plans</Btn></div>}
    </Page>
  );
}

/* ---------- saved questions ---------- */

interface Saved { id: string; created_at: string; is_reported_by_user?: boolean; admin_message?: string | null; display: { subject: string; text: string; passage?: string; options?: string[]; correct_index?: number; explanation?: string; is_corrected?: boolean; media?: any; diagram?: any } }
const plainText = (t: string) => t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
export function SavedQuestions({ items, onRemove }: { items: Saved[]; onRemove: (b: any) => void }) {
  const navigate = useNavigate();
  const [pick, setPick] = useState('all');
  const [search, setSearch] = useState('');
  const [old, setOld] = useState(false);
  const [n, setN] = useState(15);
  const [openId, setOpenId] = useState<string | null>(null);
  const [seeing, setSeeing] = useState(false);
  const pills = useMemo(() => {
    const count: Record<string, number> = {}; items.forEach((b) => { count[b.display.subject] = (count[b.display.subject] || 0) + 1; });
    const told = items.filter((b) => b.is_reported_by_user).length, fixed = items.filter((b) => b.is_reported_by_user && b.display.is_corrected).length;
    return [{ id: 'all', label: `All ${items.length}` }, ...(told ? [{ id: '#told', label: `Reported ${told}` }] : []), ...(fixed ? [{ id: '#fixed', label: `Fixed ${fixed}` }] : []), ...Object.entries(count).sort((a, b) => b[1] - a[1]).map(([s, k]) => ({ id: s, label: `${s} ${k}` }))];
  }, [items]);
  const want = search.trim().toLowerCase();
  const list = items.filter((b) => (pick === 'all' || (pick === '#told' ? b.is_reported_by_user : pick === '#fixed' ? b.is_reported_by_user && b.display.is_corrected : b.display.subject === pick)) && (!want || `${b.display.text} ${b.display.subject}`.toLowerCase().includes(want)))
    .sort((a, b) => (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) * (old ? -1 : 1));
  const open = items.find((b) => b.id === openId);
  const held = (b: Saved) => Boolean(b.is_reported_by_user && !b.display.is_corrected);
  const d = open?.display;
  return (
    <Page>
      <H1 sub={items.length ? `${items.length} to come back to.` : undefined} right={items.length > 0 && <Search value={search} onChange={setSearch} placeholder="Search saved questions" w={300} />}>Saved questions</H1>
      {!items.length ? <Empty title="Nothing saved yet" action={<Btn onClick={() => navigate('/practice')}>Start practising</Btn>}>Press Save on a question and it waits for you here.</Empty> : (
        <>
          <div className="dk-bar" style={{ margin: '0 0 18px' }}><Pills label="Show" items={pills} value={pick} onPick={(x) => { setPick(x); setN(15); }} />
            <label className="dk-sort"><select aria-label="Sort by" value={old ? 'old' : 'new'} onChange={(e) => setOld(e.target.value === 'old')}><option value="new">Newest first</option><option value="old">Oldest first</option></select><Icon n="down2" s={18} /></label></div>
          <div className="dk-sv">{list.slice(0, n).map((b) => (
            <div key={b.id} className="dk-row"><button type="button" className="dk-row-t" onClick={() => { setOpenId(b.id); setSeeing(false); }}><b><MathText content={plainText(b.display.text)} /></b><small>{b.display.subject}, saved {day(b.created_at)}</small></button>
              {b.is_reported_by_user && <span className="st" style={b.display.is_corrected ? { color: 'var(--r)' } : undefined}>{b.display.is_corrected ? 'You reported this, now fixed' : 'Reported, being checked'}</span>}
              <Lk onClick={() => { setOpenId(b.id); setSeeing(false); }}>Open</Lk>
              <IconBtn n="mark" on label={held(b) ? 'Stays here until we’ve checked your report' : 'Remove from saved'} disabled={held(b)} onClick={() => onRemove(b)} s={21} /></div>
          ))}</div>
          {!list.length && <Empty title="No question like that">Try another word or subject.</Empty>}
          {list.length > n && <div style={{ textAlign: 'center', marginTop: 28 }}><Btn q onClick={() => setN(n + 15)}>Show more</Btn></div>}
        </>
      )}
      <Modal open={Boolean(open)} onClose={() => setOpenId(null)} title={d?.subject} w={760} foot={d?.options?.length ? !seeing ? <Btn onClick={() => setSeeing(true)}>Show the answer</Btn> : <Btn q onClick={() => setOpenId(null)}>Close</Btn> : undefined}>
        {d && <div style={{ color: 'var(--ink)' }}>
          {open!.admin_message && <div className="dk-say" style={{ marginBottom: 18 }}><b>From the team: </b>{open!.admin_message}</div>}
          {d.passage && <details className="dk-pass" style={{ marginBottom: 16 }}><summary>The text for this question</summary><MathText content={d.passage} /></details>}
          <Media q={d} />
          <div className="dk-q-t"><MathText content={d.text} /></div>
          {d.options && (seeing ? <Checked options={d.options} correct={d.correct_index ?? 0} /> : <div className="dk-ops">{d.options.map((o, k) => <div key={k} className="dk-op"><i>{letter(k)}</i><MathText content={o || ''} /></div>)}</div>)}
          {seeing && d.explanation && <div className="dk-why"><h3>Why it’s {letter(d.correct_index)}</h3><MathText content={d.explanation} /></div>}
        </div>}
      </Modal>
    </Page>
  );
}
