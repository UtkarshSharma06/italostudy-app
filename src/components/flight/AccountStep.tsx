import { ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { checkIpStatus } from '@/lib/ipStatus';
import { IS_NATIVE_APP } from '@/lib/nativeApp';
import { cloud } from './art';
import { nameOk } from './flightPlan';
import { Art, BoardingPass, Cell, Cta, Title } from './parts';

const GoogleMark = () => (
  <i><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg></i>
);

const Policy = ({ page, children }: { page: string; children: ReactNode }) => {
  const url = `https://italostudy.com/${page}`;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (IS_NATIVE_APP) { e.preventDefault(); Browser.open({ url }); } }}>{children}</a>
  );
};

interface Props {
  name: string;
  onName: (name: string) => void;
  pass: { to: string; when: string; exam: string; daily: string; focus: string };
  topBar: ReactNode;
  track: (event: string, props?: Record<string, unknown>) => void;
}

/**
 * Screen 11: puts a name on the pass, then creates the account with Google or email.
 * Once signed in, the parent route moves the student on by itself.
 */
export default function AccountStep({ name, onName, pass, topBar, track }: Props) {
  const { signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'choose' | 'email' | 'code'>('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<ReactNode>('');
  const [nameError, setNameError] = useState(false);
  const [closed, setClosed] = useState(false);
  const [resent, setResent] = useState(false);

  useEffect(() => {
    supabase.from('system_settings').select('value').eq('key', 'allow_registrations').maybeSingle().then(({ data }) => {
      if (data && data.value === false) setClosed(true);
    });
  }, []);

  const needName = () => {
    if (nameOk(name)) return false;
    setNameError(true);
    document.getElementById('fl-name')?.focus();
    return true;
  };
  const haveAccount = <>You already have an account with this email. <Link to="/auth" className="underline">Log in instead</Link></>;

  const google = async () => {
    if (needName()) return;
    setBusy('google');
    setError('');
    track('sign_up_start', { method: 'google' });
    const { error: err } = await signInWithGoogle();
    if (err) setError(err.message);
    // The browser is leaving for Google. In the app it stays open behind the login tab.
    if (err || IS_NATIVE_APP) setBusy('');
  };

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Check your email address.');
    if (password.length < 6) return setError('Use at least 6 characters for your password.');
    setBusy('email');
    setError('');
    try {
      const { isBanned, ip, country } = await checkIpStatus();
      if (isBanned) return navigate('/auth?banned=true', { replace: true });
      const { data, error: err } = await signUp(email.trim(), password, name.trim());
      if (err) return setError(/already registered/i.test(err.message) ? haveAccount : err.message);
      // Supabase answers "success" with no identities when the email is already taken.
      if (data?.user && data.user.identities?.length === 0) return setError(haveAccount);
      track('sign_up', { method: 'email' });
      if (data?.session) {
        if (ip) await (supabase as any).from('profiles').update({ last_ip: ip, country }).eq('id', data.session.user.id);
      } else {
        setMode('code');
      }
    } finally {
      setBusy('');
    }
  };

  const confirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setError('Enter the 6 digits from the email.');
    setBusy('code');
    setError('');
    const { error: err } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'signup' });
    setBusy('');
    if (err) setError('That code didn’t work. Check it, or ask for a new one.');
  };

  const resend = async () => {
    setError('');
    const { error: err } = await supabase.auth.resend({ type: 'signup', email: email.trim() });
    if (err) setError(err.message);
    else setResent(true);
  };

  const problem = error && <p className="fl-err" role="alert">{error}</p>;
  const sky = <Art svg={cloud(300, 590, 0.8) + cloud(-40, 540, 0.7, '#fff', 0.7)} />;
  const back = (to: 'choose' | 'email') => () => { setError(''); setMode(to); };

  if (mode === 'code') {
    return (
      <>
        {sky}{topBar}
        <form className="fl-form contents" onSubmit={confirmCode}>
          <div className="fl-body">
            <Title sub={<>We sent a 6-digit code to <b>{email.trim()}</b>. It can take a minute, so check spam too.</>}>Check your inbox</Title>
            <label className="fl-label" htmlFor="fl-code" style={{ marginTop: 24 }}>Code</label>
            <input id="fl-code" className="fl-field fl-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} autoFocus onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            {problem}
            <button type="button" className="fl-link" style={{ marginTop: 14 }} onClick={resend} disabled={resent}>{resent ? 'New code sent' : 'Send a new code'}</button>
            <button type="button" className="fl-link" onClick={back('email')}>Use a different email</button>
          </div>
          <div className="fl-foot"><Cta type="submit" busy={busy === 'code'}>Confirm my email</Cta></div>
        </form>
      </>
    );
  }

  if (mode === 'email') {
    return (
      <>
        {sky}{topBar}
        <form className="fl-form contents" onSubmit={createAccount} noValidate>
          <div className="fl-body">
            <Title sub={`Your pass is ready to print, ${name.trim().split(/\s+/)[0]}.`}>Where do we send it?</Title>
            <label className="fl-label" htmlFor="fl-email" style={{ marginTop: 22 }}>Email</label>
            <input id="fl-email" className="fl-field" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} autoFocus onChange={(e) => setEmail(e.target.value)} />
            <label className="fl-label" htmlFor="fl-password">Password</label>
            <div className="relative">
              <input id="fl-password" className="fl-field" type={show ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} style={{ paddingRight: 74 }} />
              <button type="button" className="fl-show" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </div>
            {problem || <p className="fl-note" style={{ textAlign: 'left' }}>At least 6 characters.</p>}
          </div>
          <div className="fl-foot">
            <Cta type="submit" busy={busy === 'email'}>Print my pass</Cta>
            <button type="button" className="fl-link" onClick={back('choose')}>Use Google instead</button>
          </div>
        </form>
      </>
    );
  }

  return (
    <>
      {sky}{topBar}
      <div className="fl-body">
        <Title>Whose name goes on the pass?</Title>
        <div className="fl-printer"><div><BoardingPass to={pass.to} when={pass.when}>
          <label className="fl-label" htmlFor="fl-name">Passenger</label>
          <input id="fl-name" className={`fl-field ${nameError ? 'is-bad' : ''}`} placeholder="Your full name" autoComplete="name" maxLength={60} value={name} aria-invalid={nameError} onChange={(e) => { onName(e.target.value); setNameError(false); }} />
          {nameError && <p className="fl-err" role="alert">Enter your name to get your pass.</p>}
          <div className="fl-cells"><Cell label="Exam">{pass.exam}</Cell><Cell label="Daily">{pass.daily}</Cell><Cell label="First fix">{pass.focus}</Cell></div>
        </BoardingPass></div></div>
      </div>
      <div className="fl-foot">
        {closed ? (
          <p className="fl-hint" role="status">New sign-ups are paused right now. Your answers are saved on this device, so please try again later.</p>
        ) : (
          <>
            <button type="button" className="fl-choice is-dark" onClick={google} disabled={!!busy}>{busy === 'google' ? <span className="fl-spin" /> : <><GoogleMark />Continue with Google</>}</button>
            <button type="button" className="fl-choice is-light" onClick={() => { if (!needName()) { setError(''); setMode('email'); } }} disabled={!!busy}>Continue with email</button>
            {problem}
          </>
        )}
        <p className="fl-note">By continuing you agree to our <Policy page="terms">Terms</Policy> and <Policy page="privacy">Privacy Policy</Policy>. You must be 13 or older.</p>
      </div>
    </>
  );
}
