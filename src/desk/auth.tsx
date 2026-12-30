import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { Btn, cx, Field, Icon, Lk } from './kit';
import { SubjectIcon } from './SubjectIcon';
import { Code } from './account';
import './auth.css';

const Google = () => <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" /><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z" /><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" /></svg>;

/** A real question to answer before you even have an account. */
const TRY = {
  dna: { subject: 'Biology', ask: 'A DNA molecule is 20% adenine. How much of it is guanine?', options: ['20%', '30%', '40%', '60%'], right: 1, why: 'Adenine pairs with thymine, so together they make 40%. Guanine and cytosine share the other 60%.' },
  price: { subject: 'Mathematics', ask: 'A price goes up by 20%, then down by 20%. How does it end up?', options: ['The same', '4% lower', '4% higher', '2% lower'], right: 1, why: 'Multiply the two changes: 1.2 × 0.8 = 0.96. That’s 4% under the first price.' },
};
const Try = ({ q }: { q: (typeof TRY)[keyof typeof TRY] }) => {
  const [pick, setPick] = useState<number | null>(null);
  const done = pick !== null;
  return (
    <section className="dk-try" aria-label="A sample question">
      <header><SubjectIcon name={q.subject} s={34} /><p>{done ? (pick === q.right ? 'That’s right' : 'Not this time') : 'Try one while you’re here'}<small>{q.subject}</small></p></header>
      <h2>{q.ask}</h2>
      <div>{q.options.map((o, k) => <button key={o} type="button" disabled={done} className={cx(done && k === q.right && 'r', done && k === pick && k !== q.right && 'w')} onClick={() => setPick(k)}>{o}{done && (k === q.right || k === pick) && <Icon n={k === q.right ? 'ok' : 'x'} s={17} w={2.4} />}</button>)}</div>
      <p className="y" role="status">{done && q.why}</p>
    </section>
  );
};

/** The form on the left, Italy on the right. */
export const Split = ({ photo, line, ask, title, sub, children, foot }: { photo: 'window' | 'courtyard'; line?: string; ask?: keyof typeof TRY; title: ReactNode; sub: ReactNode; children?: ReactNode; foot?: ReactNode }) => (
  <div className="dk dk-au">
    <main className="l"><img src="/logo.webp" alt="ItaloStudy" /><div><h1>{title}</h1><p>{sub}</p>{children}</div><div className="f">{foot}</div></main>
    <aside className={cx('r', !!line && 'has-line')}><img src={`/desk/${photo}.webp`} srcSet={`/desk/${photo}-1200.webp 1200w, /desk/${photo}.webp 2048w`} sizes="58vw" alt="" />{line && <p className="s">{line}</p>}{ask && <Try q={TRY[ask]} />}</aside>
  </div>
);
export const Pass = ({ value, onChange, label = 'Password', ...rest }: { value: string; onChange: (v: string) => void; label?: string; note?: ReactNode; error?: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) => {
  const [show, setShow] = useState(false);
  return <Field label={label} {...rest} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} right={value ? <Lk style={{ marginRight: 10, fontSize: 15 }} onClick={(e) => { e.preventDefault(); setShow(!show); }}>{show ? 'Hide' : 'Show'}</Lk> : undefined} />;
};

