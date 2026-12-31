import { isBocconi, marksText, RULES as PAGE_RULES } from '@/lib/bocconi';
import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import DOMPurify from 'dompurify';
import { Avatar, Btn, clock, cx, day, Empty, H1, H2, Icon, Lk, Meter, mins, Modal, Page, Pills, plural, Row, Section, Tag } from './kit';
import { bookName, openStore, picture, useShop } from './shop';
import { Focus, Leave } from './test';
import './mocks.css';

const two = (n: number) => String(n).padStart(2, '0');
const parts = (s: number) => { const d = Math.floor(s / 86400); return { d, t: `${d || s >= 3600 ? `${two(Math.floor((s % 86400) / 3600))}:` : ''}${two(Math.floor((s % 3600) / 60))}:${two(Math.floor(s % 60))}` }; };
const useLeft = (to: string) => {
  const left = () => Math.max(0, Math.round((+new Date(to) - Date.now()) / 1000));
  const [s, set] = useState(left);
  useEffect(() => { const t = setInterval(() => set(left()), 1000); return () => clearInterval(t); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [to]);
  return s;
};
const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/* ---------- the list ---------- */

export interface MockRow { id: string; title: string; level?: string; attempts: string; state: 'live' | 'upcoming' | 'past'; start: string; end: string; minutes: number; free: boolean; locked: boolean; taken: boolean; score?: string; pdf: boolean; busy: boolean; hasResult: boolean }
export interface SeriesRow { id: string; title: string; description?: string; count: number; schedule: boolean }
interface ListProps {
  exam: string; questions?: number; live?: MockRow; rows: MockRow[]; tab: string; setTab: (t: any) => void; counts: Record<string, number>;
  limited: { used: number; onPlans: () => void } | null; examId?: string;
  onOpen: (id: string) => void; onResult: (id: string) => void; onPdf: (id: string) => void; onLocked: () => void;
  series: SeriesRow[]; picked: SeriesRow | null; onSeries: (id: string | null) => void; onSchedule: (id: string) => void;
}
const LEVEL: Record<string, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', mixed: 'Mixed' };
const when = (r: MockRow) => (r.state === 'live' ? `Open until ${clock(r.end)}${day(r.end) === day(new Date()) ? '' : `, ${day(r.end)}`}` : r.state === 'upcoming' ? `Opens ${day(r.start)}, ${clock(r.start)}` : 'Open any time');

const Live = ({ r, questions, onOpen }: { r: MockRow; questions?: number; onOpen: () => void }) => {
  const left = useLeft(r.end);
  const { d, t } = parts(left);
  const all = (+new Date(r.end) - +new Date(r.start)) / 1000;
  const at = Math.round(71 * Math.min(1, Math.max(0, 1 - left / Math.max(1, all))));
  return (
    <div className="dk-live">
      <div><p className="dk-live-n"><i />Live now</p><h2>{r.title}</h2><p>{questions ? `${questions} questions in ` : ''}{r.minutes} minutes. {r.attempts === '1' ? 'One attempt' : `${r.attempts} attempts`}, then your rank.</p>
        <Btn white lg busy={r.busy} onClick={onOpen}>{r.locked ? 'Get Global to join' : 'Enter the waiting room'}</Btn></div>
      <div className="dk-live-c"><p>Closes in</p><b>{d ? plural(d, 'day') : t}</b><span aria-hidden="true">{Array.from({ length: 72 }, (_, k) => <i key={k} className={k < at ? 'f' : k === at ? 'at' : ''} />)}</span></div>
    </div>
  );
};
const Sell = ({ questions, minutes, onPlans, used }: { questions?: number; minutes?: number; onPlans: () => void; used: number }) => {
  const shop = useShop();
  const cycles = [...(shop.plan('global')?.cycles || [])].filter((c) => Number(c.price) > 0);
  const text = (c?: (typeof cycles)[number]) => c && { p: shop.text(Number(c.price), c.regionalPrices), t: `${c.durationValue === 1 ? '' : `${c.durationValue} `}${c.durationUnit?.replace(/s$/, '')}${c.durationValue === 1 ? '' : 's'}` };
  const first = text(cycles[0]);
  return (
    <div className="dk-live">
      <div><h2>Sit a full mock before the real one</h2><p>{questions ? `${questions} questions in ${minutes} minutes, your rank, and every answer explained.` : 'Your rank, and every answer explained.'} Every mock comes with Global.{used > 0 ? ' You’ve used your free one.' : ''}</p>
        <div className="dk-live-b"><Btn white lg onClick={onPlans}>Get Global</Btn>{first && <span>From <b>{first.p}</b> for {first.t === 'month' ? 'a month' : first.t}</span>}</div></div>
      <div className="dk-live-x"><p>Example result</p><b>43<small>of 65</small></b><span aria-hidden="true">{[62, 52, 57, 62, 46, 46].map((h, k) => <i key={k} style={{ height: h }} />)}</span></div>
    </div>
  );
};
const Paper = ({ examId }: { examId?: string }) => {
  const shop = useShop(examId);
  const b = shop.books.find((x) => /mock/i.test(x.title) && x.is_bundle) || shop.books.find((x) => /mock/i.test(x.title));
  if (!b || shop.has(b)) return null;
  return <div className="dk-paper-r">{b.images?.[0] && <img src={picture(b.images[0], 240)} alt="" loading="lazy" />}<p><b>Prefer paper? {bookName(b)[0]}</b>{bookName(b)[1]}</p><strong>{shop.price(b)}</strong><Btn white onClick={() => openStore(b)}>See the PDF</Btn></div>;
};

export const MockList = (p: ListProps) => {
  const inSeries = p.tab === 'series' && !p.picked;
  const top = p.limited ? <Sell questions={p.questions} minutes={p.rows[0]?.minutes} onPlans={p.limited.onPlans} used={p.limited.used} /> : p.live && <Live r={p.live} questions={p.questions} onOpen={() => (p.live!.locked ? p.onLocked() : p.onOpen(p.live!.id))} />;
  const label = (t: string, n: number) => (n ? `${t} ${n}` : t);
  const none = { all: `No mocks for ${p.exam} yet`, live: 'No mock is live right now', upcoming: 'Nothing planned yet', past: 'No past mocks yet', series: p.picked ? 'This series is empty' : `No series for ${p.exam} yet` }[p.tab as 'all'];
  return (
    <Page>
      <H1 sub={`Same timing and marking as the real ${p.exam}.`}>Mock tests</H1>
      {top}
      <div className="dk-mk-t"><Pills label="Show" value={p.tab} onPick={(t) => { p.setTab(t); p.onSeries(null); }} items={[{ id: 'all', label: label('All', p.counts.all) }, { id: 'live', label: label('Live', p.counts.live) }, { id: 'series', label: label('Series', p.counts.series) }, { id: 'upcoming', label: label('Upcoming', p.counts.upcoming) }, { id: 'past', label: label('Past', p.counts.past) }]} /></div>
      {p.picked && <div className="dk-mk-s"><H2 right={<>{p.picked.schedule && <Lk onClick={() => p.onSchedule(p.picked!.id)}>Schedule</Lk>}<Lk style={{ marginLeft: 22 }} onClick={() => p.onSeries(null)}>All series</Lk></>}>{p.picked.title}</H2></div>}
      {inSeries ? (
        p.series.length === 0 ? <Empty title={none} /> : <div className="dk-srs">{p.series.map((s) => <div key={s.id}><b>{s.title}</b><p>{s.description || 'Mocks that go together.'}</p><small>{plural(s.count, 'mock')}</small><div><Btn sm onClick={() => p.onSeries(s.id)}>Open</Btn>{s.schedule && <Btn sm q onClick={() => p.onSchedule(s.id)}>Schedule</Btn>}</div></div>)}</div>
      ) : p.rows.length === 0 ? <Empty title={none} action={p.tab !== 'all' && p.counts.all > 0 ? <Btn q onClick={() => p.setTab('all')}>See all mocks</Btn> : undefined} /> : (
        <table className="dk-mk">
          <thead><tr><th>Mock</th><th>Format</th><th>Level</th><th>Attempts</th><th>Your score</th><th aria-label="Actions" /></tr></thead>
          <tbody>{p.rows.map((r) => (
            <tr key={r.id}>
              <td><b>{r.title}</b><small>{r.state === 'live' && <i className="dk-new" />}{when(r)}{r.free && p.limited ? ', free for you' : ''}</small></td>
              <td>{p.questions ? `${p.questions} questions, ` : ''}{r.minutes} min</td><td>{r.level ? LEVEL[r.level] || r.level : 'Mixed'}</td><td>{r.attempts}</td>
              <td>{r.score ? <b>{r.score}</b> : r.taken ? 'Taken' : 'Not taken'}</td>
              <td><div>{r.pdf && !r.locked && <Lk onClick={() => p.onPdf(r.id)}>PDF</Lk>}{r.locked ? <Btn q sm onClick={p.onLocked}><Icon n="lock" s={16} />Global</Btn> : <>{r.hasResult && <Lk onClick={() => p.onResult(r.id)}>See result</Lk>}<Btn q={r.taken || r.state === 'upcoming'} sm busy={r.busy} onClick={() => p.onOpen(r.id)}>{r.state !== 'past' ? 'Waiting room' : r.taken ? 'Again' : 'Start'}</Btn></>}</div></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <Paper examId={p.examId} />
    </Page>
  );
};
export const ScheduleWindow = ({ open, onClose, title, html }: { open: boolean; onClose: () => void; title?: string; html?: string }) => <Modal open={open} onClose={onClose} title={title || 'Schedule'} w={680}><div className="dk-html" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html || '') }} /></Modal>;

/* ---------- rules and start ---------- */

export interface Sec { name: string; questionCount: number; durationMinutes: number }
const SHADES = ['#14102a', '#5a2fe0', '#8f7ad8', '#a78bfa', '#cfc6ee', '#6d6b76', '#d9a441', '#0f8a5f'];
export const SectionPlan = ({ sections, mixed, oneClock }: { sections: Sec[]; mixed?: boolean; oneClock?: boolean }) => {
  const timed = !mixed && !oneClock && sections.some((s) => s.durationMinutes > 0);
  return (
    <>
      <div className="dk-sp" aria-hidden="true">{sections.map((s, k) => <i key={s.name} style={{ flex: (timed ? s.durationMinutes : s.questionCount) || 1, background: SHADES[k % 8] }} />)}</div>
      <table><thead><tr><th>{mixed ? 'Subject, all mixed together' : 'Section, in this order'}</th><th className="n">Questions</th>{timed && <th className="n">Minutes</th>}</tr></thead><tbody>{sections.map((s, k) => <tr key={s.name}><td><i className="dk-sq" style={{ background: SHADES[k % 8] }} /><b>{s.name}</b></td><td className="n">{s.questionCount}</td>{timed && <td className="n">{s.durationMinutes}</td>}</tr>)}</tbody></table>
    </>
  );
};
interface RulesProps { exam?: string; /** All sections share one clock. */ oneClock?: boolean; title: string; questions?: number; minutes?: number; sections: Sec[]; marks: { correct: number; incorrect: number }; name: string; photo?: string | null; mode: 'standard' | 'proctor' | null; setMode: (m: 'standard' | 'proctor') => void; official: boolean; ready: boolean; setReady: (r: boolean) => void; onBack: () => void; onStart: () => void; closes?: string }
export const MockRules = (p: RulesProps) => (
  <Focus scroll left={<Leave icon="back" label="Mock tests" onClick={p.onBack} />} right={<><span className="dk-mut">{p.name}</span><Avatar src={p.photo} name={p.name} /></>}>
    <div className="dk-ru">
      <div><h1>{p.title}</h1><p className="dk-ru-s">{[p.questions && `${p.questions} questions`, p.sections.length > 0 && `${words[p.sections.length] || p.sections.length} ${isBocconi(p.exam) ? 'subjects' : 'sections'}`, p.minutes && `${p.minutes} minutes`].filter(Boolean).join(', ')}</p>{p.sections.length > 0 && <SectionPlan sections={p.sections} oneClock={p.oneClock} mixed={isBocconi(p.exam)} />}</div>
      <aside>
        {p.closes && +new Date(p.closes) > Date.now() && <p className="dk-mut" style={{ marginBottom: 14 }}>Closes in {mins((+new Date(p.closes) - Date.now()) / 1000)}</p>}
        <h2>How do you want to sit it?</h2>
        <div role="radiogroup" aria-label="How do you want to sit it?">
          <button type="button" role="radio" aria-checked={p.mode === 'standard'} disabled={p.official} onClick={() => p.setMode('standard')}><b>Standard</b>{p.official ? 'Not for this mock. It’s an official one, so the camera stays on.' : 'No camera. Good for a first try.'}</button>
          <button type="button" role="radio" aria-checked={p.mode === 'proctor'} onClick={() => p.setMode('proctor')}><b>Proctored</b>Camera on, like the test at home. The picture stays on your computer and isn’t recorded.</button>
        </div>
        <h2>Before you start</h2>
        <ul><li>+{p.marks.correct} for a right answer, {marksText(p.exam, p.marks.incorrect)}</li>{isBocconi(p.exam) ? <><li>{PAGE_RULES.order}, one clock for all of it</li><li>{PAGE_RULES.back}</li></> : <>{p.oneClock && <li>One clock for the whole test</li>}<li>When a section closes you can’t go back</li></>}<li>Leaving the tab is recorded, and too often ends the test</li><li>The clock starts at once. If the internet drops, come back from Home</li></ul>
        <label className="dk-ck"><input type="checkbox" checked={p.ready} onChange={(e) => p.setReady(e.target.checked)} /><i><Icon n="ok" s={15} w={3} /></i>I’ve read this and I’m ready</label>
        <Btn lg wide disabled={!p.ready || !p.mode} onClick={p.onStart}>Start the mock</Btn>
      </aside>
    </div>
  </Focus>
);

/* ---------- waiting room ---------- */

interface RoomProps { title: string; about?: string; left: number; span: number; open: boolean; name?: string; onBack: () => void; state: 'guest' | 'new' | 'in'; busy: boolean; onSign: () => void; onRegister: () => void; onEnter: () => void; onShare: () => void; facts: { n: ReactNode; t: string }[]; children?: ReactNode }
export const WaitingRoom = (p: RoomProps) => {
  const { d, t } = parts(p.left);
  const n = 120;
  const on = p.open ? n : Math.round(n * Math.min(1, Math.max(0.03, 1 - p.left / p.span)));
  return (
    <div className="dk dk-room">
      <header><Leave icon="back" label="Mock tests" onClick={p.onBack} /><span><button type="button" onClick={p.onShare}>Copy the link</button>{p.name}</span></header>
      <main>
        <p>{p.title}{p.open ? ' is open' : ' opens in'}</p>
        <h1 aria-live="off">{p.open ? 'Ready?' : d ? <>{d}<small>{d === 1 ? 'day' : 'days'}</small>{t}</> : t}</h1>
        <div aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} className={k < on ? 'f' : ''} />)}</div>
        <p className="is-s">{p.state === 'guest' ? 'Sign in to take part.' : p.state === 'new' ? 'Save your place first. It takes one click.' : p.open ? (p.about || 'The clock starts as soon as you go in.') : 'Stay on this page. The button turns on when the mock opens.'}</p>
        {p.state === 'guest' ? <Btn white lg onClick={p.onSign}>Sign in</Btn> : p.state === 'new' ? <Btn white lg busy={p.busy} onClick={p.onRegister}>Save my place</Btn> : <Btn white lg busy={p.busy} disabled={!p.open} onClick={p.onEnter}>{p.busy ? 'Opening' : 'Enter the mock'}</Btn>}
      </main>
      <footer>{p.facts.map((f) => <p key={f.t}><b>{f.n}</b>{f.t}</p>)}</footer>
      {p.children}
    </div>
  );
};

