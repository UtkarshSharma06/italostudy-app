import { useState, type ReactNode, type RefObject } from 'react';
import { Btn, Bar, Cta, Empty, Icon, IconBtn, Row, Screen, Sheet, Title, cx } from './kit';

/* ---- finding a partner ---- */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const SpeakingLobby = (p: { searching: boolean; seconds: number; onFind: () => void; onCancel: () => void; onHistory: () => void; onBack: () => void }) => (
  <Screen bar={<Bar title="Speaking" onBack={p.onBack} />} foot={<Cta note={p.searching ? 'Keep this page open while we look.' : undefined}>{p.searching ? <Btn soft onClick={p.onCancel}>Stop looking</Btn> : <Btn onClick={p.onFind}>Find a partner</Btn>}</Cta>}>
    <div className="au-pg">
      {p.searching ? <div role="status"><Empty icon="search" title="Looking for a partner">{clock(p.seconds)}</Empty></div> : (
        <>
          <Title sub="A video call with someone who is preparing for the same test. You take turns to ask and to answer.">Practise with another student</Title>
          <div className="au-list is-tall">
            <Row icon="users" title="Two roles" sub="One asks and gives scores, the other answers. Then you swap." />
            <Row icon="mic" title="Camera and microphone" sub="The app asks for them when the call starts" />
            <Row icon="clock" title="Past sessions" onClick={p.onHistory} />
          </div>
        </>
      )}
    </div>
  </Screen>
);

/* ---- the call ---- */
export type SpeakingScores = { fluency: number; vocab: number; grammar: number; pron: number };
const PARTS: { id: keyof SpeakingScores; t: string }[] = [{ id: 'fluency', t: 'Fluency' }, { id: 'vocab', t: 'Vocabulary' }, { id: 'grammar', t: 'Grammar' }, { id: 'pron', t: 'Pronunciation' }];
interface CallProps {
  remote: RefObject<HTMLVideoElement>; local: RefObject<HTMLVideoElement>; connected: boolean; shown: boolean; onToggle: () => void; onLeave: () => void;
  role: string; onSwap: () => void; open: boolean; setOpen: (v: boolean) => void; scores: SpeakingScores; setScore: (k: keyof SpeakingScores, v: number) => void; onSave: () => void;
  muted: boolean; onMute: () => void; dark: boolean; onVideo: () => void; blocked: boolean; onRetry: () => void;
}
export function SpeakingCall(p: CallProps) {
  const [leave, setLeave] = useState(false);
  const asks = p.role === 'interviewer';
  return (
    <div className="au-frame au-call">
      <div className="au-call-far" onClick={p.onToggle}><video ref={p.remote} autoPlay playsInline />{!p.connected && !p.blocked && <p role="status">Connecting to your partner</p>}</div>
      <video ref={p.local} className="au-call-near" autoPlay playsInline muted />
      <button type="button" className="sr-only" data-android-back="" onClick={() => setLeave(true)}>Leave</button>
      <div className={cx('au-call-top', !p.shown && 'is-off')}><b>{p.connected ? 'Connected' : 'Connecting'}</b><button type="button" onClick={() => p.setOpen(true)}>{asks ? 'Questions and scores' : 'Your role'}</button></div>
      <div className={cx('au-call-foot', !p.shown && 'is-off')}>
        <IconBtn n={p.muted ? 'mute' : 'mic'} label={p.muted ? 'Turn the microphone on' : 'Turn the microphone off'} on={p.muted} onClick={p.onMute} />
        <IconBtn n="phone" label="Leave the call" className="is-end" onClick={p.onLeave} />
        <IconBtn n={p.dark ? 'camOff' : 'cam'} label={p.dark ? 'Turn the camera on' : 'Turn the camera off'} on={p.dark} onClick={p.onVideo} />
      </div>
      <Sheet open={p.open} onClose={() => p.setOpen(false)} title={asks ? 'You ask' : 'You answer'}>
        {asks ? (
          <>
            <div className="au-says"><p>“Describe your ideal workspace. Why is it important for you to have such a space?”</p><small>Part 1</small></div>
            {PARTS.map(({ id, t }) => <label key={id} className="au-score"><span>{t}<b>{p.scores[id].toFixed(1)}</b></span><input type="range" min={1} max={9} step={0.5} value={p.scores[id]} onChange={(e) => p.setScore(id, Number(e.target.value))} /></label>)}
            <div className="au-sheet-foot"><Btn onClick={p.onSave}>Save scores and swap roles</Btn></div>
          </>
        ) : <p className="au-mut">Speak clearly and use different words. Your partner scores your fluency, vocabulary, grammar and pronunciation.</p>}
        <div className="au-gap-s"><Btn soft onClick={p.onSwap}>Swap roles</Btn></div>
      </Sheet>
      <Sheet open={leave} onClose={() => setLeave(false)} title="Leave the call?"><p className="au-mut">Your partner’s call ends too.</p><div className="au-sheet-foot"><Btn danger onClick={p.onLeave}>Leave</Btn></div></Sheet>
      {p.blocked && <div className="au-frame au-call-ask"><Empty icon="mic" title="Camera and microphone are off">Allow both for ItaloStudy in your phone’s settings, then try again.</Empty><Cta><Btn onClick={p.onRetry}>Try again</Btn><Btn soft onClick={p.onLeave}>Leave</Btn></Cta></div>}
    </div>
  );
}

/* ---- no internet ---- */
export const Offline = ({ on, back, children }: { on: boolean; back: boolean; children?: ReactNode }) => (on || back ? (
  <div className={cx('au-net', !on && 'is-ok')} role="status"><Icon n={on ? 'wifi' : 'ok'} s={18} w={2.2} /><b>{on ? 'You’re offline' : 'You’re back online'}</b>{children}{on && <button type="button" onClick={() => window.location.reload()}>Try again</button>}</div>
) : null);
export const NoConnection = () => <Screen foot={<Cta><Btn onClick={() => window.location.reload()}>Try again</Btn></Cta>}><div className="au-pg au-mid"><Empty icon="wifi" title="You’re offline">Check your connection and try again.</Empty></div></Screen>;
