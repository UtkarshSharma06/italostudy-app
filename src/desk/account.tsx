import { useEffect, useState, type ReactNode } from 'react';
import { countries } from '@/lib/countries';
import { usePlus } from './courses';
import { Avatar, Back, Btn, day, Empty, Field, H1, H2, Icon, Lk, Modal, Page, Pills, plural, Row, Spin, Tag, Toggle } from './kit';
import './account.css';

/** Six boxes for a code that comes by email or from an authenticator app. */
export const Code = ({ value, onChange, onDone, label = '6-digit code' }: { value: string; onChange: (v: string) => void; onDone?: () => void; label?: string }) => (
  <div className="dk-6">{Array.from({ length: 6 }, (_, k) => <i key={k} className={k === Math.min(value.length, 5) && value.length < 6 ? 'n' : ''}>{value[k] || ''}</i>)}
    <input autoFocus inputMode="numeric" autoComplete="one-time-code" aria-label={label} maxLength={6} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(e) => { if (e.key === 'Enter' && value.length === 6) onDone?.(); }} />
  </div>
);

/* ---------- plan and billing ---------- */

interface Bill { id: string; what: string; date: string; amount: string; free?: boolean; onInvoice: () => void }
interface BillingProps { loading: boolean; plan: string; free: boolean; plus: boolean; until?: string | null; onChange: () => void; bills: Bill[] }
export function Billing(p: BillingProps) {
  const up = usePlus();
  const [n, setN] = useState(10);
  return (
    <Page>
      <Back to="/settings">Settings</Back>
      <H1>Plan and billing</H1>
      <div className="dk-yp">
        <div><p className="dk-mut">Your plan</p><h2>{p.free ? "Free" : p.plan}</h2>
          <p>{p.free ? '5 practice questions a day.' : `${p.until ? `Yours until ${day(p.until, { day: 'numeric', month: 'long', year: 'numeric' })}.` : ''}`}</p>
          <div className="bs">{!p.plus && <Btn onClick={p.onChange}>{p.free ? 'See plans' : 'Change plan'}</Btn>}</div>
        </div>
        {up && !p.plus && <div className="dk-plus"><h3>Global Plus</h3><p>All courses{up.books ? `, ${plural(up.books, 'book and mock pack', 'books and mock packs')}` : ''} and everything in Global for one year.</p><Btn white onClick={up.open}>{p.free ? `Get it for ${up.price}` : `Switch for ${up.price}`}</Btn></div>}
      </div>
      <section style={{ marginTop: 44 }}><H2>Payments</H2>
        {p.loading ? <div style={{ padding: '24px 0' }}><Spin /></div> : p.bills.length ? (
          <table className="dk-tbl"><thead><tr><th>Date</th><th>What</th><th>Amount</th><th>Status</th><th /></tr></thead><tbody>
            {p.bills.slice(0, n).map((b) => <tr key={b.id}><td>{day(b.date, { day: 'numeric', month: 'long', year: 'numeric' })}</td><td><b>{b.what}</b></td><td className="dk-num">{b.amount}</td><td className="dk-mut">{b.free ? 'Free' : 'Paid'}</td><td className="n"><Lk onClick={b.onInvoice}>Invoice</Lk></td></tr>)}
          </tbody></table>
        ) : <p className="dk-mut" style={{ paddingTop: 12 }}>No payments yet. Invoices for plans, courses and books show up here.</p>}
        {p.bills.length > n && <div style={{ marginTop: 20 }}><Btn q sm onClick={() => setN(n + 10)}>Show older payments</Btn></div>}
      </section>
    </Page>
  );
}

/* ---------- settings ---------- */

