import { useState, type ReactNode } from 'react';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Avatar, Bar, Btn, Chips, Cta, Empty, Field, Icon, IconBtn, KV, LinkBtn, Loading, Message, Page, PageBar, Row, Ruler, Screen, Section, Sheet, Spin, Switch, Title } from './kit';

const day = (d: string | number | Date) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/* ---- settings ---- */
interface SettingsProps {
  name: string; username?: string; email?: string; avatar?: string; plan: string; secured: boolean; dark: boolean; onDark: () => void;
  onAccount: () => void; onSecurity: () => void; onBilling?: () => void; onHelp: () => void; onInvite: () => void; blocked: number; onUnblock: () => void; onPrivacy: () => void; onDelete: () => void; onSignOut: () => void; onBack: () => void;
  subjects: string[]; subject: string; setSubject: (s: string) => void; reset: 'all' | 'wrong' | null; setReset: (r: 'all' | 'wrong' | null) => void; onReset: () => void; resetting: boolean; children?: ReactNode;
}
export function Settings(p: SettingsProps) {
  const [open, setOpen] = useState<'reset' | 'blocked' | null>(null);
  const what = p.subject === 'all' ? 'every subject' : p.subject;
  return (
    <>
      <PageBar title="Settings" onBack={p.onBack} />
      <Page>
        <button type="button" className="au-row au-item" onClick={p.onAccount}><Avatar name={p.name} src={p.avatar} size={54} /><span className="au-row-t"><b>{p.name}</b><small>{p.email}</small></span><Icon n="go" s={18} /></button>
        <div className="au-list au-setg"><Row icon="user" title="Account" onClick={p.onAccount} /><Row icon="shield" title="Security" sub={p.secured ? 'Two-step login is on' : undefined} onClick={p.onSecurity} /><Row icon="card" title="Plan and billing" right={p.plan} plain={!p.onBilling} onClick={p.onBilling} /></div>
        <div className="au-list au-setg"><div className="au-row"><Icon n="moon" /><span className="au-row-t"><b>Dark mode</b></span><Switch on={p.dark} label="Dark mode" onChange={p.onDark} /></div></div>
        <div className="au-list au-setg">
          <Row icon="undo" title="Reset solved questions" onClick={() => setOpen('reset')} />
          <Row icon="share" title="Invite a friend" onClick={p.onInvite} />
          <Row icon="lock" title="Blocked people" right={p.blocked || 'Nobody'} plain={!p.blocked} onClick={p.blocked ? () => setOpen('blocked') : undefined} />
          <Row icon="q" title="Help and contact" onClick={p.onHelp} />
          <Row icon="file" title="Privacy policy" onClick={p.onPrivacy} />
          <Row icon="trash" title="Delete account" onClick={p.onDelete} />
        </div>
        <div className="au-list au-setg"><Row icon="out" title="Sign out" plain onClick={p.onSignOut} /></div>
      </Page>
      <Sheet open={open === 'reset'} onClose={() => { setOpen(null); p.setReset(null); }} title={p.reset ? (p.reset === 'all' ? `Reset ${what}?` : `Bring back wrong answers in ${what}?`) : 'Reset solved questions'}>
        {p.reset ? (
          <><p className="au-mut">{p.reset === 'all' ? 'Your answers are deleted, so you can solve these questions again. Your accuracy starts from zero.' : 'Questions you got wrong or skipped come back in practice.'}</p><div className="au-sheet-foot"><Btn danger={p.reset === 'all'} busy={p.resetting} onClick={p.onReset}>{p.reset === 'all' ? 'Reset' : 'Bring them back'}</Btn></div></>
        ) : (
          <><Chips label="Subject" items={['all', ...p.subjects].map((s) => ({ id: s, label: s === 'all' ? 'All subjects' : s }))} value={p.subject} onPick={p.setSubject} /><div className="au-acts"><button type="button" onClick={() => p.setReset('wrong')}><Icon n="undo" />Bring back wrong and skipped</button><button type="button" onClick={() => p.setReset('all')}><Icon n="trash" />Reset everything</button></div></>
        )}
      </Sheet>
      <Sheet open={open === 'blocked'} onClose={() => setOpen(null)} title={`${p.blocked} blocked`}><p className="au-mut">You don’t see their chat messages.</p><div className="au-sheet-foot"><Btn onClick={() => { p.onUnblock(); setOpen(null); }}>Unblock everyone</Btn></div></Sheet>
      {p.children}
    </>
  );
}
interface AccountProps {
  avatar?: string; uploading: boolean; onPhoto: () => void; name: string; setName: (v: string) => void; username: string; setUsername: (v: string) => void; email?: string;
  countries: { code: string; name: string; dial: string; len?: number }[]; country: string; setCountry: (c: any) => void; dial: string; phone: string; setPhone: (v: string) => void; onSave: () => void; saving: boolean; onBack: () => void; children?: ReactNode;
}
export const Account = (p: AccountProps) => (
  <>
    <PageBar title="Account" onBack={p.onBack} asks />
    <Page>
      <div className="au-row au-item"><Avatar name={p.name} src={p.avatar} size={72} /><LinkBtn onClick={p.onPhoto} disabled={p.uploading}>{p.uploading ? <Spin /> : 'Change photo'}</LinkBtn></div>
      <Field label="Name" value={p.name} autoComplete="name" onChange={(e) => p.setName(e.target.value)} />
      <Field label="Username" value={p.username} autoCapitalize="none" autoComplete="username" onChange={(e) => p.setUsername(e.target.value)} />
      <Field label="Phone" type="tel" inputMode="numeric" value={p.phone} onChange={(e) => p.setPhone(e.target.value)}
        left={<span className="au-ccode"><b>{p.dial}</b><Icon n="go" s={14} /><select aria-label="Country" value={p.country.toUpperCase()} onChange={(e) => p.setCountry(p.countries.find((c) => c.code.toUpperCase() === e.target.value))}>{p.countries.map((c) => <option key={c.code} value={c.code.toUpperCase()}>{c.name} {c.dial}</option>)}</select></span>} />
      <Field label="Email" value={p.email || ''} disabled readOnly />
      <div className="au-gap"><Btn busy={p.saving} onClick={p.onSave}>Save</Btn></div>
    </Page>
    {p.children}
  </>
);
interface SecurityProps {
  factors: any[]; onAdd: () => void; onVerify: (f: any) => void; onRemove: (id: string) => void; google: boolean; password: string; setPassword: (v: string) => void; again: string; setAgain: (v: string) => void; onSave: () => void; saving: boolean; onBack: () => void;
  open: boolean; onClose: () => void; qr?: string; secret?: string; code: string; setCode: (v: string) => void; onCode: () => void; checking: boolean;
}
export const Security = (p: SecurityProps) => (
  <>
    <PageBar title="Security" onBack={p.onBack} asks />
    <Page>
      <Section title="Two-step login">
        <p className="au-mut">After your password you also type a code from an authenticator app.</p>
        {p.factors.length ? <div className="au-lines">{p.factors.map((f) => <div className="au-row" key={f.id}><Icon n="phone" /><span className="au-row-t"><b>Authenticator app</b><small>{f.status === 'verified' ? 'On' : 'Not finished'}</small></span>{f.status !== 'verified' && <LinkBtn onClick={() => p.onVerify(f)}>Finish</LinkBtn>}<LinkBtn onClick={() => p.onRemove(f.id)}>Remove</LinkBtn></div>)}</div> : <div className="au-gap-s"><Btn soft onClick={p.onAdd}>Turn on</Btn></div>}
      </Section>
      <Section title="Password">
        {p.google ? <p className="au-mut">You log in with Google, so your password is managed there.</p> : <><Field label="New password" type="password" autoComplete="new-password" value={p.password} onChange={(e) => p.setPassword(e.target.value)} /><Field label="New password again" type="password" autoComplete="new-password" value={p.again} onChange={(e) => p.setAgain(e.target.value)} error={p.again && p.again !== p.password ? 'The passwords are different.' : undefined} /><div className="au-gap-s"><Btn busy={p.saving} disabled={!p.password} onClick={p.onSave}>Change password</Btn></div></>}
      </Section>
    </Page>
    <Sheet open={p.open} onClose={p.onClose} title="Two-step login">
      {p.qr && <><p className="au-mut">Scan this with your authenticator app, or type the key into it.</p><img className="au-qr" src={p.qr} alt="Code for your authenticator app" />{p.secret && <button type="button" className="au-ref" onClick={() => navigator.clipboard.writeText(p.secret!)}>{p.secret}. Copy</button>}</>}
      <Field label="6 digit code from the app" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={p.code} onChange={(e) => p.setCode(e.target.value.replace(/\D/g, ''))} />
      <div className="au-sheet-foot"><Btn busy={p.checking} disabled={p.code.length !== 6} onClick={p.onCode}>Confirm</Btn></div>
    </Sheet>
  </>
);

