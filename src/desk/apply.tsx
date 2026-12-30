import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { COUNTRIES } from '@/components/concierge/steps/StepProgram';
import { usePricing } from '@/context/PricingContext';
import { Area, Avatar, Back, Btn, clock, cx, day, Empty, Field, H1, H2, Icon, IconBtn, Lk, Modal, Page, plural, Row, Seg, Select, Spin, Tag } from './kit';
import './apply.css';

/* ---------- words ---------- */

const LEVELS: Record<string, string> = { bachelor: 'Bachelor or single cycle', master: 'Master', phd: 'PhD', foundation: 'Foundation year' };
const TESTS: Record<string, string> = { ielts: 'IELTS', toefl: 'TOEFL', duolingo: 'Duolingo', pte: 'PTE', none: 'Not taken yet' };
const PAPERS: Record<string, string> = { passport: 'Passport', academic_transcripts: 'Transcripts', degree_certificate: 'School or degree certificate', cv: 'CV', english_proficiency: 'English certificate', sop: 'Statement of purpose', additional_docs: 'Other papers' };
const UNIS = [
  { name: 'University of Padua', img: '/Padua.webp', is: /padu?a|padova/i }, { name: 'University of Bologna', img: '/bologana.webp', is: /bologna/i },
  { name: 'University of Pavia', img: '/Pavia.webp', is: /pavia/i }, { name: 'Sapienza University of Rome', img: '/Spienza.webp', is: /sapienza/i }, { name: 'University of Milan', img: '/milano.webp', is: /university of milan|statale/i },
];
const uniOf = (name?: string) => UNIS.find((u) => u.is.test(name || ''));
export const paperName = (id: string, title?: string) => PAPERS[id] || title || id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const intakeName = (v?: string) => { const m = /^(\w+)_(\d{4})$/.exec(v || ''); return m ? `${m[1] === 'sept' ? 'Autumn' : m[1] === 'jan' ? 'January' : m[1]} ${m[2]}` : v || ''; };
/** The next three starts. A student who already chose an older one keeps it. */
const intakes = (now?: string) => {
  const y = new Date().getFullYear(), list = [y, y + 1, y + 2].flatMap((n) => [{ id: `jan_${n}`, at: new Date(n, 0, 31) }, { id: `sept_${n}`, at: new Date(n, 8, 30) }]).filter((x) => x.at > new Date()).slice(0, 3).map((x) => x.id);
  return now && !list.includes(now) ? [now, ...list] : list;
};
export const statusName: Record<string, string> = { draft: 'Not sent yet', submitted: 'Sent', pending: 'Sent', under_review: 'In review', documents_required: 'Papers needed', accepted: 'Accepted', rejected: 'Not accepted' };
const STEPS = ['Started', 'Sent', 'In review', 'Answer'];
const stepOf = (s: string) => ({ draft: 0, submitted: 1, pending: 1, under_review: 2, documents_required: 2, accepted: 3, rejected: 3 }[s] ?? 1);

export const Track = ({ status }: { status: string }) => {
  const at = stepOf(status), end = status === 'accepted';
  return <div className="dk-trk" role="img" aria-label={`Step ${at + 1} of 4: ${statusName[status] || status}`}>{STEPS.map((s, k) => <span key={s} className={cx(k < at && 'f', k === at && (end ? 'f on' : 'h on'))}><i />{k === at ? (k === 3 || status === 'documents_required' ? statusName[status] : s) : s}</span>)}</div>;
};
const tidy = (status: string) => <Tag tone={status === 'accepted' ? 'right' : status === 'rejected' ? 'wrong' : 'acc'}>{statusName[status] || status.replace(/_/g, ' ')}</Tag>;

/* ---------- the start ---------- */