export type Part = 'main' | 'profile' | 'security' | 'subscription' | 'consultant' | 'mfa' | 'language';
interface SettingsProps {
  part: Part; go: (p: Part) => void; name: string; username: string; avatar?: string | null; exam?: string; since?: string | null; planLine: string; onBilling: () => void;
  google: boolean; mfaOn: boolean; consultant: boolean; onPhoto: () => void; uploading: boolean; onCopyEmail: () => void; onLeave: () => void;
  subjects: string[]; subject: string; setSubject: (s: string) => void; asking: 'all' | 'wrong' | null; ask: (v: 'all' | 'wrong' | null) => void; refill: () => void; refilling: boolean;
  form: ReactNode;
}
const TITLE: Record<Part, [string, string?]> = { main: ['Settings'], profile: ['Personal details'], security: ['Password'], mfa: ['Two-step sign-in', 'A code from your phone, on top of your password.'], consultant: ['Consultant account', 'For consultants who work with ItaloStudy.'], subscription: ['Plan'], language: ['Language'] };
export function Settings(p: SettingsProps) {
  if (p.part !== 'main') return (
    <Page><Back onClick={() => p.go('main')}>Settings</Back><H1 sub={p.part === 'security' && !p.google ? 'Use at least 6 characters.' : TITLE[p.part][1]}>{TITLE[p.part][0]}</H1>{p.form}</Page>
  );
  const what = p.subject === 'all' ? 'all subjects' : p.subject;
  return (
    <Page>
      <div className="dk-prof">
        <button type="button" className="dk-pic" aria-label="Change your photo" aria-busy={p.uploading || undefined} onClick={p.onPhoto}><Avatar src={p.avatar} name={p.name || p.username} s={88} /><span>{p.uploading ? <Spin /> : 'Change'}</span></button>
        <div><h1>{p.name || p.username || 'Your account'}</h1><p>{[p.username && `@${p.username}`, p.exam && `studying for ${p.exam}${p.since ? ` since ${day(p.since, { month: 'long', year: 'numeric' })}` : ''}`].filter(Boolean).join(', ')}</p></div>
        <Btn q onClick={() => p.go('profile')}>Edit profile</Btn>
      </div>
      <div className="dk-s2">
        <section><H2>Account</H2>
          <Row title="Personal details" sub="Name, username, phone, country" onClick={() => p.go('profile')} />
          <Row title="Password" sub={p.google ? 'You sign in with Google' : 'Choose a new one'} onClick={() => p.go('security')} />
          <Row title="Two-step sign-in" sub="Asks for a code when you sign in" onClick={() => p.go('mfa')} right={<span className={p.mfaOn ? 'dk-right' : 'dk-mut'}>{p.mfaOn ? 'On' : 'Off'}</span>} />
          <Row title="Plan and billing" sub={p.planLine} onClick={p.onBilling} />
          {!p.consultant && <Row title="Consultant account" sub="Enter an activation code" onClick={() => p.go('consultant')} />}
        </section>
        <div>
          <section><H2>Practice questions</H2><p className="dk-mut" style={{ margin: '6px 0 16px' }}>Solved questions don’t come back until you refill them.</p>
            <Pills label="Subject" items={[{ id: 'all', label: 'All subjects' }, ...p.subjects.map((s) => ({ id: s, label: s }))]} value={p.subject} onPick={(s) => p.setSubject(String(s))} />
            <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}><Btn q onClick={() => p.ask('wrong')}>Refill wrong and skipped</Btn><Btn q onClick={() => p.ask('all')}>Refill all</Btn></div>
          </section>
          <section><H2>Help</H2>
            <Row title="Email us" sub="info@italostudy.com" right={<><Lk style={{ marginRight: 18 }} onClick={p.onCopyEmail}>Copy</Lk><a className="dk-lk" href="mailto:info@italostudy.com">Write</a></>} />
            <Row title="Privacy and terms" sub="What we keep and why" onClick={() => window.open('https://italostudy.com/privacy', '_blank', 'noopener')} />
            <button type="button" className="dk-out" onClick={p.onLeave}>Sign out</button>
          </section>
        </div>
      </div>
      <Modal open={Boolean(p.asking)} onClose={() => p.ask(null)} title={p.asking === 'all' ? 'Refill all questions?' : 'Refill wrong and skipped?'} foot={<><Btn busy={p.refilling} onClick={p.refill}>Refill</Btn><Btn q onClick={() => p.ask(null)}>Not now</Btn></>}>
        <p>{p.asking === 'all' ? `Every question you solved in ${what} comes back, and your answers to them are cleared from your progress.` : `The ones you got wrong or skipped in ${what} go back into practice.`}</p>
      </Modal>
    </Page>
  );
}