/* ---------- camera ---------- */

const RULES = ['Keep your face in the picture and don’t cover the camera.', 'No phone, books, notes or second screen.', 'Stay in this tab and in full screen. Leaving gives you a warning.', 'After too many warnings the test stops.', 'Sit somewhere quiet with good light.'];
interface CamProps {
  step: 'rules' | 'permissions' | 'ready'; read: boolean; setRead: (v: boolean) => void; clear: boolean; setClear: (v: boolean) => void; onRules: () => void;
  camera: boolean; full: boolean; asking: boolean; onAsk: () => void; checks: { label: string; ok: boolean }[]; ready: boolean; starting: boolean; onStart: () => void; video: RefObject<HTMLVideoElement>; stream: boolean;
}
const Check = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) => <label className="dk-ck"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /><i><Icon n="ok" s={15} w={3} /></i>{children}</label>;
export const CameraCheck = (p: CamProps) => (
  <Focus scroll left={<b className="dk-fc-t">Camera check</b>} right={<span className="dk-mut">Step {p.step === 'rules' ? 1 : p.step === 'permissions' ? 2 : 3} of 3</span>}>
    <div className="dk-cam">
      <div>
        {p.step === 'rules' && <><h1>The rules</h1><ol>{RULES.map((r) => <li key={r}>{r}</li>)}</ol><Check on={p.read} set={p.setRead}>I’ve read the rules and accept them</Check><Check on={p.clear} set={p.setClear}>My phone and notes are out of reach</Check><Btn lg disabled={!p.read || !p.clear} onClick={p.onRules}>Next</Btn></>}
        {p.step === 'permissions' && <><h1>Turn on the camera</h1><p className="dk-ru-s">Your browser asks first. Say yes, and the page goes full screen.</p><Row title="Camera" right={<Tag tone={p.camera ? 'right' : undefined}>{p.camera ? 'On' : 'Off'}</Tag>} /><Row title="Full screen" right={<Tag tone={p.full ? 'right' : undefined}>{p.full ? 'On' : 'Off'}</Tag>} /><Btn lg style={{ marginTop: 26 }} busy={p.asking} disabled={p.camera && p.full} onClick={p.onAsk}>Turn it on</Btn></>}
        {p.step === 'ready' && <><h1>{p.ready ? 'You’re ready' : 'Look at the camera'}</h1><p className="dk-ru-s">{p.ready ? 'Everything works. The clock starts when you go in.' : 'Sit in the middle of the picture, with light on your face.'}</p>{p.checks.map((c) => <Row key={c.label} title={c.label} right={<Tag tone={c.ok ? 'right' : 'wrong'}>{c.ok ? 'Fine' : 'Not yet'}</Tag>} />)}<Btn lg style={{ marginTop: 26 }} busy={p.starting} disabled={!p.ready} onClick={p.onStart}>Start the mock</Btn></>}
      </div>
      <div className="dk-cam-v">{p.stream ? <video ref={p.video} autoPlay muted playsInline /> : <p><Icon n="cam" s={34} w={1.500} />You’ll see yourself here</p>}</div>
    </div>
  </Focus>
);
/** The small camera sign during a proctored mock. */
export const CameraSign = ({ open, onOpen, video, warnings, max, items, full, onFull }: { open: boolean; onOpen: () => void; video: RefObject<HTMLVideoElement>; warnings: number; max: number; items: { label: string; ok: boolean }[]; full: boolean; onFull: () => void }) => (
  <div className={cx('dk dk-eye', open && 'is-open')}>
    {open && <><video ref={video} autoPlay muted playsInline /><p>{items.map((x) => <span key={x.label} className={x.ok ? '' : 'dk-wrong'}><Icon n={x.ok ? 'ok' : 'x'} s={14} w={2.600} />{x.label}</span>)}</p>{!full && <Btn sm wide onClick={onFull}>Back to full screen</Btn>}</>}
    <button type="button" onClick={onOpen} aria-expanded={open}><i className={warnings ? 'is-bad' : ''} />Camera on{warnings > 0 && <b>{warnings} of {max} warnings</b>}</button>
  </div>
);

