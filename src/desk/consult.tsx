import { useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { Area, Avatar, Back, Btn, clock, cx, day, Empty, Field, H1, H2, Icon, IconBtn, Lk, Loading, Menu, MenuItem, Modal, Pills, plural, Row, Seg, Tag } from './kit';
import { intakeName, paperName, statusName, Summary, Track } from './apply';
import './consult.css';

export type StaffTab = 'applications' | 'messages' | 'offers';
export const nameOf = (app: any) => { const p = app?.application_data?.personal_info || {}; return `${p.first_name || ''} ${p.last_name || ''}`.trim() || 'Student'; };
const wants = (app: any) => { const g = app?.application_data?.program_info || {}; return [g.major || app?.target_degree || 'No subject yet', g.university_preferences?.find(Boolean)].filter(Boolean).join(', '); };
const ago = (d: string) => { const n = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `on ${day(d)}`; };

/** The consultant's side has its own top bar and no student menu. */
export function StaffFrame({ tab, setTab, children }: { tab?: StaffTab; setTab?: (t: StaffTab) => void; children: ReactNode }) {
  const navigate = useNavigate();
  const { profile, user, signOut } = useAuth() as any;
  const name = profile?.display_name || profile?.first_name || user?.email;
  const pick = setTab ?? ((t: StaffTab) => navigate(`/consultant/dashboard?tab=${t}`));
  return (
    <div className="dk dk-cs">
      <header>
        <button type="button" onClick={() => pick('applications')} aria-label="Applications"><img src="/logo.webp" alt="ItaloStudy" width={118} /></button>
        <Seg<StaffTab> label="Show" value={tab ?? 'applications'} onPick={pick} items={[{ id: 'applications', label: 'Applications' }, { id: 'messages', label: 'Messages' }, { id: 'offers', label: 'Offers' }]} />
        <Menu align="right" button={({ toggle, open }) => <button type="button" onClick={toggle} aria-expanded={open} aria-label="Your account"><Avatar src={profile?.avatar_url} name={name} s={38} /></button>}
          items={(close) => <><MenuItem icon="home" onClick={() => { close(); navigate('/dashboard'); }}>Student site</MenuItem><MenuItem icon="gear" onClick={() => { close(); navigate('/settings'); }}>Settings</MenuItem><MenuItem icon="out" onClick={() => { close(); signOut(); }}>Sign out</MenuItem></>} />
      </header>
      <main>{children}</main>
    </div>
  );
}

export function StaffHome(p: { mine: any[]; pool: any[]; loading: boolean; tab: StaffTab; setTab: (t: StaffTab) => void; take: (id: string) => void }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');
  const to = (a: any, page = '') => navigate(`/consultant/application/${a.id}${page}`);
  const pic = (a: any) => <Avatar src={a.profiles?.avatar_url} name={nameOf(a)} s={40} />;
  return (
    <StaffFrame tab={p.tab} setTab={p.setTab}>
      {p.loading && !p.mine.length && !p.pool.length ? <Loading /> : p.tab === 'applications' ? (
        <>
          <H1 sub={`${plural(p.mine.length, 'student')} with you, ${p.pool.length} waiting for someone.`}>Applications</H1>
          <div className="dk-cs2">
            <section><H2>Your students</H2>{p.mine.length ? p.mine.map((a) => <Row key={a.id} lead={pic(a)} title={nameOf(a)} sub={wants(a)} right={<><span className="dk-mut">{statusName[a.status] || a.status}</span><Icon n="go" s={18} w={2} /></>} onClick={() => to(a)} />) : <p className="dk-mut">Take someone from the list and they show up here.</p>}</section>
            <section><H2>New, not taken yet</H2>{p.pool.length ? p.pool.map((a) => <Row key={a.id} lead={pic(a)} title={nameOf(a)} sub={`${wants(a)}, sent ${ago(a.created_at)}`} right={<Btn q sm busy={busy === a.id} onClick={() => { setBusy(a.id); p.take(a.id); }}>Take</Btn>} />) : <p className="dk-mut">Nobody is waiting.</p>}</section>
          </div>
        </>
      ) : (
        <>
          <H1 sub={p.tab === 'messages' ? 'Open a student to read and answer.' : 'Open a student to send an offer, a letter or feedback.'}>{p.tab === 'messages' ? 'Messages' : 'Offers'}</H1>
          <div className="dk-csl">{p.mine.length ? p.mine.map((a) => <Row key={a.id} lead={pic(a)} title={nameOf(a)} sub={wants(a)} onClick={() => to(a, p.tab === 'messages' ? '?tab=messages' : '?tab=offer')} />) : <Empty title="No students yet" action={<Btn onClick={() => p.setTab('applications')}>See who is waiting</Btn>}>Take an application first.</Empty>}</div>
        </>
      )}
    </StaffFrame>
  );
}

export type StudentTab = 'application' | 'documents' | 'messages' | 'meetings' | 'offer';
export function StaffStudent({ app, tab, unread, children }: { app: any; tab: StudentTab; unread: number; children: ReactNode }) {
  const navigate = useNavigate();
  const at = `/consultant/application/${app.id}`, g = app.application_data?.program_info || {};
  const path: Record<StudentTab, string> = { application: at, documents: `${at}?tab=documents`, messages: `${at}?tab=messages`, meetings: `${at}?tab=meetings`, offer: `${at}?tab=offer` };
  return (
    <StaffFrame tab={tab === 'messages' ? 'messages' : tab === 'offer' ? 'offers' : 'applications'}>
      <Back to="/consultant/dashboard">Applications</Back>
      <H1 sub={[wants(app), g.intake && intakeName(g.intake)].filter(Boolean).join(', ')}>{nameOf(app)}</H1>
      <Seg<StudentTab> label="Show" value={tab} onPick={(t) => navigate(path[t])} items={[{ id: 'application', label: 'Application' }, { id: 'documents', label: 'Papers' }, { id: 'messages', label: <>Messages{unread > 0 && <span className="dk-ct">{unread}</span>}</> }, { id: 'meetings', label: 'Call' }, { id: 'offer', label: 'Offer' }]} />
      {children}
    </StaffFrame>
  );
}

const STATES = ['pending', 'under_review', 'documents_required', 'accepted', 'rejected'];
export function StaffOverview({ app, busy, set, rejecting, setRejecting, reason, setReason }: { app: any; busy: boolean; set: (s: string, why?: string) => void; rejecting: boolean; setRejecting: (v: boolean) => void; reason: string; setReason: (s: string) => void }) {
  return (
    <>
      <div className="dk-csb"><H2 right="The student sees this">Where it stands</H2><Pills label="Status" value={app.status} onPick={(s) => (s === 'rejected' ? setRejecting(true) : s !== app.status && set(s))} items={STATES.map((s) => ({ id: s, label: s === 'pending' ? 'Waiting' : statusName[s], disabled: busy }))} /><Track status={app.status} />{app.status === 'rejected' && app.rejection_reason && <p className="dk-mut">Your reason: {app.rejection_reason}</p>}</div>
      <Summary staff form={{ ...app.application_data, personal_info: { ...app.application_data?.personal_info, email: app.application_data?.personal_info?.email || app.profiles?.email } }} />
      <Modal open={rejecting} onClose={() => setRejecting(false)} title="Reject this application?" w={520} foot={<><Btn q onClick={() => setRejecting(false)}>Cancel</Btn><Btn danger busy={busy} disabled={!reason.trim()} onClick={() => set('rejected', reason)}>Reject</Btn></>}>
        <p style={{ marginBottom: 18 }}>The student reads your reason, so say what they could change.</p><Area label="Reason" rows={4} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </>
  );
}

export function StaffPapers({ docs, tasks, busy, get, remove, task, setTask, add }: { docs: any[]; tasks: any[]; busy: boolean; get: (d: any) => void; remove: (d: any) => void; task: { title: string; description: string }; setTask: (t: { title: string; description: string }) => void; add: () => void }) {
  const [gone, setGone] = useState<any>(null);
  return (
    <div className="dk-cs2 is-form">
      <section><H2 right={plural(docs.length, 'file')}>Uploaded</H2>
        {docs.length ? docs.map((d) => { const t = tasks.find((x) => x.id === d.document_type); return <Row key={d.id} title={paperName(d.document_type, t?.title)} sub={`${d.file_name}, ${day(d.created_at)} at ${clock(d.created_at)}`} right={<><Lk onClick={() => get(d)}>Open</Lk><IconBtn n="trash" label="Delete the file" onClick={() => setGone(d)} /></>} />; }) : <p className="dk-mut">The student has not uploaded anything yet.</p>}
        {tasks.length > 0 && <div className="dk-sec"><H2>You asked for</H2>{tasks.map((t) => { const n = docs.filter((d) => d.document_type === t.id).length; return <Row key={t.id} title={t.title} sub={t.description} right={t.status === 'resolved' || n ? <Tag tone="right">{n ? plural(n, 'file') : 'Done'}</Tag> : <Tag>Waiting</Tag>} />; })}</div>}
      </section>
      <form className="dk-csf" onSubmit={(e) => { e.preventDefault(); add(); }}><h2>Ask for a paper</h2><Field label="Paper" placeholder="A new scan of the passport" value={task.title} onChange={(e) => setTask({ ...task, title: e.target.value })} /><Area label="What should they know?" placeholder="Optional" rows={3} value={task.description} onChange={(e) => setTask({ ...task, description: e.target.value })} /><Btn type="submit" wide busy={busy} disabled={!task.title.trim()}>Ask the student</Btn></form>
      <Modal open={!!gone} onClose={() => setGone(null)} title="Delete this file?" w={440} foot={<><Btn q onClick={() => setGone(null)}>Keep it</Btn><Btn danger onClick={() => { remove(gone); setGone(null); }}>Delete</Btn></>}><p>{gone?.file_name} is removed for the student too.</p></Modal>
    </div>
  );
}

export function StaffCall({ app, link, time, info, set, busy, save, cancel }: { app: any; link: string; time: string; info: string; set: (k: 'link' | 'time' | 'info', v: string) => void; busy: boolean; save: () => void; cancel: () => void }) {
  const on = app.meeting_link && app.meeting_time;
  return (
    <div className="dk-cs2 is-form">
      <section>{on ? <div className="dk-mts is-1"><section><small>Planned call</small><h2>{day(app.meeting_time, { weekday: 'long', day: 'numeric', month: 'long' })}, {clock(app.meeting_time)}</h2>{app.meeting_info && <p>{app.meeting_info}</p>}<Btn white onClick={() => window.open(app.meeting_link, '_blank', 'noopener,noreferrer')}>Open the call</Btn></section></div> : <Empty title="No call planned">Pick a time and add the link. The student finds both on their page.</Empty>}</section>
      <form className="dk-csf" onSubmit={(e) => { e.preventDefault(); save(); }}><h2>{on ? 'Change the call' : 'Plan a call'}</h2><Field label="When" type="datetime-local" value={time} onChange={(e) => set('time', e.target.value)} note="In your time zone" /><Field label="Link" type="url" placeholder="Google Meet or Zoom link" value={link} onChange={(e) => set('link', e.target.value)} /><Field label="What is it about?" placeholder="Choosing programmes" value={info} onChange={(e) => set('info', e.target.value)} /><Btn type="submit" wide busy={busy}>{on ? 'Save the change' : 'Plan it'}</Btn>{app.meeting_link && <Btn q wide type="button" disabled={busy} onClick={cancel}>Cancel the call</Btn>}</form>
    </div>
  );
}

export interface NewOffer { title: string; message: string; file: File | null }
export function StaffOffer({ offers, loading, value, set, busy, send, get, remove }: { offers: any[]; loading?: boolean; value: NewOffer; set: (o: NewOffer) => void; busy: boolean; send: () => void; get: (o: any) => void; remove?: (id: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [gone, setGone] = useState<any>(null);
  return (
    <div className="dk-cs2 is-form">
      <section><H2>Sent</H2>{loading ? <Loading rows={2} /> : offers.length ? offers.map((o) => <Row key={o.id} title={o.title} sub={[day(o.created_at, { day: 'numeric', month: 'long', year: 'numeric' }), o.message].filter(Boolean).join('. ')} right={<>{o.file_path && <Lk onClick={() => get(o)}>Open the file</Lk>}{remove && <IconBtn n="trash" label="Delete" onClick={() => setGone(o)} />}</>} />) : <p className="dk-mut">Nothing sent yet.</p>}</section>
      <form className="dk-csf" onSubmit={(e) => { e.preventDefault(); send(); }}><h2>Send an offer or feedback</h2>
        <Field label="Title" placeholder="Admission letter" value={value.title} onChange={(e) => set({ ...value, title: e.target.value })} /><Area label="Message" placeholder="Optional" rows={4} value={value.message} onChange={(e) => set({ ...value, message: e.target.value })} />
        <div className="dk-field"><span>File</span><button type="button" className={cx('fi', value.file && 'on')} onClick={() => input.current?.click()}>{value.file?.name || 'Choose a PDF or picture'}<Icon n="clip" /></button><input ref={input} type="file" hidden aria-label="File" onChange={(e) => set({ ...value, file: e.target.files?.[0] || null })} /></div>
        <Btn type="submit" wide busy={busy} disabled={!value.title}>Send to the student</Btn>
      </form>
      <Modal open={!!gone} onClose={() => setGone(null)} title="Delete this one?" w={440} foot={<><Btn q onClick={() => setGone(null)}>Keep it</Btn><Btn danger onClick={() => { remove?.(gone.id); setGone(null); }}>Delete</Btn></>}><p>“{gone?.title}” disappears from the student’s page.</p></Modal>
    </div>
  );
}
