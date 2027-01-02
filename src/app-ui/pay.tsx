import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { PLANS_ENABLED } from '@/lib/nativeApp';
import { Bar, Btn, Cta, Icon, KV, LinkBtn, Loading, Message, Page, Row, Seg, Sheet, Spin, Title } from './kit';
import { Cover, PlusCard } from './courses';

/* ---- plans ---- */
export interface PlanItem { id: string; name: string; text: string; price: string; per: string; sub?: string; features: string[]; current?: boolean; off?: string; plus?: boolean }
interface Money { formatPrice: (n: number, c?: any) => string; getRegionalPrice: (n: number, r?: any) => { amount: number; currency: any }; mode?: string; comparison?: any[] }
const EXPLORER = '5 questions a day and 1 mock';
/** What a plan costs and includes, from the plan and the length that is picked. */
/** €19 instead of €19.00. */
export const short = (price: string) => price.replace(/[.,]00(?!\d)/, '');
const plain = (s: string) => s.replace(/\bAI[ -](powered )?/gi, '').replace(/^./, (c) => c.toUpperCase());
export function planItem(plan: any, cycle: any, m: Money): PlanItem {
  if (plan.id === 'explorer') return { id: plan.id, name: plan.name || 'Explorer', text: EXPLORER, price: 'Free', per: 'always', features: ['5 questions a day', '1 mock exam', 'Basic progress'] };
  const p = m.getRegionalPrice(cycle?.price ?? 0, cycle?.regionalPrices || plan.regionalPrices);
  const once = Boolean(cycle?.isOneTime || plan.id === 'global_plus');
  const n = cycle?.durationValue || 1;
  const unit = cycle?.durationUnit || 'months';
  const plus = once || plan.autoIncludeAllCourses || (plan.includedProductIds?.length ?? 0) > 0 || (plan.includedCourseIds?.length ?? 0) > 0;
  const rows = (m.comparison || []).map((r) => { const v = r[plan.id]; return !v ? null : v === true || /^(true|unlimited)$/i.test(String(v)) ? r.name : `${r.name}: ${v}`; }).filter(Boolean) as string[];
  const own: string[] = Array.isArray(plan.features) && plan.features.length ? plan.features : rows;
  const extra = plus ? [plan.autoIncludeAllCourses ? 'All video courses, and the ones added later' : plan.includedCourseIds?.length ? `${plan.includedCourseIds.length} video courses` : null, plan.includedProductIds?.length ? plan.includedProductIds.length === 1 ? 'A book' : `${plan.includedProductIds.length} books and mock packs` : null].filter(Boolean) as string[] : [];
  const base = plan.id === 'global' ? ['All practice questions', 'Full mock exams', 'Every answer explained', 'Your full progress report', 'CEnT-S seat alerts', 'Help with choosing a university'] : ['Everything in Global'];
  const free = m.mode === 'beta';
  return {
    id: plan.id, name: plan.name, plus: Boolean(plus),
    text: plus ? 'Global, every course, and the CEnT-S and IMAT books, for one year' : 'Unlimited practice and mocks',
    price: free ? 'Free' : short(m.formatPrice(p.amount, p.currency)),
    per: free ? 'for now' : once ? 'once' : unit === 'months' ? (n === 1 ? 'a month' : `for ${n} months`) : unit === 'years' ? (n === 1 ? 'a year' : `for ${n} years`) : `for ${n} ${unit}`,
    sub: free ? undefined : once ? 'One payment. It doesn’t renew.' : unit === 'months' && n > 1 ? `${short(m.formatPrice(p.amount / n, p.currency))} a month, paid every ${n} months` : 'Renews until you cancel',
    features: [...extra, ...(own.length ? own.filter((f) => !/doubtster/i.test(f)).map(plain) : base)],
  };
}
export const PlanPick = ({ items, value, onPick }: { items: PlanItem[]; value: string; onPick: (id: string) => void }) => (
  <div className="au-plans" role="radiogroup" aria-label="Plan">
    {items.map((p) => <button type="button" role="radio" key={p.id} aria-checked={value === p.id} onClick={() => onPick(p.id)}><span><b>{p.name}</b>{p.text}</span><strong>{p.price}<small>{p.current ? 'your plan' : p.per}</small></strong></button>)}
  </div>
);
interface PlansProps { items: PlanItem[]; first?: string; cycles?: { id: string; label: string }[]; cycle?: string; setCycle?: (id: string) => void; busy: string | null; onBuy: (id: string) => void; onCourses: () => void; onBooks?: () => void; /** Under the list, in the Google Play version. */ more?: ReactNode }
/** The list of plans, what the picked one includes, and one button. `foot` goes under the scrolling part. */
export function usePlans(p: PlansProps): { body: ReactNode; foot: ReactNode } {
  const firstFree = p.items.find((x) => x.id === 'global' && !x.current) || p.items.find((x) => x.id !== 'explorer' && !x.current) || p.items[0];
  const [picked, setPicked] = useState(p.first);
  const [sure, setSure] = useState(false);
  const plan = p.items.find((x) => x.id === picked) || firstFree;
  const paying = plan && plan.id !== 'explorer';
  const leaving = !paying && p.items.some((x) => x.current && x.id !== 'explorer');
  const body = !plan ? null : (
    <>
      <Title>Study without limits</Title>
      {p.cycles && p.cycles.length > 1 && p.setCycle && <Seg label="Pay" items={p.cycles} value={p.cycle || p.cycles[0].id} onPick={p.setCycle} />}
      <div className="au-gap-s"><PlanPick items={p.items} value={plan.id} onPick={setPicked} /></div>
      <section className="au-sec"><h2>What’s in {plan.name}</h2><div className="au-ticks">{plan.features.map((f, k) => <p key={k}><Icon n="ok" s={20} w={2.2} />{f}</p>)}</div></section>
      <div className="au-list au-gap-s"><Row icon="play" title={plan.plus ? 'See the courses' : 'Buy a single course'} onClick={p.onCourses} />{plan.plus && p.onBooks && <Row icon="bag" title="Open my books" onClick={p.onBooks} />}</div>
      {p.more}
      <Sheet open={sure} onClose={() => setSure(false)} title="Cancel your plan?"><p className="au-mut">Your payments stop and your account changes to Explorer now: {EXPLORER}. Your results and saved questions stay.</p><div className="au-sheet-foot"><Btn danger busy={p.busy === 'explorer'} onClick={() => p.onBuy('explorer')}>Cancel my plan</Btn></div></Sheet>
    </>
  );
  const foot = plan && <Cta note={paying ? plan.sub : plan.off}><Btn busy={p.busy === plan.id} disabled={plan.current || !!plan.off || (!!p.busy && p.busy !== plan.id)} danger={leaving && !plan.off} onClick={() => (leaving ? setSure(true) : p.onBuy(plan.id))}>{plan.current ? 'This is your plan' : leaving && !plan.off ? 'Cancel my plan' : paying ? `Get ${plan.name}, ${plan.price}${plan.per.startsWith('a ') ? ` ${plan.per}` : ''}` : 'Use Explorer for free'}</Btn></Cta>;
  return { body, foot };
}
/** A page that covers everything else until it is closed. */
export const Cover100 = ({ label, bar, children, foot }: { label: string; bar: ReactNode; children: ReactNode; foot?: ReactNode }) => createPortal(
  <div className="au-frame au-over-all" role="dialog" aria-modal="true" aria-label={label}>{bar}<main className="au-main">{children}</main>{foot}</div>,
  document.body,
);
export function PlansPopup({ onClose, loading, ...rest }: PlansProps & { onClose: () => void; loading: boolean }) {
  const { body, foot } = usePlans(rest);
  return <Cover100 label="Plans" bar={<Bar title="Plans" onBack={onClose} close asks />} foot={!loading && foot}>{loading ? <Loading /> : <Page>{body}</Page>}</Cover100>;
}
export function PlansPage({ onBack, ...rest }: PlansProps & { onBack: () => void }) {
  const { body, foot } = usePlans(rest);
  return <Cover100 label="Plans" bar={<Bar title="Plans" onBack={onBack} asks />} foot={foot}><Page>{body}</Page></Cover100>;
}