const HOW = [['Choose', 'Pick up to two programmes with your consultant.'], ['Prepare', 'Upload your papers. We tell you what to fix.'], ['Apply', 'We go through every form with you.'], ['Move', 'Offer, visa and first steps in Italy.']];
const Start = ({ text, button, foot }: { text: string; button: ReactNode; foot?: ReactNode }) => (
  <Page className="dk-aps">
    <header style={{ backgroundImage: 'url(/desk/turin.webp)' }}><div><h1>Your place at an Italian university</h1><p>{text}</p>{button}</div></header>
    <ol>{HOW.map(([a, b], k) => <li key={a}><em>{k + 1}</em><b>{a}</b><p>{b}</p></li>)}</ol>
    {foot && <p className="ft">{foot}</p>}
  </Page>
);
const Write = () => <>Questions first? Write to <a className="dk-lk" href="mailto:info@italostudy.com">info@italostudy.com</a>.</>;

export function ApplyUpgrade() {
  const { openPricingModal } = usePricing();
  return <Start text="A consultant helps you choose, checks your papers and stays with you until the visa. It comes with the Global plan." button={<Btn white lg onClick={() => openPricingModal()}>See plans</Btn>} foot={<Write />} />;
}

/* ---------- the student's page ---------- */

export type ApplyTab = 'applications' | 'messages' | 'meetings' | 'offers';
interface ApplyProps {
  apps: any[]; papers: any[]; offers: any[]; unread: number; loading: boolean; tab: string; setTab: (t: ApplyTab) => void; start: () => void; starting: boolean;
  open: (app: any) => void; withdraw: (id: string) => void; paper: (p: any) => void; showOffer: (o: any) => void; chat: (aside: ReactNode) => ReactNode;
}
export function Apply(p: ApplyProps) {
  const [leaving, setLeaving] = useState<any>(null);
  if (p.loading) return null;
  if (!p.apps.length && !p.offers.length) return <Start text="Tell us what you want to study. We help you choose, check your papers and stay with you until the visa." button={<Btn white lg busy={p.starting} onClick={p.start}>Start an application</Btn>} foot={<Write />} />;
  const tab = (['messages', 'meetings', 'offers'].includes(p.tab) ? p.tab : 'applications') as ApplyTab;
  const sent = p.apps.some((a) => a.status !== 'draft');
  const meets = p.apps.filter((a) => a.meeting_link && a.meeting_time).sort((a, b) => +new Date(a.meeting_time) - +new Date(b.meeting_time));
  const fresh = p.offers.filter((o) => !o.is_read).length;
  const need = p.papers.filter((x) => x.status !== 'resolved');
  const name = (t: string, n: number) => <>{t}{n > 0 && <span className="dk-ct">{n}</span>}</>;
  return (
    <Page className="dk-ap">
      <H1 sub="Our team checks your papers before you send them." right={p.apps.length < 2 ? <Btn busy={p.starting} onClick={p.start}>New application</Btn> : <span className="dk-mut">Two applications is the most</span>}>Apply to university</H1>
      <Seg<ApplyTab> label="Show" value={tab} onPick={p.setTab} items={[{ id: 'applications', label: 'Applications' }, { id: 'messages', label: name('Messages', p.unread) }, { id: 'meetings', label: name('Meetings', meets.length) }, { id: 'offers', label: name('Offers', fresh) }]} />

      {tab === 'applications' && (
        <div className="dk-two">
          <div className="dk-apl">
            {fresh > 0 && <button type="button" className="nw" onClick={() => p.setTab('offers')}><b>{fresh === 1 ? 'You have a new answer' : `You have ${fresh} new answers`}</b><span className="dk-lk">Read it</span></button>}
            {p.apps.map((app, k) => <AppCard key={app.id} app={app} img={k % 2 ? '/desk/campus.webp' : '/desk/arcade.webp'} open={() => p.open(app)} leave={() => setLeaving(app)} />)}
          </div>
          <aside>
            {sent ? <Papers items={p.papers} pick={p.paper} /> : <><H2>After you send it</H2><ol className="dk-nx"><li>A consultant takes your application.</li><li>You get a list of papers to upload here.</li><li>You plan the first call together.</li></ol></>}
            <p className="hp"><Write /></p>
          </aside>
        </div>
      )}
      {tab === 'messages' && (p.apps.length ? p.chat(need.length > 0 && sent ? <><H2>Asked for</H2>{need.map((x) => <PaperRow key={x.uniqueId || x.id} x={x} pick={p.paper} />)}</> : null) : <Empty title="No messages yet">Start an application and you can write to your consultant here.</Empty>)}
      {tab === 'meetings' && (meets.length ? <div className="dk-mts">{meets.map((a) => <Meeting key={a.id} app={a} />)}</div> : <Empty title="No call planned yet">When your consultant picks a time, the link shows up here.</Empty>)}
      {tab === 'offers' && (p.offers.length ? <div className="dk-ofs">{p.offers.map((o) => (
        <button type="button" key={o.id} onClick={() => p.showOffer(o)}>{!o.is_read && <Tag tone="acc">New</Tag>}<b>{o.title}</b><span>{o.created_at && `Received ${day(o.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}`}</span><i className="dk-lk">{o.file_path ? 'Read and download the letter' : 'Read it'}</i></button>
      ))}</div> : <Empty title="No answer yet">Offers and letters from universities arrive here.</Empty>)}

      <Modal open={!!leaving} onClose={() => setLeaving(null)} title="Withdraw this application?" w={480} foot={<><Btn q onClick={() => setLeaving(null)}>Keep it</Btn><Btn danger onClick={() => { p.withdraw(leaving.id); setLeaving(null); }}>Withdraw</Btn></>}>
        <p>{leaving?.application_data?.program_info?.major || 'This application'} is removed for good, with everything you filled in.</p>
      </Modal>
    </Page>
  );
}