interface FormProps {
  view: 'in' | 'up' | 'forgot' | 'reset' | 'new' | 'verify' | 'mfa'; go: (v: 'in' | 'up' | 'forgot') => void; busy: boolean; closed: boolean;
  name: string; setName: (v: string) => void; email: string; setEmail: (v: string) => void; password: string; setPassword: (v: string) => void; errors: { email?: string; password?: string };
  code: string; setCode: (v: string) => void; sentTo: string; onAgain?: () => void; onGoogle: () => void; onSubmit: (e: FormEvent) => void;
}
export function AuthForm(p: FormProps) {
  const [again, setAgain] = useState(false);
  const back = <Lk onClick={() => p.go('in')}>Back to sign in</Lk>;
  const email = <Field label="Email" type="email" placeholder="you@example.com" autoComplete="email" value={p.email} onChange={(e) => p.setEmail(e.target.value)} error={p.errors.email} />;
  const google = <><button type="button" className="dk-gg" disabled={p.busy} onClick={p.onGoogle}><Google />Continue with Google</button><p className="dk-orr">or use your email</p></>;
  const submit = (text: string, off?: boolean) => <Btn type="submit" lg wide busy={p.busy} disabled={off}>{text}</Btn>;

  if (p.view === 'mfa') return <Split photo="window" title="Enter your code" sub="Open your authenticator app and type the 6 digits." foot={back}><form onSubmit={p.onSubmit}><Code value={p.code} onChange={p.setCode} />{submit('Confirm', p.code.length < 6)}</form></Split>;
  if (p.view === 'verify' || p.view === 'reset') return (
    <Split key={p.view} photo={p.view === 'verify' ? 'courtyard' : 'window'} title="Check your email" sub={`We sent a 6-digit code to ${p.sentTo}.`} foot={<>{p.onAgain && (again ? 'New code sent. Check spam too. ' : <>Nothing there? <Lk disabled={p.busy} onClick={() => { p.onAgain!(); setAgain(true); }}>Send a new code</Lk></>)}<span style={{ display: 'block', marginTop: 6 }}><Lk onClick={() => p.go(p.view === 'verify' ? 'up' : 'forgot')}>Use a different email</Lk></span></>}>
      <form onSubmit={p.onSubmit}><Code value={p.code} onChange={p.setCode} />{submit('Confirm', p.code.length < 6)}</form>
    </Split>
  );
  if (p.view === 'new') return <Split photo="window" title="Choose a new password" sub="You’ll use it the next time you sign in."><form onSubmit={p.onSubmit}><Pass label="New password" placeholder="At least 6 characters" autoComplete="new-password" autoFocus value={p.password} onChange={p.setPassword} error={p.errors.password} /><div style={{ marginTop: 24 }}>{submit('Save password')}</div></form></Split>;
  if (p.view === 'forgot') return <Split photo="window" title="Forgot your password?" sub="We’ll send a 6-digit code to your email." foot={back}><form onSubmit={p.onSubmit} noValidate>{email}<div style={{ marginTop: 24 }}>{submit('Send a code')}</div></form></Split>;
  if (p.view === 'up') return (
    <Split photo="courtyard" line={'Study here,\nthen study there.'} ask="price" title="Create your account" sub="Free, with 5 practice questions every day." foot={<>Already have one? <Lk onClick={() => p.go('in')}>Sign in</Lk></>}>
      {p.closed ? <p>New accounts are paused right now. Please try again later.</p> : <>{google}
        <form onSubmit={p.onSubmit} noValidate>
          <Field label="Name" placeholder="Your name" autoComplete="name" value={p.name} onChange={(e) => p.setName(e.target.value)} />{email}
          <Pass placeholder="At least 6 characters" autoComplete="new-password" value={p.password} onChange={p.setPassword} error={p.errors.password} /><div style={{ marginTop: 24 }}>{submit('Create account')}</div>
        </form>
        <p className="t">By creating an account you agree to our <a href="https://italostudy.com/terms" target="_blank" rel="noreferrer">Terms</a> and <a href="https://italostudy.com/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</p></>}
    </Split>
  );
  return (
    <Split photo="window" line="From your first question to your first day in Italy." ask="dna" title="Welcome back" sub="Sign in to keep studying." foot={<>New here? <Lk onClick={() => p.go('up')}>Create an account</Lk></>}>
      {google}
      <form onSubmit={p.onSubmit} noValidate>{email}<div className="b"><Pass placeholder="Your password" autoComplete="current-password" value={p.password} onChange={p.setPassword} error={p.errors.password} /><Lk onClick={() => p.go('forgot')}>Forgot password?</Lk></div>
        <div style={{ marginTop: 26 }}>{submit('Sign in')}</div>
      </form>
    </Split>
  );
}
export const Closed = ({ deleted, onHome }: { deleted: boolean; onHome: () => void }) => (
  <Split photo="window" title={deleted ? 'This account was deleted' : 'This account is suspended'} sub={deleted ? 'An administrator removed it, so you can’t sign in with it any more.' : 'It broke our terms, or an administrator paused it.'} foot={<>Think this is a mistake? Write to <a href="mailto:info@italostudy.com" style={{ color: 'var(--ink)', fontWeight: 600 }}>info@italostudy.com</a></>}><Btn lg onClick={onHome}>Back to home</Btn></Split>
);
export const NewPassword = (p: { a: string; b: string; setA: (v: string) => void; setB: (v: string) => void; busy: boolean; onSubmit: (e: FormEvent) => void; onBack: () => void }) => (
  <Split photo="window" title="Choose a new password" sub="You’ll use it the next time you sign in." foot={<Lk onClick={p.onBack}>Back to sign in</Lk>}>
    <form onSubmit={p.onSubmit}><Pass label="New password" placeholder="At least 6 characters" autoComplete="new-password" value={p.a} onChange={p.setA} /><Pass label="Type it again" placeholder="The same password" autoComplete="new-password" value={p.b} onChange={p.setB} /><div style={{ marginTop: 24 }}><Btn type="submit" lg wide busy={p.busy}>Save password</Btn></div></form>
  </Split>
);
