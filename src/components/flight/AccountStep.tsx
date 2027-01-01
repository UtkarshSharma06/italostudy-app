import { ReactNode, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Browser } from '@capacitor/browser';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { checkIpStatus } from '@/lib/ipStatus';
import { IS_NATIVE_APP } from '@/lib/nativeApp';
import { SignUp, StepBar } from '@/app-ui/start';
import { nameOk } from './flightPlan';

const Policy = ({ page, children }: { page: string; children: ReactNode }) => {
  const url = `https://italostudy.com/${page}`;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (IS_NATIVE_APP) { e.preventDefault(); Browser.open({ url }); } }}>{children}</a>
  );
};

interface Props {
  name: string;
  onName: (name: string) => void;
  track: (event: string, props?: Record<string, unknown>) => void;
  pct: number;
  onBack: () => void;
}

/**
 * Screen 11: creates the account with Google or email.
 * Once signed in, the parent route moves the student on by itself.
 */
export default function AccountStep({ name, onName, track, pct, onBack }: Props) {
  const { signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'choose' | 'email' | 'code'>('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
    return true;
  };
  const haveAccount = <>You already have an account with this email. <Link to="/auth?mode=login" className="underline">Log in instead</Link></>;

  const google = async () => {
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
    if (needName()) return;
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

  const back = (to: 'choose' | 'email') => () => { setError(''); setMode(to); };
  const typeName = (v: string) => { onName(v); setNameError(false); };
  const terms = <>By continuing you agree to our <Policy page="terms">Terms</Policy> and <Policy page="privacy">Privacy Policy</Policy>. You must be 13 or older.</>;

  return (
    <SignUp mode={mode} pct={pct} bar={<StepBar pct={pct} onBack={onBack} />} onMode={(m) => back(m)()} busy={busy} error={error} closed={closed} terms={terms}
      name={name} onName={typeName} nameError={nameError} email={email} setEmail={setEmail} password={password} setPassword={setPassword} onGoogle={google} onCreate={createAccount}
      code={code} setCode={setCode} resent={resent} onResend={resend} onConfirm={confirmCode} onLogin={() => navigate('/auth?mode=login')} />
  );
}