const AppCard = ({ app, img, open, leave }: { app: any; img: string; open: () => void; leave: () => void }) => {
  const g = app.application_data?.program_info || {}, first = g.university_preferences?.find(Boolean), uni = uniOf(first), draft = app.status === 'draft';
  return (
    <article>
      <button type="button" className="ph" onClick={open} style={{ backgroundImage: `url(${img})` }} aria-label={`Open ${g.major || 'your application'}`}>{uni && <span><img src={uni.img} alt={uni.name} /></span>}</button>
      <div className="t"><div><h2>{g.major || 'No subject chosen yet'}</h2><p>{[first || 'University not chosen yet', g.preferred_country && !uni ? g.preferred_country : null, g.intake && `starts ${intakeName(g.intake).replace('Autumn', 'autumn')}`].filter(Boolean).join(', ')}</p></div><Btn q onClick={open}>{draft ? 'Continue' : 'Open'}</Btn></div>
      <Track status={app.status} />
      {app.status === 'rejected' && app.rejection_reason && <p className="why"><b>Why</b>{app.rejection_reason}</p>}
      <Lk className="wd" onClick={leave}>Withdraw</Lk>
    </article>
  );
};

const PaperRow = ({ x, pick }: { x: any; pick: (x: any) => void }) => {
  const done = x.status === 'resolved';
  return <Row title={paperName(x.type === 'task' ? '' : x.id, x.type === 'task' ? x.title : undefined)} sub={x.type === 'task' && !done ? x.description : undefined} onClick={() => pick(x)} right={done ? <span className="dk-right"><Icon n="ok" w={2.2} /></span> : <span className="dk-lk">Upload</span>} />;
};
const Papers = ({ items, pick }: { items: any[]; pick: (x: any) => void }) => <><H2 right={`${items.filter((x) => x.status === 'resolved').length} of ${items.length}`}>Papers</H2><div className="dk-ppr">{items.map((x) => <PaperRow key={x.uniqueId || x.id} x={x} pick={pick} />)}</div></>;

const Meeting = ({ app }: { app: any }) => {
  const at = new Date(app.meeting_time), now = new Date() >= at;
  return <section><small>{now ? 'It started' : 'Next call'}</small><h2>{day(at, { weekday: 'long', day: 'numeric', month: 'long' })}, {clock(at)}</h2>{app.meeting_info && <p>{app.meeting_info}</p>}<Btn white onClick={() => window.open(app.meeting_link, '_blank', 'noopener,noreferrer')}>Join the call</Btn></section>;
};

/* ---------- windows ---------- */