/* ---- payment ---- */
export interface Method { id: string; name: string; text: string }
interface CheckoutProps {
  title: string; text: string; img?: string | null; icon?: 'card'; onBack: () => void;
  methods: Method[]; loading?: boolean; method: string | null; setMethod: (id: string) => void;
  code: string; setCode: (c: string) => void; applied: string | null; onApply: () => void; onRemove: () => void; checking: boolean;
  lines: { k: string; v: string; tone?: 'right' }[]; total: string; note?: string; onPay: () => void; busy: boolean;
  /** The payment form of the provider, once it is open. */ form?: ReactNode; paypal?: ReactNode; payInstead?: ReactNode; offer?: ReactNode; popup?: boolean;
}
export function Checkout(p: CheckoutProps) {
  return (
    <Cover100 label="Checkout" bar={<Bar title="Checkout" onBack={p.onBack} close={p.popup} asks />}
      foot={!p.form && <Cta note={p.note}>{p.payInstead || <Btn busy={p.busy} disabled={!p.method} onClick={p.onPay}>Pay {p.total}</Btn>}</Cta>}>
      <Page>
        <div className="au-row au-item">{p.img !== undefined && <Cover src={p.img} size={58} />}<span className="au-row-t"><b>{p.title}</b><small>{p.text}</small></span>{p.form && <strong>{p.total}</strong>}</div>
        {p.form ? p.form : (
          <>
            <h3 className="au-h3">Pay with</h3>
            {p.loading ? <div className="au-load"><Spin /></div> : p.methods.length ? <div className="au-opts" role="radiogroup" aria-label="Pay with">{p.methods.map((m) => <button type="button" role="radio" key={m.id} aria-checked={p.method === m.id} onClick={() => p.setMethod(m.id)}><span><b>{m.name}</b>{m.text}</span><i /></button>)}</div> : <p className="au-mut">No way to pay is open right now. Try again later or write to info@italostudy.com.</p>}
            {p.paypal}
            <div className="au-coupon"><input value={p.applied || p.code} disabled={!!p.applied || p.checking} onChange={(e) => p.setCode(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" autoCapitalize="characters" autoComplete="off" />{p.applied ? <LinkBtn onClick={p.onRemove}>Remove</LinkBtn> : <LinkBtn onClick={p.onApply} disabled={!p.code.trim() || p.checking}>{p.checking ? <Spin /> : 'Apply'}</LinkBtn>}</div>
            {p.lines.map((l) => <KV key={l.k} k={l.k} v={l.v} tone={l.tone} />)}
            <KV k="Total" v={p.total} total />
            {p.offer}
          </>
        )}
      </Page>
    </Cover100>
  );
}
export const PayForm = ({ onBack, ready, error, onRetry, children }: { onBack: () => void; ready: boolean; error: string | null; onRetry: () => void; children: ReactNode }) => (
  <>
    <LinkBtn onClick={onBack}>Pay another way</LinkBtn>
    {!ready && !error && <div className="au-load"><Spin /></div>}
    {error ? <div className="au-note"><Icon n="warn" s={20} /><p>{error}</p></div> : children}
    {error && <div className="au-gap-s"><Btn soft onClick={onRetry}>Load the form again</Btn></div>}
  </>
);
export const SwitchToPlus = ({ name, price, onClick }: { name: string; price: string; onClick: () => void }) => <PlusCard name={`Take ${name} instead`} price={price} onClick={onClick}>One payment for a year, with every course and the CEnT-S and IMAT books</PlusCard>;

/* ---- after paying ---- */
interface PaidProps { state: 'loading' | 'success' | 'pending' | 'error'; title: string; text: string; steps?: { text: string; done: boolean }[]; id?: string | null; copied: boolean; onCopy: () => void; button?: string; onClick: () => void; second?: { text: string; onClick: () => void } }
export const Paid = (p: PaidProps) => (
  <Message icon={p.state === 'success' ? 'ok' : p.state === 'error' ? 'x' : 'clock'} title={p.title} foot={p.button && <Cta><Btn onClick={p.onClick}>{p.button}</Btn>{p.second && <Btn soft onClick={p.second.onClick}>{p.second.text}</Btn>}</Cta>}>
    {p.text}
    {p.state === 'loading' && p.steps && <span className="au-paysteps">{p.steps.map((s) => <span key={s.text} className={s.done ? 'is-done' : ''}><i>{s.done && <Icon n="ok" s={13} w={3} />}</i>{s.text}</span>)}</span>}
    {p.id && p.state !== 'loading' && <button type="button" className="au-ref" onClick={p.onCopy}>Payment number {p.id.slice(0, 8)}. {p.copied ? 'Copied' : 'Copy'}</button>}
  </Message>
);

/* ---- plan ended ---- */
interface EndedProps { plan: string; items: PlanItem[]; value: string; onPick: (id: string) => void; buy: string; onBuy: () => void; /** When and how it renews. */ terms?: string; busy: boolean; onFree: () => void; onSignOut: () => void; children?: ReactNode }
export const PlanEnded = (p: EndedProps) => (
  <>
    <Cover100 label="Your plan has ended" bar={<header className="au-bar"><span style={{ flex: 1 }} /><LinkBtn onClick={p.onSignOut}>Sign out</LinkBtn></header>}
      foot={<Cta note={<>{p.terms && <>{p.terms}<br /></>}Explorer: {EXPLORER}</>}>{PLANS_ENABLED && <Btn disabled={p.busy} onClick={p.onBuy}>{p.buy}</Btn>}<Btn soft={PLANS_ENABLED} busy={p.busy} onClick={p.onFree}>Continue for free</Btn></Cta>}>
      <div className="au-pg au-mid"><div className="au-empty"><i><Icon n="clock" s={32} /></i><h1>Your {p.plan} plan has ended</h1><p>Your results and saved questions are safe.</p></div>{PLANS_ENABLED && p.items.length > 1 && <PlanPick items={p.items} value={p.value} onPick={p.onPick} />}</div>
    </Cover100>
    {p.children}
  </>
);
