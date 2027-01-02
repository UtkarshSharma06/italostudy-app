import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import logo from './logo-white.webp';
import { Bar, Btn, Cta, Dial, Empty, Field, Icon, IconBtn, LinkBtn, Nums, Note, Row, Ruler, Screen, Seg, Spin, Title, cx } from './kit';
import { PlanPick } from './pay';

/* ---- parts ---- */
const STEPS = 40;
/** Back, and how far the setup is, as a ruler. */
export const StepBar = ({ pct, onBack }: { pct?: number; onBack?: () => void }) => (
  <header className="au-bar au-stepbar">
    {onBack ? <IconBtn n="back" label="Back" className="is-back" onClick={onBack} data-android-back="" /> : <span className="is-back" />}
    {pct !== undefined && <div role="progressbar" aria-label="Setup progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><Ruler n={STEPS} at={Math.max(1, Math.round((pct / 100) * STEPS))} tall={18} /></div>}
  </header>
);
interface PickItem { id: string; label: string; sub?: string; right?: string }
const Picks = ({ items, value, onPick, label }: { items: PickItem[]; value?: string; onPick: (id: string) => void; label: string }) => {
  const on = useRef<HTMLButtonElement>(null);
  useEffect(() => { on.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return (
    <div className="au-picks" role="radiogroup" aria-label={label}>
      {items.map((x) => <button key={x.id} ref={x.id === value ? on : undefined} type="button" role="radio" aria-checked={x.id === value} onClick={() => onPick(x.id)}><span><b>{x.label}</b>{x.sub}</span>{x.right && <em>{x.right}</em>}<i /></button>)}
    </div>
  );
};
const Google = () => <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" /><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" /><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" /><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" /></svg>;
const Wide = ({ busy, children, ...rest }: { busy?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) => <button type="button" {...rest} className="au-wide">{busy ? <Spin /> : children}</button>;
/** Six boxes over one real input, so pasting and the code from a message still work. */
export const CodeBoxes = ({ value, onChange, label = 'Code' }: { value: string; onChange: (v: string) => void; label?: string }) => (
  <label className="au-code">
    <input aria-label={label} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value} autoFocus onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} />
    {Array.from({ length: 6 }, (_, k) => <i key={k} aria-hidden="true" className={cx(k === Math.min(value.length, 5) && 'now')}>{value[k]}</i>)}
  </label>
);
const Password = ({ value, onChange, note, error, label = 'Password', ...rest }: { value: string; onChange: (v: string) => void; note?: ReactNode; error?: ReactNode; label?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) => {
  const [show, setShow] = useState(false);
  return <Field label={label} {...rest} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} note={note} error={error} right={<LinkBtn onClick={(e) => { e.preventDefault(); setShow(!show); }}>{show ? 'Hide' : 'Show'}</LinkBtn>} />;
};
const Oops = ({ children }: { children?: ReactNode }) => (children ? <p className="au-oops" role="alert">{children}</p> : null);

/* ---- before signing up, and right after ---- */
const LEVEL = [{ id: 'start', label: 'Just starting', sub: 'I haven’t studied for this exam yet' }, { id: 'some', label: 'Some revision done', sub: 'I know parts of the syllabus' }, { id: 'ready', label: 'Nearly ready', sub: 'I mostly need mocks' }];
const WORRY = [{ id: 'subjects', label: 'Hard subjects' }, { id: 'clock', label: 'Running out of time' }, { id: 'nerves', label: 'Exam-day nerves' }, { id: 'habit', label: 'Staying consistent' }, { id: 'where', label: 'Knowing where to start' }];
const weeks = (n: number) => `${n} ${n === 1 ? 'week' : 'weeks'}`;
interface Quiz { subject: string; q: string; opts: string[]; a: number; first: string; rest: string }
export interface SetupProps {
  step: string; pct: number; onBack?: () => void; busy: boolean;
  resume: boolean; onStart: () => void; onLogin: () => void;
  exams: PickItem[]; examsFailed: boolean; onExamsAgain: () => void; exam?: string; onExam: (id: string) => void; afterExam: () => void;
  cities: PickItem[]; city: string; onCity: (id: string) => void; afterCity: () => void;
  months: { key: string; label: string; weeks: number }[]; date?: string; onDate: (key: string) => void; afterDate: () => void;
  level?: string; onLevel: (id: any) => void; worry?: string; onWorry: (id: any) => void; onNext: () => void;
  students: string; rating: string | number;
  times: { id: string; label: string }[]; time: string; onTime: (id: any) => void; perWeek: number; afterTime: () => void;
  quiz: Quiz[]; qi: number; answers: number[]; onAnswer: (i: number) => void; more: boolean; setMore: (v: boolean) => void; onNextQuestion: () => void;
  score: number; focus: string; account: ReactNode;
  name: string; onName: (v: string) => void; nameBad: boolean; onNameLeft: () => void;
  countries: { iso: string; name: string; dial: string }[]; country: { iso: string; name: string; dial: string; ex: string }; onCountry: (iso: string) => void;
  phone: string; onPhone: (v: string) => void; phoneOk: boolean; phoneBad: boolean; onPhoneLeft: () => void; phoneNote: string; contactOk: boolean; onSave: () => void;
  built: number; done: { at: number; text: string }[];
  firstName: string; where: string; weeks: number; mocks: number; stops: { when: string; title: string; text: string }[]; toPlans: boolean;
  offers?: { global: { name: string; total: string; save: number; perMonth: string }; plus?: { name: string; total: string; renews: boolean; length: string; perks: string[] } | null };
  choice: 'global' | 'plus'; onChoice: (id: any) => void; bill: string; onBill: (id: any) => void; canBuy: boolean; onBuy: () => void; onFree: () => void; free: string;
  first: { count: number; subject: string; minutes: number }; away: string; onTakeOff: () => void;
}
export function Setup(p: SetupProps) {
  const bar = <StepBar pct={p.pct} onBack={p.onBack} />;
  const go = (text: string, onClick: () => void, off?: boolean, busy?: boolean) => <Cta><Btn disabled={off} busy={busy} onClick={onClick}>{text}</Btn></Cta>;
  const [picked, setPicked] = useState<{ qi: number; i: number } | null>(null);
  const page = (body: ReactNode, foot: ReactNode, top: ReactNode = bar) => <Screen key={p.step} name={p.step} bar={top} foot={foot}><div className="au-pg">{body}</div></Screen>;
  switch (p.step) {
    case 'welcome': return (
      <div className="au-frame au-wel" data-screen="welcome">
        <img src={logo} alt="ItaloStudy" />
        <div className="au-wel-art" aria-hidden="true"><Dial size={640} n={96} at={32} len={30} /><Dial size={500} n={72} at={24} len={24} /><Dial size={380} n={52} at={17} len={18} /></div>
        <main><h1>Italy is one<br />exam away</h1><p>Practice, mocks and lessons for the CEnT-S and IMAT.</p><button type="button" className="au-wel-b" onClick={p.onStart}>{p.resume ? 'Carry on' : 'Get started'}</button><button type="button" className="au-wel-l" onClick={p.onLogin}>I already have an account</button></main>
      </div>
    );
    case 'exam': return page(<><Title>Which exam are you taking?</Title>{p.exams.length ? <Picks label="Your exam" items={p.exams} value={p.exam} onPick={p.onExam} /> : p.examsFailed ? <Empty icon="wifi" title="The exams didn’t load" action={<Btn onClick={p.onExamsAgain}>Try again</Btn>}>Check your internet.</Empty> : <div className="au-load"><Spin /></div>}</>, go('Continue', p.afterExam, !p.exams.some((e) => e.id === p.exam)));
    case 'city': return page(<><Title>Where do you want to study?</Title><Picks label="City" items={p.cities} value={p.city} onPick={p.onCity} /></>, go('Continue', p.afterCity));
    case 'when': return page(<><Title sub="You can change this later.">When is your exam?</Title><Picks label="Exam month" items={[...p.months.map((m) => ({ id: m.key, label: m.label, right: weeks(m.weeks) })), { id: 'tbd', label: 'Not sure yet', right: '12 weeks' }]} value={p.date} onPick={p.onDate} /></>, go('Set my date', p.afterDate, !p.date));
    case 'level': return page(<><Title>How ready are you today?</Title><Picks label="Your level" items={LEVEL} value={p.level} onPick={p.onLevel} /></>, go('Continue', p.onNext, !p.level));
    case 'worry': return page(<><Title sub="Your plan starts here.">What’s hardest for you?</Title><Picks label="What’s hardest" items={WORRY} value={p.worry} onPick={p.onWorry} /></>, go('Continue', p.onNext, !p.worry));
    case 'proof': return page(
      <>
        <div className="au-proof"><h1>{p.students}</h1><p>students already prepare with ItaloStudy</p></div>
        <div className="au-says"><p>“Good for mock test and prep.”</p><small>Trustpilot review, April 2026</small></div>
        <div className="au-stars"><b>{p.rating}</b><span><Ruler n={50} at={Math.round(Number(p.rating) * 10)} tall={16} />out of 5 on Trustpilot</span></div>
      </>, go('Continue', p.onNext));
    case 'time': {
      const k = p.times.findIndex((t) => t.id === p.time);
      return page(<><Title>How long can you study each day?</Title><Dial at={[10, 20, 40, 60][k] ?? 20}><b>{p.times[k]?.label}</b>about {p.perWeek} questions<br />a week</Dial><div className="au-wait"><Seg label="Study time a day" items={p.times} value={p.time} onPick={p.onTime} /></div></>, go('Continue', p.afterTime));
    }
    case 'quiz': {
      const q = p.quiz[p.qi];
      const given = p.answers[p.qi];
      const mine = given ?? (picked?.qi === p.qi ? picked.i : undefined);
      const shown = given !== undefined;
      return (
        <Screen key={`quiz${p.qi}`} name="quiz" bar={bar} foot={shown ? go(p.qi < p.quiz.length - 1 ? 'Next question' : 'See my result', p.onNextQuestion) : go('Check answer', () => mine !== undefined && p.onAnswer(mine), mine === undefined)}>
          <div className="au-pg au-quiz">
            <p className="au-mut">{q.subject}, question {p.qi + 1} of {p.quiz.length}</p>
            <h1 id="au-q">{q.q}</h1>
            <div className="au-ans" role="group" aria-labelledby="au-q">
              {q.opts.map((o, i) => {
                const mark = shown ? (i === q.a ? 'r' : i === given ? 'w' : '') : i === mine ? 'on' : '';
                return <button key={o} type="button" className={mark} disabled={shown} aria-pressed={i === mine} onClick={() => setPicked({ qi: p.qi, i })}><i>{'ABCDE'[i]}</i><div>{o}</div>{mark === 'r' ? <Icon n="ok" s={20} w={2.4} /> : mark === 'w' ? <Icon n="x" s={18} w={2.4} /> : null}</button>;
              })}
            </div>
            {shown && <div className="au-fb" role="status"><b>{given === q.a ? 'That’s right.' : `Not quite. The answer is ${'ABCDE'[q.a]}.`}</b><p>{p.more ? q.rest : q.first}</p><LinkBtn onClick={() => p.setMore(!p.more)}>{p.more ? 'Show less' : 'Show the full steps'}</LinkBtn></div>}
          </div>
        </Screen>
      );
    }
    case 'score': return page(
      <>
        <Title sub="Three questions is only a first hint. Your plan keeps checking as you practise.">{p.score} of {p.quiz.length} right</Title>
        <div className="au-list is-tall">{p.quiz.map((q, i) => { const ok = p.answers[i] === q.a; return <Row key={q.q} lead={<span className={ok ? 'au-right' : 'au-wrong'}><Icon n={ok ? 'ok' : 'x'} s={22} w={2.4} /></span>} title={q.subject} sub={q.subject === p.focus ? 'Your plan starts here' : ok ? 'A good start' : 'Needs work'} />; })}</div>
      </>, go('Save my plan', p.onNext));
    case 'account': return <>{p.account}</>;
    case 'contact': return page(
      <>
        <Title sub="Every account needs a name and a phone number.">Your phone number</Title>
        <Field id="fl-name" label="Name" placeholder="Your full name" autoComplete="name" maxLength={60} value={p.name} onChange={(e) => p.onName(e.target.value)} onBlur={p.onNameLeft} error={p.nameBad && 'Enter your name, using letters only.'} />
        <Field id="fl-phone" label="Phone number" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={p.country.ex} value={p.phone} onChange={(e) => p.onPhone(e.target.value)} onBlur={p.onPhoneLeft} note={p.phoneNote} error={p.phoneBad && p.phoneNote}
          left={<span className="au-ccode"><b>+{p.country.dial}</b><Icon n="go" s={14} /><select aria-label="Country code" value={p.country.iso} onChange={(e) => p.onCountry(e.target.value)}>{p.countries.map((c) => <option key={c.iso} value={c.iso}>{c.name} (+{c.dial})</option>)}</select></span>}
          right={p.phoneOk ? <span className="au-right"><Icon n="ok" s={20} w={2.4} /></span> : undefined} />
      </>, go('Finish', p.onSave, !p.contactOk, p.busy));
    case 'building': return (
      <Screen name="building"><div className="au-pg au-mid" role="status">
        <Dial at={Math.round(p.built * 0.6)}><b>{p.built}%</b>building your plan</Dial>
        <div className="au-build">{p.done.map((d) => <p key={d.text} className={p.built >= d.at ? 'is-done' : ''}><Icon n={p.built >= d.at ? 'ok' : 'clock'} s={18} w={p.built >= d.at ? 2.4 : 1.8} />{d.text}</p>)}</div>
      </div></Screen>
    );
    case 'pass': return page(
      <>
        <Title sub={p.where}>{p.firstName ? `${p.firstName}, your plan is ready` : 'Your plan is ready'}</Title>
        <Ruler n={Math.max(4, Math.min(p.weeks, 48))} at={1} tall={26} /><div className="au-ends"><span>Today</span><span>Exam day</span></div>
        <div className="au-below"><Nums items={[{ n: p.weeks, t: p.weeks === 1 ? 'week' : 'weeks' }, { n: p.perWeek, t: 'questions a week' }, { n: p.mocks, t: p.mocks === 1 ? 'full mock' : 'full mocks' }]} /></div>
        <div className="au-list is-tall au-below">{p.stops.map((s) => <Row key={s.title} title={s.title} sub={s.text} right={<span className="au-mut">{s.when}</span>} />)}</div>
      </>, p.toPlans ? go('Continue', p.onNext) : go('Start my first session', p.onTakeOff, false, p.busy), <StepBar />);
    case 'plan': {
      const { global: g, plus } = p.offers!;
      const isPlus = p.choice === 'plus' && !!plus;
      const every = p.bill === 'quarterly' ? 'every 3 months' : 'every month';
      return page(
        <>
          <Title>Choose your plan</Title>
          <Seg label="How often you pay" items={[{ id: 'quarterly', label: g.save > 0 ? `3 months, save ${g.save}%` : '3 months' }, { id: 'monthly', label: 'Monthly' }]} value={p.bill} onPick={(b) => { p.onBill(b); p.onChoice('global'); }} />
          <div className="au-gap-s"><PlanPick value={isPlus ? 'plus' : 'global'} onPick={p.onChoice} items={[
            { id: 'global', name: g.name, text: 'Unlimited practice and mocks', price: g.total, per: p.bill === 'quarterly' ? 'for 3 months' : 'a month', features: [] },
            ...(plus ? [{ id: 'plus', name: plus.name, text: 'Global, every course, and the CEnT-S and IMAT books, for one year', price: plus.total, per: plus.renews ? plus.length : 'once', features: [] }] : []),
          ]} /></div>
          <section className="au-sec"><h2>What’s in {isPlus ? plus!.name : g.name}</h2><div className="au-ticks">{(isPlus ? plus!.perks : ['Unlimited practice questions', 'Full mock exams', 'Every answer explained step by step']).map((t) => <p key={t}><Icon n="ok" s={20} w={2.2} />{t}</p>)}</div></section>
        </>,
        <div className="au-cta"><div><Btn disabled={p.busy || !p.canBuy} onClick={p.onBuy}>Get {isPlus ? `${plus!.name}, ${plus!.total}` : `${g.name}, ${g.total}`}</Btn></div><p>{isPlus ? (plus!.renews ? 'Cancel anytime.' : 'One payment. It never renews by itself.') : `${g.total} today, then ${every}. Cancel anytime.`}</p><button type="button" className="au-freeb" disabled={p.busy} onClick={p.onFree}><b>Continue for free</b>{p.free}</button></div>,
        <StepBar />);
    }
    default: return page(
      <>
        <Title sub={p.away}>{p.firstName ? `You’re ready, ${p.firstName}` : 'You’re ready'}</Title>
        <section className="au-sec"><h2>Your first session</h2><div className="au-list is-tall"><Row icon="edit" title={`${p.first.count} ${p.first.subject.toLowerCase()} questions`} sub={`About ${p.first.minutes} minutes`} /></div></section>
      </>, go('Start', p.onTakeOff, false, p.busy), <StepBar />);
  }
}

/* ---- making the account ---- */
interface SignUpProps {
  mode: 'choose' | 'email' | 'code'; bar: ReactNode; onMode: (m: 'choose' | 'email') => void; busy: string; error: ReactNode; closed: boolean;
  name: string; onName: (v: string) => void; nameError: boolean; email: string; setEmail: (v: string) => void; password: string; setPassword: (v: string) => void;
  code: string; setCode: (v: string) => void; resent: boolean; onResend: () => void; onGoogle: () => void; onCreate: (e: FormEvent) => void; onConfirm: (e: FormEvent) => void; onLogin: () => void; terms: ReactNode; pct: number;
}
export function SignUp(p: SignUpProps) {
  if (p.mode === 'code') return (
    <Screen name="code" bar={<StepBar pct={p.pct} onBack={() => p.onMode('email')} />} foot={<Cta><Btn type="submit" form="au-f" busy={p.busy === 'code'} disabled={p.code.length < 6}>Confirm</Btn></Cta>}>
      <form id="au-f" className="au-pg" onSubmit={p.onConfirm}>
        <Title sub={<>We sent a 6-digit code to {p.email.trim()}. It can take a minute, so check spam too.</>}>Check your inbox</Title>
        <CodeBoxes value={p.code} onChange={p.setCode} /><Oops>{p.error}</Oops>
        <div className="au-stack"><LinkBtn onClick={p.onResend} disabled={p.resent}>{p.resent ? 'New code sent' : 'Send a new code'}</LinkBtn><LinkBtn onClick={() => p.onMode('email')}>Use a different email</LinkBtn></div>
      </form>
    </Screen>
  );
  if (p.mode === 'email') return (
    <Screen name="email" bar={<StepBar pct={p.pct} onBack={() => p.onMode('choose')} />} foot={<Cta><Btn type="submit" form="au-f" busy={p.busy === 'email'}>Continue</Btn></Cta>}>
      <form id="au-f" className="au-pg" onSubmit={p.onCreate} noValidate>
        <Title>Sign up with email</Title>
        <Field id="fl-name" label="Name" placeholder="Your full name" autoComplete="name" maxLength={60} value={p.name} onChange={(e) => p.onName(e.target.value)} error={p.nameError && 'Enter your name, using letters only.'} />
        <Field label="Email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={p.email} onChange={(e) => p.setEmail(e.target.value)} />
        <Password value={p.password} onChange={p.setPassword} autoComplete="new-password" note={p.error ? undefined : 'At least 6 characters.'} /><Oops>{p.error}</Oops>
      </form>
    </Screen>
  );
  return (
    <Screen name="account" bar={p.bar} foot={<div className="au-cta"><p>Already have an account? <LinkBtn onClick={p.onLogin}>Log in</LinkBtn></p></div>}>
      <div className="au-pg">
        <Title sub="Your plan is saved to it.">Create your account</Title>
        {p.closed ? <Note>New sign-ups are paused right now. Your answers are saved on this phone, so please try again later.</Note> : <>
          <Wide busy={p.busy === 'google'} disabled={!!p.busy} onClick={p.onGoogle}><Google />Continue with Google</Wide>
          <Wide disabled={!!p.busy} onClick={() => p.onMode('email')}>Continue with email</Wide>
          <Oops>{p.error}</Oops>
        </>}
        <p className="au-legal">{p.terms}</p>
      </div>
    </Screen>
  );
}

/* ---- logging in ---- */
interface LogInProps {
  busy: boolean; onBack: () => void; email: string; setEmail: (v: string) => void; password: string; setPassword: (v: string) => void;
  onGoogle: () => void; onLogin: (e: FormEvent) => void; onJoin: () => void;
  /** Two-step sign in. */ mfa: boolean; code: string; setCode: (v: string) => void; codeError: string; onCode: () => void; onCancelCode: () => void;
  /** Forgotten password. */ reset: 'email' | 'code' | 'password' | null; setReset: (r: 'email' | null) => void; resetCode: string; setResetCode: (v: string) => void; onReset: (e: FormEvent) => void; newPassword: string; setNewPassword: (v: string) => void;
}
export function LogIn(p: LogInProps) {
  const foot = (text: string, off?: boolean) => <Cta><Btn type="submit" form="au-f" busy={p.busy} disabled={off}>{text}</Btn></Cta>;
  if (p.mfa) return (
    <Screen name="mfa" bar={<Bar onBack={p.onCancelCode} asks />} foot={foot('Continue', p.code.length < 6)}>
      <form id="au-f" className="au-pg" onSubmit={(e) => { e.preventDefault(); p.onCode(); }}><Title sub="Open your authenticator app and type the 6 digits.">Enter your code</Title><CodeBoxes value={p.code} onChange={p.setCode} /><Oops>{p.codeError && 'That code didn’t work. Try the newest one.'}</Oops></form>
    </Screen>
  );
  if (p.reset) return (
    <Screen name="reset" bar={<Bar onBack={() => p.setReset(null)} asks />} foot={foot(p.reset === 'email' ? 'Send a code' : p.reset === 'code' ? 'Continue' : 'Save password', p.reset === 'code' && p.resetCode.length < 6)}>
      <form id="au-f" key={p.reset} className="au-pg" onSubmit={p.onReset}>
        {p.reset === 'email' && <><Title sub="We’ll send a 6-digit code to your email.">Forgot your password?</Title><Field label="Email" type="email" required autoComplete="email" autoCapitalize="none" value={p.email} onChange={(e) => p.setEmail(e.target.value)} /></>}
        {p.reset === 'code' && <><Title sub={`We sent a 6-digit code to ${p.email.trim()}.`}>Check your inbox</Title><CodeBoxes value={p.resetCode} onChange={p.setResetCode} /><div className="au-stack"><LinkBtn onClick={() => p.setReset('email')}>Use a different email</LinkBtn></div></>}
        {p.reset === 'password' && <><Title>Choose a new password</Title><Password label="New password" value={p.newPassword} onChange={p.setNewPassword} autoComplete="new-password" note="At least 6 characters." /></>}
      </form>
    </Screen>
  );
  return (
    <Screen name="login" bar={<Bar onBack={p.onBack} />} foot={<Cta note={<>New here? <LinkBtn onClick={p.onJoin}>Create an account</LinkBtn></>}><Btn type="submit" form="au-f" busy={p.busy}>Log in</Btn></Cta>}>
      <form id="au-f" className="au-pg" onSubmit={p.onLogin}>
        <Title>Welcome back</Title>
        <Wide disabled={p.busy} onClick={p.onGoogle}><Google />Continue with Google</Wide>
        <p className="au-orl">or</p>
        <Field label="Email" type="email" required autoComplete="email" autoCapitalize="none" value={p.email} onChange={(e) => p.setEmail(e.target.value)} />
        <Password value={p.password} onChange={p.setPassword} required autoComplete="current-password" />
        <div className="au-stack"><LinkBtn onClick={() => p.setReset('email')}>Forgot your password?</LinkBtn></div>
      </form>
    </Screen>
  );
}