/* ---- plan and billing ---- */
interface BillingProps { plan: string; until: string; free: boolean; email?: string; phone: string; list: { id: string; name: string; date: string; price: string; onGet: () => void }[]; page: number; pages: number; setPage: (n: number) => void; onChange: () => void; onCancel: () => void; onSecurity: () => void; onAccount: () => void; onBack: () => void }
export const Billing = (p: BillingProps) => (
  <>
    <PageBar title="Plan and billing" onBack={p.onBack} />
    <Page>
      <Title sub={p.until}>{p.plan}</Title>
      {PURCHASES_ENABLED && <div className={p.free ? '' : 'au-pair'}>{!p.free && <Btn soft onClick={p.onCancel}>Cancel plan</Btn>}<Btn onClick={p.onChange}>{p.free ? 'See plans' : 'Change plan'}</Btn></div>}
      <Section title="Payments">
        {p.list.length ? <div className="au-lines">{p.list.map((t) => <div className="au-row" key={t.id}><span className="au-row-t"><b>{t.name}</b><small>{t.date}</small></span><strong>{t.price}</strong><IconBtn n="down" label={`Invoice for ${t.name}, ${t.date}`} onClick={t.onGet} /></div>)}</div> : <p className="au-mut">No payments yet.</p>}
        {p.pages > 1 && <div className="au-pager"><Btn soft small disabled={p.page === 1} onClick={() => p.setPage(p.page - 1)}>Newer</Btn><span>{p.page} of {p.pages}</span><Btn soft small disabled={p.page === p.pages} onClick={() => p.setPage(p.page + 1)}>Older</Btn></div>}
      </Section>
      <Section title="Contact"><KV k="Email" v={p.email} /><KV k="Phone" v={p.phone} /><div className="au-links"><LinkBtn onClick={p.onAccount}>Change phone</LinkBtn><LinkBtn onClick={p.onSecurity}>Change password</LinkBtn></div></Section>
    </Page>
  </>
);