export const PaperWindow = ({ paper, onClose, see, remove, upload, write }: { paper: any; onClose: () => void; see: (f: any) => void; remove: (f: any) => void; upload: ReactNode; write: () => void }) => (
  <Modal open={!!paper} onClose={onClose} title={paper ? paperName(paper.type === 'task' ? '' : paper.id, paper.type === 'task' ? paper.title : undefined) : ''} w={520}>
    {paper && <div className="dk-pw">
      {paper.type === 'task' && paper.files?.length === 0 && paper.description && <p>{paper.description}</p>}
      {paper.files?.map((f: any) => <Row key={f.id} lead={<Icon n="file" />} title={f.file_name} sub={`Uploaded ${day(f.created_at || new Date())}`} right={<><IconBtn n="eye" label="Open the file" onClick={() => see(f)} /><IconBtn n="trash" label="Delete the file" onClick={() => remove(f)} /></>} />)}
      {upload}
      <p className="ft">Don’t have it yet? <Lk onClick={write}>Tell your consultant</Lk></p>
    </div>}
  </Modal>
);

export const OfferWindow = ({ offer, onClose, get }: { offer: any; onClose: () => void; get: () => void }) => (
  <Modal open={!!offer} onClose={onClose} title={offer?.title} w={560} foot={offer?.file_path ? <Btn onClick={get}>Download the letter</Btn> : <Btn q onClick={onClose}>Close</Btn>}>
    {offer && <><p>{offer.created_at && `Received ${day(offer.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}`}</p><div className="dk-ofm">{offer.message || 'There is no message with this one.'}</div></>}
  </Modal>
);

/** Pick a file, look at it, send it. */
export const Upload = ({ label, file, now, busy, pick, clear, send }: { label: string; file: File | null; now?: string; busy: boolean; pick: (e: React.ChangeEvent<HTMLInputElement>) => void; clear: () => void; send: () => void }) => {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="dk-upl">
      <input ref={input} type="file" hidden accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={(e) => { pick(e); e.target.value = ''; }} aria-label={label} />
      {file ? <div><Icon n="file" /><span><b>{file.name}</b><small>{(file.size / 1048576).toFixed(1)} MB</small></span>{!busy && <IconBtn n="x" label="Choose another file" onClick={clear} s={18} />}<Btn sm busy={busy} onClick={send}>Upload</Btn></div>
        : <button type="button" onClick={() => input.current?.click()}><Icon n="up" s={22} /><span><b>{now ? 'Choose another file' : 'Choose a file'}</b><small>{now || 'PDF, Word or a photo, up to 10 MB'}</small></span></button>}
    </div>
  );
};

/* ---------- messages ---------- */

interface ChatProps { messages: any[]; loading: boolean; mine: (m: any) => boolean; who?: { name: string; role: string } | null; staff: boolean; text: string; setText: (t: string) => void; send: () => void; sending: boolean; aside?: ReactNode; quick?: ReactNode }
export function Messages(p: ChatProps) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [p.messages, p.loading]);
  const waiting = p.who?.role === 'system';
  let last = '';
  return (
    <div className={cx('dk-am', !p.staff && 'has-a')}>
      <div className="bx">
        <div className="ls" ref={box}>
          {p.loading ? <div className="c"><Spin s={26} /></div> : !p.messages.length ? <div className="c"><b>No messages yet</b><p>{p.staff ? 'Write the first one.' : 'Ask anything about your application. Your consultant reads it here.'}</p></div>
            : p.messages.map((m, k) => { const d = day(m.created_at), head = d !== last; last = d; const me = p.mine(m); return [head && <span className="d" key={`d${k}`}>{d === day(new Date()) ? 'Today' : d}</span>, <p key={m.id || k} className={me ? 'me' : ''}><span>{m.message}</span><time>{clock(m.created_at)}{me && m.is_read ? ', read' : ''}</time></p>]; })}
        </div>
        {p.quick && <div className="qk">{p.quick}</div>}
        <form onSubmit={(e) => { e.preventDefault(); p.send(); }}><input value={p.text} onChange={(e) => p.setText(e.target.value)} placeholder={p.staff ? 'Write to the student' : 'Write to your consultant'} aria-label="Message" disabled={p.sending} /><button type="submit" aria-label="Send" disabled={!p.text.trim() || p.sending}>{p.sending ? <Spin s={18} /> : <Icon n="up" w={2.2} />}</button></form>
      </div>
      {!p.staff && <aside><div className="w">{waiting ? <span className="q"><Icon n="user" s={30} /></span> : <Avatar name={p.who?.name || 'C'} s={76} />}<b>{waiting ? 'We are choosing your consultant' : p.who?.name || 'Your consultant'}</b>{(waiting || p.who?.name) && <small>{waiting ? 'You can already write here.' : 'Your consultant'}</small>}</div>{p.aside}</aside>}
    </div>
  );
}

