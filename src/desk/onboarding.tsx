import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from 'react';
import { Btn, cx, Field, Icon, Lk, plural, Search } from './kit';
import { Choices, Flow } from './flow';
import { picture } from './shop';
import { subjectOf, usePack, type Pack } from './pack';
import type { Plan } from '@/context/PricingContext';
import './onboarding.css';

interface Land { iso: string; name: string; dial: string; ex: string }
interface Quiz { subject: string; q: string; opts: string[]; a: number; first: string; rest: string }
interface Offer { id: string; name: string; price: string; per: string }
interface Props {
  step: string; at: number; of: number; onBack?: () => void; next: () => void; free: number;
  exams: { slug: string; name: string; subtitle: string; questions?: number; minutes?: number }[]; exam?: string; onExam: (slug: string) => void;
  goal?: string; when?: string; seat?: string; level?: string; time?: string; pick: (key: 'goal' | 'when' | 'seat' | 'level' | 'time', id: string) => void;
  quiz: Quiz[]; qi: number; answers: number[]; onAnswer: (i: number) => void; onQuiz: () => void; onSkip: () => void;
  first: string; last: string; user: string; setFirst: (v: string) => void; setLast: (v: string) => void; setUser: (v: string) => void; left: (k: 'first' | 'last' | 'user' | 'phone') => void;
  bad: { first: boolean; last: boolean; user: boolean; phone: boolean }; taken: boolean; checking: boolean; userOk: boolean; ready: boolean; saving: boolean; onSave: () => void;
  land: Land; lands: Land[]; hit: number; open: boolean; setOpen: (o: boolean) => void; search: string; setSearch: (v: string) => void; onKey: (e: KeyboardEvent) => void; onLand: (c: any) => void; box: RefObject<HTMLDivElement>; opener: RefObject<HTMLButtonElement>;
  phone: string; setPhone: (v: string) => void; phoneRef: RefObject<HTMLInputElement>; phoneNote: string; phoneOk: boolean;
  built: number; examName: string; weeks: number; daily: string; until: string; phases: { when: string; t: string }[]; focus: string; share: number[]; seatNote: boolean;
  examDb?: string; plus?: Plan; offers: Offer[]; offer: string; setOffer: (id: string) => void; onBuy: () => void; note: string; onFree: () => void; busy: boolean; children?: ReactNode;
}
const GOAL = [{ id: 'first', title: 'Getting into my first-choice university' }, { id: 'pass', title: 'Passing on my first attempt' }, { id: 'rank', title: 'A high score and a good rank' }, { id: 'calm', title: 'Feeling calm on test day' }];
const WHEN = [{ id: '1m', title: 'Within a month', text: 'Only the topics that score most' }, { id: '3m', title: 'In 1 to 3 months', text: 'Time for every subject and a weekly mock' }, { id: '6m', title: 'In 3 to 6 months', text: 'Theory first, mocks after' }, { id: 'tbd', title: 'I don’t know yet', text: 'We plan for 12 weeks' }];
const SEAT = [{ id: 'yes', title: 'Yes, it’s booked' }, { id: 'no', title: 'Not yet' }, { id: 'unknown', title: 'I don’t know how booking works', text: 'You book on the CISIA website, with a CISIA account' }];
const LEVEL = [{ id: 'start', title: 'Just starting', text: 'I haven’t studied for it yet' }, { id: 'some', title: 'Some revision done', text: 'I know the syllabus but have gaps' }, { id: 'ready', title: 'Nearly ready', text: 'I mostly need mocks' }];
const TIME = [{ id: '30', title: '30 minutes' }, { id: '60', title: '1 hour' }, { id: '120', title: '2 hours' }, { id: '180', title: '3 hours or more' }];