/* ---- profile ---- */
/* ---- university admission ---- */
const APP_STATUS: Record<string, string> = { draft: 'Not sent yet', submitted: 'Sent', pending: 'Received', processing: 'Being checked', under_review: 'Being checked', documents_required: 'Documents needed', accepted: 'Accepted', approved: 'Accepted', rejected: 'Not accepted' };
export const appStatus = (s?: string) => APP_STATUS[s || 'pending'] || (s || '').replace(/_/g, ' ');
type AdmissionTab = 'applications' | 'messages' | 'offers' | 'meetings';
interface AdmissionProps { tab: AdmissionTab; setTab: (t: AdmissionTab) => void; unread: number; apps: any[]; offers: any[]; onApp: (a: any) => void; onNew: () => void; starting: boolean; onMeeting: (url: string) => void; chat: ReactNode; onBack: () => void }
export function Admission(p: AdmissionProps) {
  const meetings = p.apps.filter((a) => a.meeting_link);
  return (
    <>
      <PageBar title="University admission" onBack={p.onBack} />
      <Page>
        <div className="au-gap-s"><Chips scroll label="Show" items={[{ id: 'applications', label: 'Applications' }, { id: 'messages', label: p.unread ? `Chat ${p.unread}` : 'Chat' }, { id: 'offers', label: p.offers.length ? `Offers ${p.offers.length}` : 'Offers' }, { id: 'meetings', label: meetings.length ? `Meetings ${meetings.length}` : 'Meetings' }]} value={p.tab} onPick={p.setTab} /></div>
        {p.tab === 'applications' && <>{p.apps.length ? <div className="au-list is-tall au-below">{p.apps.map((a) => { const i = a.application_data?.program_info || {}; return <Row key={a.id} icon="cap" title={i.major || 'Course not chosen yet'} sub={[i.preferred_country, i.degree_level].filter(Boolean).join(', ') || `Started ${day(a.created_at)}`} right={appStatus(a.status)} onClick={() => p.onApp(a)} />; })}</div> : <Empty icon="cap" title="No application yet">An adviser helps you choose a university and checks your documents.</Empty>}{p.apps.length < 2 && <div className="au-gap-s"><Btn busy={p.starting} onClick={p.onNew}>{p.apps.length ? 'Start another application' : 'Start an application'}</Btn></div>}</>}
        {p.tab === 'messages' && (p.apps.length ? p.chat : <Empty icon="chat" title="No chat yet">Start an application first. Then you can write to your adviser here.</Empty>)}
        {p.tab === 'offers' && (p.offers.length ? <div className="au-lines au-below">{p.offers.map((o) => <div className="au-topic" key={o.id}><b>{o.title || 'University offer'}</b><p>{o.content}</p></div>)}</div> : <Empty icon="mail" title="No offers yet">Offers from universities appear here.</Empty>)}
        {p.tab === 'meetings' && (meetings.length ? <div className="au-list is-tall au-below">{meetings.map((a) => <Row key={a.id} icon="cal" title="Meeting with your adviser" sub="On Zoom" right="Join" onClick={() => p.onMeeting(a.meeting_link)} />)}</div> : <Empty icon="cal" title="No meetings planned">Your adviser adds the link here.</Empty>)}
      </Page>
    </>
  );
}
interface StatusProps { status: string; updated: string; docs: { id: string; document_type: string; file_name: string }[]; upload?: ReactNode; review: ReactNode; onEdit: () => void; onBack: () => void }
export const ApplicationStatus = (p: StatusProps) => (
  <>
    <PageBar title="Application" onBack={p.onBack} asks />
    <Page>
      <Title sub={`Updated on ${day(p.updated)}`}>{appStatus(p.status)}</Title>
      {p.upload && <Section title="Send the missing documents">{p.upload}</Section>}
      <Section title="Documents">{p.docs.length ? <div className="au-lines">{p.docs.map((d) => <Row key={d.id} icon="file" title={d.file_name} sub={d.document_type.replace(/_/g, ' ')} />)}</div> : <p className="au-mut">No documents sent yet.</p>}</Section>
      <Section title="What you sent" right={<LinkBtn onClick={p.onEdit}>Edit</LinkBtn>}>{p.review}</Section>
    </Page>
  </>
);
interface AdviserProps { list: { id: string; message: string; created_at: string }[]; mine: (m: any) => boolean; loading: boolean; value: string; setValue: (v: string) => void; onSend: (e?: any) => void; sending: boolean; listRef: React.RefObject<HTMLDivElement> }
export const AdviserChat = (p: AdviserProps) => (
  <div className="au-adviser">
    <div ref={p.listRef}>{p.loading ? <div className="au-load"><Spin /></div> : p.list.length ? p.list.map((m) => <div key={m.id} className={`au-m ${p.mine(m) ? 'is-mine' : ''}`}><div><p>{m.message}</p><em>{new Date(m.created_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</em></div></div>) : <p className="au-mut au-chat-0">Write to your adviser here. Answers come in this chat.</p>}</div>
    <form className="au-say" onSubmit={p.onSend}><input value={p.value} onChange={(e) => p.setValue(e.target.value)} placeholder="Message" aria-label="Message" disabled={p.sending} /><button type="submit" className="au-ib" aria-label="Send" disabled={!p.value.trim() || p.sending}><Icon n="send" /></button></form>
  </div>
);
/** A part of the app that needs a paid plan. */
export const NeedsPlan = ({ title, children, onPlans, onBack }: { title: string; children: ReactNode; onPlans: () => void; onBack: () => void }) => (
  <><PageBar onBack={onBack} /><Page><Empty icon="lock" title={title} action={PURCHASES_ENABLED ? <Btn onClick={onPlans}>See plans</Btn> : undefined}>{PURCHASES_ENABLED ? children : 'It isn’t in the plan on your account.'}</Empty></Page></>
);

/* ---- the application form ---- */
const FORM = ['About you', 'Your address', 'Your studies', 'Test results', 'Course', 'Check and send'];
export const ApplicationForm = (p: { at: number; saving: boolean; onBack: () => void; onPrev: () => void; onNext: () => void; children: ReactNode }) => (
  <Screen key={p.at} bar={<Bar title={`Step ${p.at + 1} of ${FORM.length}`} onBack={p.onBack} asks><span role="status">{p.saving ? 'Saving' : 'Saved'}</span></Bar>}
    foot={<Cta two={p.at > 0}>{p.at > 0 && <Btn soft onClick={p.onPrev}>Back</Btn>}<Btn onClick={p.onNext}>{p.at === FORM.length - 1 ? 'Send application' : 'Continue'}</Btn></Cta>}>
    <div className="au-pg"><Ruler n={36} at={Math.round(((p.at + 1) / FORM.length) * 36)} tall={18} /><div className="au-gap"><Title>{FORM[p.at]}</Title></div><div className="au-old">{p.children}</div></div>
  </Screen>
);
export const Profile = (p: { state: 'loading' | 'missing' | 'ready'; name?: string; username?: string; avatar?: string; since?: string; onBack: () => void; children?: ReactNode }) => (p.state === 'missing'
  ? <Message icon="user" title="We can’t find this student" bar={<Bar onBack={p.onBack} />}>The profile may have been removed.</Message>
  : <Screen bar={<Bar onBack={p.onBack} />}>{p.state === 'loading' ? <Loading /> : <><div className="au-pg au-me"><Avatar name={p.name} src={p.avatar} size={88} /><h1>{p.name}</h1><p>@{p.username}{p.since && `, joined ${new Date(p.since).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`}</p></div>{p.children}</>}</Screen>);
export const WaitScreen = ({ onBack }: { onBack: () => void }) => <Screen bar={<Bar onBack={onBack} />}><Loading /></Screen>;