/* ---------- the form ---------- */

const TITLES: Record<string, { name: string; title: string; sub: string }> = {
  personal: { name: 'You', title: 'About you', sub: 'Write your name the way it is in your passport.' },
  address: { name: 'Address', title: 'Where do you live?', sub: 'Your home address today.' },
  academic: { name: 'School', title: 'Where did you study?', sub: 'Add every school since high school, the newest first.' },
  tests: { name: 'Scores', title: 'Your test scores', sub: 'Leave out what you haven’t taken.' },
  program: { name: 'Programme', title: 'What do you want to study?', sub: 'You can talk it over with your consultant later.' },
  review: { name: 'Check', title: 'Read it once more', sub: 'After you send it, a consultant reads it and writes to you.' },
};
interface FormProps { steps: string[]; step: string; go: (id: string) => void; done: string[]; form: any; set: (section: string, data: any) => void; next: () => void; saving: boolean; sending: boolean; leave: () => void }
export function ApplyForm(p: FormProps) {
  const at = p.steps.indexOf(p.step), t = TITLES[p.step], after = p.steps[at + 1];
  useEffect(() => { window.scrollTo(0, 0); }, [p.step]);
  const jump = p.go;
  return (
    <div className="dk dk-af">
      <nav aria-label="Your application">
        <img src="/logo.webp" alt="ItaloStudy" width={128} /><h2>Your application</h2>
        {p.steps.map((s, k) => { const ok = p.done.includes(s), on = s === p.step; return <button key={s} type="button" className={cx(on && 'on', ok && 'ok')} disabled={!ok && !on && k > p.done.length} aria-current={on ? 'step' : undefined} onClick={() => p.go(s)}><i>{ok && !on ? <Icon n="ok" s={15} w={2.600} /> : k + 1}</i>{TITLES[s].name}</button>; })}
        <small role="status">{p.saving ? 'Saving…' : 'Saved as you type'}</small>
      </nav>
      <main>
        <IconBtn n="x" label="Save and close" className="cl" s={22} onClick={p.leave} />
        <form onSubmit={(e) => { e.preventDefault(); p.next(); }}>
          <h1>{t.title}</h1><p className="s">{t.sub}</p>
          <div className="b">
            {p.step === 'personal' && <Personal d={p.form.personal_info || {}} set={(d) => p.set('personal_info', d)} />}
            {p.step === 'address' && <Address d={p.form.address_info || {}} set={(d) => p.set('address_info', d)} />}
            {p.step === 'academic' && <School d={p.form.academic_history || {}} set={(d) => p.set('academic_history', d)} />}
            {p.step === 'tests' && <Scores d={p.form.test_scores || {}} set={(d) => p.set('test_scores', d)} />}
            {p.step === 'program' && <Programme d={p.form.program_info || {}} set={(d) => p.set('program_info', d)} />}
            {p.step === 'review' && <Summary form={p.form} edit={jump} />}
          </div>
          <footer>{at > 0 ? <Btn q lg onClick={() => p.go(p.steps[at - 1])}>Back</Btn> : <span />}<Btn lg type="submit" busy={p.sending}>{after ? `Next, ${TITLES[after].name.toLowerCase()}` : 'Send my application'}</Btn></footer>
        </form>
      </main>
    </div>
  );
}
type Part = { d: any; set: (d: any) => void };
const bind = (d: any, set: (d: any) => void) => (k: string) => ({ value: d[k] || '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set({ ...d, [k]: e.target.value }) });

const Personal = ({ d, set }: Part) => { const f = bind(d, set); return (
  <div className="dk-f2">
    <Field label="First name" autoComplete="given-name" {...f('first_name')} /><Field label="Last name" autoComplete="family-name" {...f('last_name')} />
    <Field label="Date of birth" type="date" max={new Date().toISOString().split('T')[0]} {...f('date_of_birth')} /><Field label="Nationality" placeholder="As in your passport" {...f('nationality')} />
    <Field label="Email" type="email" autoComplete="email" {...f('email')} /><Field label="Phone" type="tel" autoComplete="tel" placeholder="With the country code" {...f('phone')} />
    <Select label="Gender, if you want to say" {...f('gender')}><option value="">Not said</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="prefer_not_to_say">Rather not say</option></Select>
    <Field label="Passport number, if you have one" {...f('passport_number')} />
  </div>
); };
const Address = ({ d, set }: Part) => { const f = bind(d, set); return (
  <div className="dk-f2">
    <Field className="is-full" label="Street and number" autoComplete="street-address" {...f('street')} />
    <Field label="City" autoComplete="address-level2" {...f('city')} /><Field label="Postal code" autoComplete="postal-code" {...f('postal_code')} />
    <Field label="State or province, if there is one" autoComplete="address-level1" {...f('state')} /><Field label="Country" autoComplete="country-name" {...f('country')} />
  </div>
); };
const School = ({ d, set }: Part) => {
  const list: any[] = d.history || [];
  const put = (history: any[]) => set({ ...d, history });
  const add = () => put([...list, { institution: '', degree: '', grade: '', start_year: '', end_year: '' }]);
  return (
    <div className="dk-sch">
      {list.map((s, k) => { const f = bind(s, (v) => put(list.map((x, i) => (i === k ? v : x)))); return (
        <section key={k}><H2 right={<IconBtn n="trash" label="Remove this school" onClick={() => put(list.filter((_, i) => i !== k))} />}>{s.institution || `School ${k + 1}`}</H2>
          <div className="dk-f2">
            <Field className="is-full" label="School or university" {...f('institution')} /><Field label="Certificate or degree" placeholder="High school diploma" {...f('degree')} /><Field label="Grade" placeholder="85% or 3.8 of 4" {...f('grade')} />
            <Field label="From" type="month" {...f('start_year')} /><Field label="To" type="month" {...f('end_year')} />
          </div>
        </section>
      ); })}
      <Btn q={list.length > 0} onClick={add}>{list.length ? 'Add another school' : 'Add a school'}</Btn>
    </div>
  );
};
const Scores = ({ d, set }: Part) => { const f = bind(d, set); return (
  <div className="dk-f2">
    <Select label="English test" {...f('english_test_type')}><option value="">Choose one</option>{Object.entries(TESTS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
    <Field label="Total score" placeholder="6.5" disabled={d.english_test_type === 'none'} {...f('english_score')} />
    <Field label="SAT, if you took it" placeholder="Total score" {...f('sat_score')} /><Field label="GMAT or GRE, if you took it" placeholder="Total score" {...f('gmat_gre_score')} />
  </div>
); };
const PLACE = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];
const Programme = ({ d, set }: Part) => {
  const f = bind(d, set), list: string[] = Array.isArray(d.university_preferences) ? d.university_preferences : [];
  const put = (university_preferences: string[]) => set({ ...d, university_preferences });
  const others = list.map((u, k) => ({ u, k })).filter((x) => !uniOf(x.u));
  return (
    <>
      <div className="dk-f2">
        <Select label="Country" {...f('preferred_country')}><option value="">Choose one</option><option value="Italy">Italy</option>{COUNTRIES.filter((c) => c !== 'Italy').map((c) => <option key={c} value={c}>{c}</option>)}</Select>
        <Select label="Level" {...f('degree_level')}><option value="">Choose one</option>{Object.entries(LEVELS).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
        <Select label="Starting" {...f('intake')}><option value="">Choose one</option>{intakes(d.intake).map((id) => <option key={id} value={id}>{intakeName(id)}</option>)}</Select>
        <Field label="Subject" placeholder="Medicine and Surgery" {...f('major')} />
      </div>
      <H2 right={list.length ? `${list.length} of 5` : 'Up to five, if you have some in mind'}>Universities</H2>
      <div className="dk-uni" role="group" aria-label="Universities">
        {UNIS.map((u) => { const k = list.findIndex((x) => u.is.test(x)); return <button type="button" key={u.name} aria-pressed={k >= 0} disabled={k < 0 && list.length >= 5} onClick={() => put(k >= 0 ? list.filter((_, i) => i !== k) : [...list, u.name])}><img src={u.img} alt={u.name} />{k >= 0 && <em>{PLACE[k]}</em>}</button>; })}
        <button type="button" className="o" disabled={list.length >= 5} onClick={() => put([...list, ''])}>Another one</button>
      </div>
      {others.map(({ u, k }) => <div className="dk-oth" key={k}><Field label={`${PLACE[k]} choice`} placeholder="Name of the university" autoFocus={!u} value={u} onChange={(e) => put(list.map((x, i) => (i === k ? e.target.value : x)))} right={<IconBtn n="x" s={18} label="Remove" onClick={() => put(list.filter((_, i) => i !== k))} />} /></div>)}
    </>
  );
};

/** Everything the student wrote, on one page. */
export const Summary = ({ form, edit, staff }: { form: any; edit?: (step: string) => void; staff?: boolean }) => {
  const p = form.personal_info || {}, a = form.address_info || {}, h = form.academic_history?.history || [], t = form.test_scores || {}, g = form.program_info || {};
  const say = (v: any) => (typeof v === 'string' && v.includes('undefined') ? '' : v);
  const month = (v?: string) => (/^\d{4}-\d{2}$/.test(v || '') ? day(`${v}-01`, { month: 'short', year: 'numeric' }) : v);
  const parts: [string, string, [string, any][]][] = [
    ['program', 'Programme', [['Subject', g.major], ['Level', LEVELS[g.degree_level] || g.degree_level], ['Country', g.preferred_country], ['Starting', intakeName(g.intake)], ['Universities', Array.isArray(g.university_preferences) ? g.university_preferences.filter(Boolean).join(', ') : g.university_preferences]]],
    ['personal', staff ? 'Student' : 'You', [['Name', `${say(p.first_name) || ''} ${say(p.last_name) || ''}`.trim()], ['Born', p.date_of_birth && day(p.date_of_birth, { day: 'numeric', month: 'long', year: 'numeric' })], ['Nationality', p.nationality], ['Email', p.email], ['Phone', p.phone], ['Gender', p.gender && p.gender !== 'prefer_not_to_say' ? p.gender.replace(/^./, (c: string) => c.toUpperCase()) : ''], ['Passport', p.passport_number]]],
    ['address', 'Address', [['Street', a.street], ['City', [a.postal_code, a.city].filter(Boolean).join(' ')], ['State', a.state], ['Country', a.country]]],
    ...(h.length ? h : [{}]).map((s: any, k: number): [string, string, [string, any][]] => ['academic', h.length > 1 ? `School ${k + 1}` : 'School', [['Name', s.institution], ['Certificate', s.degree], ['Field', s.field_of_study], ['Years', [month(s.start_year), month(s.end_year)].filter(Boolean).join(' to ')], ['Grade', s.grade]]]),
    ['tests', 'Scores', [['English', [TESTS[t.english_test_type] || t.english_test_type, t.english_test_type !== 'none' && t.english_score].filter(Boolean).join(', ')], ['SAT', t.sat_score], ['GMAT or GRE', t.gmat_gre_score]]],
  ];
  return <div className="dk-sum">{parts.map(([id, title, rows], k) => { const some = rows.filter(([, v]) => say(v)); return <section key={k}><H2 right={edit && <Lk onClick={() => edit(id)}>Edit</Lk>}>{title}</H2>{some.length ? <dl>{some.map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{v}</dd></div>)}</dl> : <p className="dk-mut">Nothing here yet.</p>}</section>; })}</div>;
};

/* ---------- one application ---------- */

export function ApplyStatus({ app, docs, upload }: { app: any; docs: any[]; upload: ReactNode }) {
  const navigate = useNavigate();
  const g = app.application_data?.program_info || {};
  return (
    <Page>
      <Back to="/apply-university">Apply to university</Back>
      <H1 sub={[g.university_preferences?.find(Boolean), g.intake && intakeName(g.intake)].filter(Boolean).join(', ') || 'University not chosen yet'} right={<Btn q onClick={() => navigate(`/apply-university/apply/${app.id}`)}>Edit the form</Btn>}>{g.major || 'Your application'}</H1>
      <Track status={app.status} />
      <div className="dk-two dk-ast">
        <Summary form={app.application_data || {}} />
        <aside>
          {app.status === 'documents_required' && <div className="nd"><b>Your consultant needs a paper</b><p>The message says which one.</p>{upload}</div>}
          {app.status === 'rejected' && app.rejection_reason && <div className="nd"><b>Why it was not accepted</b><p>{app.rejection_reason}</p></div>}
          <H2 right={docs.length ? plural(docs.length, 'file') : undefined}>Papers</H2>
          {docs.length ? docs.map((d) => <Row key={d.id} title={paperName(d.document_type)} sub={d.file_name} />) : <p className="dk-mut">No papers yet.</p>}
          <Btn q wide onClick={() => navigate('/apply-university?tab=messages')}>Write to your consultant</Btn>
          <small className="dk-mut">Last change {day(app.updated_at, { day: 'numeric', month: 'long', year: 'numeric' })}</small>
        </aside>
      </div>
    </Page>
  );
}

/** The same application as the team sees it. */
export function StaffApplication(p: { app: any; docs: any[]; messages: any[]; text: string; setText: (t: string) => void; send: (t: string) => void; status: (s: string) => void; get: (d: any) => void; ask: (paper: string) => void }) {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false), [paper, setPaper] = useState('');
  const who = p.app.application_data?.personal_info || {};
  return (
    <Page>
      <Back onClick={() => navigate(-1)}>Back</Back>
      <H1 sub={<>Now: {tidy(p.app.status)}</>} right={<><Btn danger onClick={() => p.status('rejected')}>Reject</Btn><Btn onClick={() => p.status('accepted')}>Accept</Btn></>}>{`${who.first_name || ''} ${who.last_name || ''}`.trim() || 'Application'}</H1>
      <div className="dk-two dk-ast">
        <Summary staff form={p.app.application_data || {}} />
        <aside><H2>Papers</H2>{p.docs.length ? p.docs.map((d) => <Row key={d.id} title={paperName(d.document_type)} sub={d.file_name} right={<IconBtn n="dl" label="Download" onClick={() => p.get(d)} />} />) : <p className="dk-mut">No papers yet.</p>}</aside>
      </div>
      <section className="dk-sec"><H2>Messages</H2>
        <Messages staff loading={false} messages={p.messages} mine={(m) => m.is_from_consultant} text={p.text} setText={p.setText} send={() => p.send(p.text)} sending={false}
          quick={<><Btn q sm onClick={() => setAsking(true)}>Ask for a paper</Btn><Btn q sm onClick={() => p.send('We received your documents. Proceeding to review.')}>Say the papers arrived</Btn></>} />
      </section>
      <Modal open={asking} onClose={() => setAsking(false)} title="Which paper do you need?" w={460} foot={<><Btn q onClick={() => setAsking(false)}>Cancel</Btn><Btn disabled={!paper.trim()} onClick={() => { p.ask(paper.trim()); setAsking(false); setPaper(''); }}>Ask</Btn></>}><Field label="Paper" placeholder="Passport, transcript" autoFocus value={paper} onChange={(e) => setPaper(e.target.value)} /></Modal>
    </Page>
  );
}

export { tidy, Area };
