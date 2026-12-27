import type { ReactNode } from 'react';
import { usePricing } from '@/context/PricingContext';
import { PURCHASES_ENABLED } from '@/lib/nativeApp';
import { Btn, Icon, Sheet } from './kit';

/** Says what the plan doesn't include. The Play version leaves out the way to buy. */
export function PlanSheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { openPricingModal } = usePricing();
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="au-body au-mut">{children}</p>
      <div className="au-stack">
        {PURCHASES_ENABLED && <Btn onClick={() => { onClose(); openPricingModal(); }}>See plans</Btn>}
        <Btn soft={PURCHASES_ENABLED} onClick={onClose}>{PURCHASES_ENABLED ? 'Not now' : 'OK'}</Btn>
      </div>
    </Sheet>
  );
}

/** Today's free questions are used up. */
export function LimitSheet({ onClose, limit }: { onClose: () => void; limit: number }) {
  const { openPricingModal } = usePricing();
  return (
    <Sheet open onClose={onClose}>
      <div className="au-empty is-short">
        <i><b className="au-lim">{limit}</b></i>
        <h1>That’s your {limit} for today</h1>
        <p>New free questions arrive tomorrow.{PURCHASES_ENABLED && ' A paid plan has no daily limit.'}</p>
      </div>
      <div className="au-stack">
        {PURCHASES_ENABLED && <Btn onClick={() => { onClose(); openPricingModal(); }}>See plans</Btn>}
        <Btn soft={PURCHASES_ENABLED} onClick={onClose}>{PURCHASES_ENABLED ? 'Wait until tomorrow' : 'OK'}</Btn>
      </div>
    </Sheet>
  );
}

const REASONS: Record<string, string> = {
  'Inaccurate Information': 'Something is not correct',
  'Incorrect Answer Key': 'The answer is wrong',
  'Typo or Grammatical Error': 'Spelling or grammar',
  'Unclear Explanation': 'The explanation is unclear',
  'Broken Diagram/Image': 'The picture is broken',
  Other: 'Something else',
};
interface ReportProps { open: boolean; onClose: () => void; reasons: string[]; reason: string; setReason: (r: string) => void; details: string; setDetails: (d: string) => void; busy: boolean; onSend: () => void }
export const ReportSheet = (p: ReportProps) => (
  <Sheet open={p.open} onClose={p.onClose} title="What’s wrong with it?">
    <div className="au-list" role="radiogroup" aria-label="Reason">
      {p.reasons.map((r) => (
        <button key={r} type="button" role="radio" aria-checked={p.reason === r} className="au-row is-slim" onClick={() => p.setReason(r)}>
          <span className="au-row-t"><b>{REASONS[r] || r}</b></span><i className={`au-radio ${p.reason === r ? 'on' : ''}`} />
        </button>
      ))}
    </div>
    <textarea className="au-area" value={p.details} onChange={(e) => p.setDetails(e.target.value)} placeholder="Tell us more (optional)" aria-label="More details" />
    <p className="au-mut" style={{ margin: '12px 0 18px' }}>We check reports within 24 hours. The question stays in your saved list until it’s fixed.</p>
    <Btn onClick={p.onSend} disabled={!p.reason} busy={p.busy}>Send report</Btn>
  </Sheet>
);

/** What a free plan can't see, in place of the content. */
export const Locked = ({ children, action }: { children: ReactNode; action?: { label: string; run: () => void } }) => (
  <div className="au-locked"><Icon n="lock" s={22} /><p>{children}</p>{action && PURCHASES_ENABLED && <Btn small onClick={action.run}>{action.label}</Btn>}</div>
);