const list = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(', ')} and ${x[x.length - 1]}` : x[0] || '');

/** The last step: the weeks ahead, and what each plan holds for the exam this student chose. */
function PlanPage({ p, pack }: { p: Props; pack: Pack }) {
  const offer = p.offers.find((o) => o.id === p.offer) || p.offers[0];
  const hasPlus = p.offers.some((o) => o.id === 'global_plus');
  const { books, tests, testCount, courses, soon, mocks, notes, subjects } = pack;
  const exam = p.examName, short = exam.replace(/ test$/, '');
  const extra = [books.length && plural(books.length, `${short} book`), testCount && `${testCount} PDF mocks`, courses.length && `${courses.length > 1 ? 'every video course' : 'the video course'}${soon === courses.length ? ' when it opens' : ''}`].filter(Boolean) as string[];
  const text: Record<string, string> = {
    global_plus: extra.length ? `Everything in Global, ${list(extra)}` : 'Everything in Global for a full year',
    quarterly: `Every ${short} question${mocks ? ' and full mock' : ''}${notes ? `, ${notes} chapter notes` : ''}, no daily limit`,
    monthly: 'The same, one month at a time',
    explorer: `${p.free} ${short} questions a day`,
  };
  // No mocks for this exam yet, so the weeks don't promise any.
  const phases = mocks === 0 ? [{ ...p.phases[0], t: `Theory, starting with ${p.focus}` }, { ...p.phases[1], t: 'Daily questions, chapter by chapter' }, { ...p.phases[2], t: 'Mixed practice and corrections' }] : p.phases;
  const rows = [
    hasPlus && testCount > 0 && { k: 'tests', b: `${testCount} mock tests in PDF`, t: 'Full length, every answer explained' },
    hasPlus && courses.length > 0 && { k: 'courses', b: plural(courses.length, 'video course'), t: soon === courses.length ? 'Coming soon' : soon ? `${courses.length - soon} open now, ${soon} coming soon` : 'All open now' },
    notes > 0 && { k: 'notes', b: `${notes} chapter notes`, t: extra.length ? 'Also in Global' : list(subjects.map((x, k) => (k ? x.toLowerCase() : x))) },
    Boolean(mocks) && { k: 'mocks', b: `${plural(mocks!, 'full mock')} on the platform`, t: extra.length ? 'Also in Global' : 'Real timing, every answer explained' },
  ].filter(Boolean) as { k: string; b: string; t: string }[];
  return (
    <div className="dk dk-fw">
      <header><img src="/logo.webp" alt="ItaloStudy" width={132} /><div><button type="button" className="dk-mut" disabled={p.busy} onClick={p.onFree}>Skip for now</button></div></header>
      <div className="dk-yp2">
        <div><h1>Your {p.weeks} {p.weeks === 1 ? 'week' : 'weeks'} to the {exam}{p.first.trim() && `, ${p.first.trim()}`}</h1><p>{p.daily} a day until {p.until}.</p>
          <ol className="wk" style={{ gridTemplateColumns: p.share.map((x) => `minmax(120px,${Math.max(0.2, x)}fr)`).join(' ') }}>{phases.map((f, k) => <li key={f.when}><i style={{ background: ['var(--acc)', '#9b7dff', 'var(--ink)'][k] }} /><b>{f.when}</b>{f.t}</li>)}</ol>
          {(books.length > 0 || rows.length > 0) && (
            <section className="in" aria-label={`For the ${exam}`}>
              <h2>{hasPlus && extra.length ? `In Global Plus for the ${exam}` : `For your ${exam}`}</h2>
              {hasPlus && books.length > 0 && <ul className={cx('bk', books.length < 6 && 'five')}>{books.map((b) => <li key={b.id}>{b.images?.[0] && <img src={picture(b.images[0], 240)} alt="" />}{subjectOf(b)}</li>)}</ul>}
              <dl>{rows.map((r) => <div key={r.k}><dt>{r.b}</dt><dd>{r.t}</dd></div>)}</dl>
            </section>
          )}
          {p.seatNote && <p className="sn">Your CEnT-S seat isn’t booked yet. With a paid plan, our tracker messages you on Telegram when seats open.</p>}
        </div>
        <div className="dk-pk"><h2>How do you want to start?</h2>
          <div role="radiogroup" aria-label="Your plan">{p.offers.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === offer.id} onClick={() => p.setOffer(o.id)}><span><b>{o.name}</b>{text[o.id]}</span><strong>{o.price}<small>{o.per}</small></strong></button>)}</div>
          <Btn lg wide busy={p.busy} onClick={offer.id === 'explorer' ? p.onFree : p.onBuy}>{offer.id === 'explorer' ? 'Start for free' : `Continue with ${offer.name}`}</Btn>
          <p>{offer.id === 'explorer' ? 'You can move to a paid plan any time.' : p.note}</p>
        </div>
      </div>
      {p.children}
    </div>
  );
}

export function Onboarding(p: Props) {
  const pack = usePack(p.exam, p.examDb, p.plus);
  const step = { at: p.at, of: p.of, back: p.onBack };
  const one = (key: 'goal' | 'when' | 'seat' | 'level' | 'time', title: ReactNode, sub: string, items: { id: string; title: string; text?: string }[], two?: boolean) => (
    <Flow key={key} {...step} title={title} sub={sub} next={p.next} nextLabel="Continue" ready={Boolean(p[key])}><Choices label={String(title)} items={items} value={p[key]} onPick={(id) => p.pick(key, id)} two={two} /></Flow>
  );
  switch (p.step) {
    case 'exam': {
      const on = p.exams.find((e) => e.slug === p.exam);
      return (
        <Flow {...step} title="Which exam are you taking?" sub={p.exams.length ? undefined : 'No exam is open right now. Please check back soon.'} foot={on && <><span /><span className="dk-mut">You can switch any time.</span></>} next={p.exams.length ? p.next : undefined} nextLabel={on ? `Continue with ${on.name}` : 'Continue'} ready={Boolean(on)}>
          <div className="dk-exs" role="radiogroup" aria-label="Your exam">{p.exams.map((e) => <button key={e.slug} type="button" role="radio" aria-checked={e.slug === p.exam} onClick={() => p.onExam(e.slug)}><b>{e.name}</b><span>{e.subtitle}</span>{e.questions ? <><div aria-hidden>{Array.from({ length: Math.min(e.questions, 90) }, (_, k) => <i key={k} />)}</div><small>{e.questions} questions{e.minutes ? `, ${e.minutes} minutes` : ''}</small></> : null}</button>)}</div>
        </Flow>
      );
    }
    case 'goal': return one('goal', 'What matters most to you?', 'We build your plan around it.', GOAL, true);
    case 'when': return one('when', 'When is your exam?', 'You can change the date later.', WHEN, true);
    case 'seat': return one('seat', 'Have you booked your CEnT-S seat?', 'Seats are booked on the CISIA website, and popular dates fill quickly.', SEAT);
    case 'level': return one('level', 'How ready do you feel?', 'This only decides where your plan starts.', LEVEL);
    case 'time': return one('time', 'How long can you study each day?', 'A little every day works better than one long Sunday.', TIME, true);
    case 'quiz': {
      const q = p.quiz[p.qi], mine = p.answers[p.qi], done = mine !== undefined;
      return (
        <Flow key={p.qi} {...step} title={`Try ${p.quiz.length} questions`} sub={`${q.subject}, ${p.qi + 1} of ${p.quiz.length}. No marks, just a warm-up.`} mid={<Lk onClick={p.onSkip}>Skip</Lk>} next={p.onQuiz} nextLabel={p.qi < p.quiz.length - 1 ? 'Next' : 'Continue'} ready={done}>
          <div className="dk-wq"><h2>{q.q}</h2>
            {q.opts.map((o, k) => { const c = done ? (k === q.a ? 'ok' : k === mine ? 'no' : '') : ''; return <button key={o} type="button" disabled={done} className={c} onClick={() => p.onAnswer(k)}><i>{'ABCDE'[k]}</i>{o}{c && <Icon n={c === 'ok' ? 'ok' : 'x'} s={21} w={2.3} />}</button>; })}
            {done && <p role="status"><b>{mine === q.a ? 'Right.' : `Not quite, it’s ${'ABCDE'[q.a]}.`}</b> {q.first} {q.rest}</p>}
          </div>
        </Flow>
      );
    }
    case 'profile': return (
      <Flow {...step} title="Save your plan" sub="So it’s there on every device." next={p.onSave} nextLabel="Show my plan" ready={p.ready} busy={p.saving}>
        <form className="dk-you" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); p.onSave(); }}>
          <Field label="First name" autoComplete="given-name" maxLength={40} value={p.first} onChange={(e) => p.setFirst(e.target.value)} onBlur={() => p.left('first')} error={p.bad.first && 'Enter at least 2 letters.'} />
          <Field label="Last name" autoComplete="family-name" maxLength={40} value={p.last} onChange={(e) => p.setLast(e.target.value)} onBlur={() => p.left('last')} error={p.bad.last && 'Enter at least 2 letters.'} />
          <Field className="w" label="Username" autoComplete="username" maxLength={20} value={p.user} onChange={(e) => p.setUser(e.target.value)} onBlur={() => p.left('user')} error={p.bad.user ? 'Use 3 to 20 small letters, numbers, dots or underscores.' : p.taken && 'Someone already has this name. Try another.'} note={p.checking ? 'Checking…' : p.userOk ? <span className="dk-right">This name is free.</span> : 'Other students see it in the rankings.'} />
          <div className="dk-field w"><span>Phone number</span>
            <div className="dk-tel">
              <button ref={p.opener} type="button" aria-haspopup="listbox" aria-expanded={p.open} aria-label={`Country code, ${p.land.name}`} onClick={() => p.setOpen(!p.open)}>+{p.land.dial}<Icon n="down2" s={18} /></button>
              <span className="dk-in"><input ref={p.phoneRef} type="tel" inputMode="numeric" autoComplete="tel-national" aria-label="Phone number" placeholder={p.land.ex} value={p.phone} onChange={(e) => p.setPhone(e.target.value)} onBlur={() => p.left('phone')} />{p.phoneOk && <span className="dk-right" style={{ display: 'grid', marginRight: 8 }}><Icon n="ok" s={20} w={2.4} /></span>}</span>
              {p.open && <div className="dk-ccs" ref={p.box} onKeyDown={p.onKey}><Search w="100%" value={p.search} onChange={p.setSearch} placeholder="Country or code" /><ul role="listbox" aria-label="Country code">{p.lands.map((c, k) => <li key={`${c.iso}${k}`} role="option" aria-selected={c.iso === p.land.iso} className={cx(k === p.hit && 'at')} onClick={() => p.onLand(c)}>{c.name}<span>+{c.dial}</span></li>)}{!p.lands.length && <li><span>No country found</span></li>}</ul></div>}
            </div>
            <small className={cx(p.bad.phone && 'dk-wrong')}>{p.phoneNote}</small>
          </div>
          <button type="submit" hidden />
        </form>
      </Flow>
    );
    case 'building': return <Flow><div className="dk-bld" role="status"><b>{p.built}%</b><ul>{['Your weeks', `${p.examName} topics in order`, 'Practice and mocks'].map((t, k) => <li key={t} className={cx(p.built >= (k + 1) * 32 && 'on')}><Icon n={p.built >= (k + 1) * 32 ? 'ok' : 'clock'} s={20} w={2} />{t}</li>)}</ul></div></Flow>;
    default: return <PlanPage p={p} pack={pack} />;
  }
}