/* ---------- result of an IELTS mock ---------- */

export const BandResult = ({ title, date, overall, waiting, parts: list, feedback, onBack }: { title?: string; date: string; overall?: number | null; waiting: boolean; parts: { name: string; score?: ReactNode; band?: ReactNode }[]; feedback?: { marks: { t: string; n: ReactNode }[]; text?: string } | null; onBack: () => void }) => (
  <Page narrow>
    <H1 sub={day(date, { day: 'numeric', month: 'long', year: 'numeric' })} right={<Btn q onClick={onBack}>History</Btn>}>{title || 'Mock test'}</H1>
    {!waiting && overall ? <p className="dk-band"><b>{overall}</b>overall band</p> : <div className="dk-say"><p><b>Your writing is being marked</b>Reading and listening are below. The overall band appears here when the writing is done.</p></div>}
    <Section><table><thead><tr><th>Part</th><th className="n">Right answers</th><th className="n">Band</th></tr></thead><tbody>{list.map((x) => <tr key={x.name}><td><b>{x.name}</b></td><td className="n">{x.score ?? '–'}</td><td className="n"><b>{x.band ?? '–'}</b></td></tr>)}</tbody></table></Section>
    {feedback && <Section title="Your writing">{feedback.marks.map((m) => <Row key={m.t} title={m.t} right={<><Meter v={(Number(m.n) || 0) * 11.1} /><strong style={{ width: 34, textAlign: 'right' }}>{m.n ?? '–'}</strong></>} />)}{feedback.text && <p style={{ fontSize: 17, lineHeight: '27px', whiteSpace: 'pre-line', marginTop: 22 }}>{feedback.text}</p>}</Section>}
  </Page>
);
