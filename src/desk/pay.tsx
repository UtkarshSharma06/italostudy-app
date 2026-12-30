import type { ReactNode } from 'react';
import { Btn, cx, Icon, Lk, Spin } from './kit';
import { picture } from './shop';
import './pay.css';

export interface Way { id: string; name: string; text: string }
interface CheckoutProps {
  title: string; back: string; onBack: () => void; ways: Way[]; loading?: boolean; way: string | null; setWay: (id: string) => void;
  code: string; setCode: (c: string) => void; applied: string | null; onApply: () => void; onRemove: () => void; checking: boolean;
  img?: string | null; item: string; itemText: string; price: string; notes: string[]; lines: { k: string; v: string }[]; total: string; onPay: () => void; busy: boolean; payInstead?: ReactNode;
}
export const Checkout = (p: CheckoutProps) => (
  <div className="dk dk-co">
    <div>
      <button type="button" className="dk-back" onClick={p.onBack}><Icon n="back" w={2} />{p.back}</button>
      <h1>{p.title}</h1>
      <h2>How do you want to pay?</h2>
      {p.loading ? <div style={{ padding: 30 }}><Spin /></div> : p.ways.length ? <div className="dk-ways" role="radiogroup" aria-label="How do you want to pay?">{p.ways.map((w) => <button key={w.id} type="button" role="radio" aria-checked={p.way === w.id} onClick={() => p.setWay(w.id)}><i /><span><b>{w.name}</b><small>{w.text}</small></span></button>)}</div> : <p className="dk-mut" style={{ marginBottom: 30 }}>Payments are closed right now. Try again later or write to info@italostudy.com.</p>}
      <h2>Coupon</h2>
      <form className="dk-cou" onSubmit={(e) => { e.preventDefault(); if (!p.applied) p.onApply(); }}>
        <span className="dk-in"><input aria-label="Coupon" placeholder="Enter a code" autoComplete="off" value={p.applied || p.code} disabled={Boolean(p.applied) || p.checking} onChange={(e) => p.setCode(e.target.value)} />{p.applied && <Icon n="ok" s={20} w={2.4} />}</span>
        {p.applied ? <Btn q onClick={p.onRemove}>Remove</Btn> : <Btn q type="submit" busy={p.checking} disabled={!p.code.trim()}>Apply</Btn>}
      </form>
      {p.payInstead || <Btn wide lg busy={p.busy} disabled={!p.way} onClick={p.onPay}>Pay {p.total}</Btn>}
      <p className="dk-sec-n"><Icon n="lock" s={19} />Our payment partner handles your card details. We never see them.</p>
    </div>
    <div className="dk-ords"><h2>Your order</h2>
      {p.img && <img src={picture(p.img, 960)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
      <p><span><b>{p.item}</b>{p.itemText}</span><strong>{p.price}</strong></p>
      {p.notes.map((n) => <p key={n}>{n}<Icon n="ok" s={20} w={2.2} style={{ color: 'var(--r)', flex: 'none' }} /></p>)}
      {p.lines.map((l) => <p key={l.k}>{l.k}<strong className="dk-right">{l.v}</strong></p>)}
      <p className="tt">Total<strong>{p.total}</strong></p>
    </div>
  </div>
);

interface PaidProps { state: 'loading' | 'success' | 'pending' | 'error'; title: string; text: string; steps?: { text: string; done: boolean }[]; id?: string | null; copied: boolean; onCopy: () => void; button?: string; onClick: () => void; second?: { text: string; onClick: () => void } }
/** The page after paying. Takes the same information as the app's one. */
export const Paid = (p: PaidProps) => (
  <div className="dk dk-res">
    <header><img src="/logo.webp" alt="ItaloStudy" width={132} /></header>
    <div role="status">
      <span className={cx('ic', p.state)}>{p.state === 'loading' ? <Spin s={36} /> : <Icon n={p.state === 'success' ? 'ok' : p.state === 'error' ? 'x' : 'clock'} s={42} w={2.2} />}</span>
      <h1>{p.title}</h1><p>{p.text}</p>
      {p.state === 'loading' && p.steps && <div className="st">{p.steps.map((s) => <span key={s.text} className={cx(s.done && 'ok')}><i>{s.done && <Icon n="ok" s={13} w={3} />}</i>{s.text}</span>)}</div>}
      {p.id && p.state !== 'loading' && <div className="kv"><p>Payment number<span><b>{p.id.slice(0, 8).toUpperCase()}</b> <Lk style={{ marginLeft: 10 }} onClick={p.onCopy}>{p.copied ? 'Copied' : 'Copy'}</Lk></span></p></div>}
      {p.button && <div className="bs"><Btn lg onClick={p.onClick}>{p.button}</Btn>{p.second && <Btn q lg onClick={p.second.onClick}>{p.second.text}</Btn>}</div>}
    </div>
    <footer>Need help? <a href="mailto:info@italostudy.com">info@italostudy.com</a></footer>
  </div>
);
