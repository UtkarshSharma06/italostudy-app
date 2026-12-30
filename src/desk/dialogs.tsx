import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePricing } from '@/context/PricingContext';
import { Area, Btn, Modal } from './kit';

/** Today's free questions are used up. */
export function LimitWindow({ onClose, limit }: { onClose: () => void; limit: number }) {
  const { openPricingModal } = usePricing();
  const navigate = useNavigate();
  return (
    <Modal open onClose={onClose} title={`That’s your ${limit} for today`} w={440}>
      <div style={{ display: 'flex', gap: 8, margin: '6px 0 22px' }} aria-hidden="true">{Array.from({ length: Math.min(limit, 10) }, (_, k) => <i key={k} style={{ flex: 1, height: limit > 6 ? 40 : 64, borderRadius: 14, background: 'var(--acc)' }} />)}</div>
      <p style={{ marginBottom: 22 }}>{limit === 5 ? 'Five' : limit} more arrive tomorrow. With Global there is no daily limit.</p>
      <Btn wide onClick={() => { onClose(); openPricingModal(); }}>See plans</Btn>
      <Btn wide q style={{ marginTop: 10 }} onClick={() => { onClose(); navigate('/history'); }}>Look over today’s answers</Btn>
    </Modal>
  );
}

const NOT_IN_PLAN: Record<string, [string, string]> = {
  'Unlimited Practice': ['That’s your practice for today', 'New free questions arrive tomorrow. With Global there is no daily limit.'],
  'Unlimited Practice Questions': ['That’s your practice for today', 'New free questions arrive tomorrow. With Global there is no daily limit.'],
  'Full Exams': ['This mock comes with Global', 'All the mock tests, your rank and every answer explained are in the plan.'],
  'Full Learning Academy': ['This lesson comes with a paid plan', 'The free plan has the first lessons of each subject.'],
  'Deep Logic Explanations': ['Explanations come with Global', 'You can still see your answer and the right one for every question.'],
};
export function PlanWindow({ open, onClose, feature }: { open: boolean; onClose: () => void; feature?: string }) {
  const { openPricingModal } = usePricing();
  const [title, text] = NOT_IN_PLAN[feature || ''] || ['This comes with a paid plan', 'Global has unlimited practice, all the mock tests and an explanation for every question.'];
  return (
    <Modal open={open} onClose={onClose} title={title} w={440}>
      <p style={{ marginBottom: 24 }}>{text}</p>
      <Btn wide onClick={() => { onClose(); openPricingModal(); }}>See plans</Btn>
      <Btn wide q style={{ marginTop: 10 }} onClick={onClose}>Not now</Btn>
    </Modal>
  );
}

const REASONS: Record<string, string> = {
  'Inaccurate Information': 'Something is not correct',
  'Incorrect Answer Key': 'The answer looks wrong',
  'Typo or Grammatical Error': 'There is a typo',
  'Unclear Explanation': 'The explanation is unclear',
  'Broken Diagram/Image': 'The picture is missing or broken',
  Other: 'Something else',
};
interface ReportProps { open: boolean; onClose: () => void; reasons: string[]; reason: string; setReason: (r: string) => void; details: string; setDetails: (d: string) => void; busy: boolean; onSend: () => void }
export const ReportWindow = (p: ReportProps) => (
  <Modal open={p.open} onClose={p.onClose} title="What’s wrong with it?" w={480}>
    <div role="radiogroup" aria-label="Reason">
      {p.reasons.map((r) => (
        <button key={r} type="button" role="radio" aria-checked={p.reason === r} className="dk-row dk-radio" onClick={() => p.setReason(r)}><span className="dk-row-t">{REASONS[r] || r}</span><i /></button>
      ))}
    </div>
    <Area value={p.details} onChange={(e) => p.setDetails(e.target.value)} placeholder="Tell us more (optional)" aria-label="More details" note="We check reports within 24 hours." style={{ minHeight: 84 }} />
    <Btn wide style={{ marginTop: 18 }} onClick={p.onSend} disabled={!p.reason} busy={p.busy}>Send report</Btn>
  </Modal>
);

/** "Are you sure?" for the pages that used to ask with a browser box. */
export function useAsk() {
  const [ask, setAsk] = useState<{ title: string; text?: string; yes: string; danger?: boolean; run: () => void | Promise<void> } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (!ask) setBusy(false); }, [ask]);
  const box = (
    <Modal open={Boolean(ask)} onClose={() => setAsk(null)} title={ask?.title} w={440}>
      {ask?.text && <p style={{ marginBottom: 24 }}>{ask.text}</p>}
      <Btn wide danger={ask?.danger} busy={busy} onClick={async () => { setBusy(true); try { await ask?.run(); } finally { setAsk(null); } }}>{ask?.yes}</Btn>
      <Btn wide q style={{ marginTop: 10 }} onClick={() => setAsk(null)}>Cancel</Btn>
    </Modal>
  );
  return { ask: setAsk, box };
}