interface DetailsProps { name: string; setName: (v: string) => void; username: string; setUsername: (v: string) => void; email?: string; dial: string; code: string; pickCountry: (c: (typeof countries)[number]) => void; phone: string; setPhone: (v: string) => void; busy: boolean; onSave: () => void }
export const Details = (p: DetailsProps) => (
  <form className="dk-form" onSubmit={(e) => { e.preventDefault(); p.onSave(); }}>
    <div className="f2"><Field label="Name" value={p.name} autoComplete="name" onChange={(e) => p.setName(e.target.value)} /><Field label="Username" value={p.username} autoComplete="username" onChange={(e) => p.setUsername(e.target.value)} /></div>
    <div className="dk-field"><span>Phone</span><div className="dk-tel">
      <span className="dk-in is-select"><select aria-label="Country code" value={p.code.toUpperCase()} onChange={(e) => { const c = countries.find((x) => x.code === e.target.value); if (c) p.pickCountry(c); }}>{countries.map((c) => <option key={c.code} value={c.code} label={`${c.name} ${c.dial}`}>{c.dial}</option>)}</select><Icon n="down2" /></span>
      <span className="dk-in"><input aria-label="Phone number" inputMode="tel" value={p.phone} onChange={(e) => p.setPhone(e.target.value)} placeholder="333 000 0000" /></span>
    </div></div>
    <Field label="Email" value={p.email || ''} disabled note="To change it, write to info@italostudy.com." />
    <Btn type="submit" busy={p.busy}>Save</Btn>
  </form>
);
export const Password = (p: { google: boolean; a: string; setA: (v: string) => void; b: string; setB: (v: string) => void; busy: boolean; onSave: () => void }) => p.google ? <p style={{ fontSize: 17, maxWidth: 560 }}>You sign in with Google, so there’s no password to change here. You can change it in your Google account.</p> : (
  <form className="dk-form" onSubmit={(e) => { e.preventDefault(); p.onSave(); }}>
    <Field label="New password" type="password" autoComplete="new-password" value={p.a} onChange={(e) => p.setA(e.target.value)} />
    <Field label="New password again" type="password" autoComplete="new-password" value={p.b} onChange={(e) => p.setB(e.target.value)} error={p.b && p.a !== p.b ? 'The two passwords are different.' : undefined} />
    <Btn type="submit" busy={p.busy} disabled={!p.a || p.a !== p.b}>Change password</Btn>
  </form>
);
interface TwoStepProps { factors: any[]; on: boolean; start: () => void; finish: (f: any) => void; remove: (id: string) => void; open: boolean; close: () => void; data: any; code: string; setCode: (v: string) => void; verify: () => void; busy: boolean; removing: boolean }
export function TwoStep(p: TwoStepProps) {
  const [gone, setGone] = useState<any>(null);
  useEffect(() => { if (p.open) setGone(null); }, [p.open]);
  return (
    <div style={{ maxWidth: 680 }}>
      {p.factors.length ? p.factors.map((f) => <Row key={f.id} title={f.friendly_name || 'Authenticator app'} sub={f.status === 'verified' ? 'Working' : 'Not finished yet'} right={<>{f.status !== 'verified' && <Lk onClick={() => p.finish(f)}>Finish</Lk>}<Lk style={{ color: 'var(--w)', marginLeft: 18 }} onClick={() => (f.status === 'verified' ? setGone(f) : p.remove(f.id))}>Remove</Lk></>} />) : (
        <><p style={{ fontSize: 17, lineHeight: '26px' }}>You need an app like Google Authenticator or Authy on your phone. It shows a new code every 30 seconds, and we ask for one when you sign in.</p></>
      )}
      {!p.on && <div style={{ marginTop: 24 }}><Btn onClick={p.start}>Turn on</Btn></div>}
      <p className="dk-mut" style={{ marginTop: 24 }}>If a code is refused, set your phone’s clock to automatic.</p>
      <Modal open={p.open} onClose={p.close} title={p.removing ? 'Enter a code first' : 'Scan this with your app'} foot={<Btn busy={p.busy} disabled={p.code.length !== 6} onClick={p.verify}>{p.removing ? 'Turn off' : 'Turn on'}</Btn>}>
        {p.data?.totp?.qr_code ? <div style={{ display: 'grid', placeItems: 'center', margin: '4px 0 20px' }}><img src={p.data.totp.qr_code} alt="Code to scan with your authenticator app" width={200} height={200} style={{ background: '#fff', borderRadius: 16, padding: 8 }} />{p.data.totp.secret && <small style={{ marginTop: 10, wordBreak: 'break-all' }}>Or type this key: {p.data.totp.secret}</small>}</div>
          : p.data ? !p.removing && <p style={{ marginBottom: 16 }}>If you never scanned the picture, close this, remove the app from the list and start again.</p> : <div style={{ display: 'grid', placeItems: 'center', height: 200 }}><Spin s={28} /></div>}
        <p style={{ marginBottom: 12 }}>Then type the 6 digits it shows.</p>
        <Code value={p.code} onChange={p.setCode} onDone={p.verify} />
      </Modal>
      <Modal open={Boolean(gone)} onClose={() => setGone(null)} title="Turn off two-step sign-in?" foot={<><Btn danger onClick={() => { p.remove(gone.id); setGone(null); }}>Turn off</Btn><Btn q onClick={() => setGone(null)}>Keep it</Btn></>}><p>Your account will only be protected by your password.</p></Modal>
    </div>
  );
}
export const ConsultantCode = (p: { value: string; onChange: (v: string) => void; busy: boolean; onSave: () => void }) => (
  <form className="dk-form" onSubmit={(e) => { e.preventDefault(); p.onSave(); }}><Field label="Activation code" placeholder="XXXX-XXXX" autoComplete="off" value={p.value} onChange={(e) => p.onChange(e.target.value)} note="We send you this code when you join the team." /><Btn type="submit" busy={p.busy} disabled={!p.value}>Activate</Btn></form>
);

/* ---------- another student ---------- */

export const StudentPage = ({ state, name, avatar, since, onBack, onPractice, children }: { state: 'loading' | 'ready' | 'missing'; name?: string; avatar?: string | null; since?: string; onBack: () => void; onPractice: () => void; children: ReactNode }) => (
  <><Page><Back onClick={onBack}>Back</Back>
    {state === 'missing' ? <Empty title="We couldn’t find this student" action={<Btn onClick={onBack}>Go back</Btn>}>The profile may have been removed.</Empty> : (
      <div className="dk-stu"><Avatar src={avatar} name={name} s={112} /><h1>{state === 'loading' ? ' ' : name}</h1><p>{since && `Preparing with ItaloStudy since ${day(since, { month: 'long', year: 'numeric' })}`}</p><Btn lg onClick={onPractice}>Practise to catch up</Btn></div>
    )}
  </Page>{state === 'ready' && children}</>
);
