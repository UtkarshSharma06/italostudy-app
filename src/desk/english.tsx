import { useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import DOMPurify from 'dompurify';
import QuestionMedia from '@/components/QuestionMedia';
import { ReportQuestionDialog } from '@/components/ReportQuestionDialog';
import { Back, Btn, cx, day, Empty, H1, H2, Icon, IconBtn, Meter, Page, Row, Spin } from './kit';
import { Focus, HandIn, Leave, Notice, Opening } from './test';
import './english.css';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const NOT_FOUND = 'This test isn’t here any more';
export const Wait = Opening;
export const Gone = ({ onBack }: { onBack: () => void }) => <Notice title={NOT_FOUND} actions={<Btn onClick={onBack}>Go back</Btn>}>Pick another one from the list.</Notice>;

const html = (t?: string | null) => ({ __html: DOMPurify.sanitize(t || '') });
const filled = (v: any) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v ?? '').trim()));

/* ---- questions with written answers, choices or true/false ---- */

interface AskProps { q: any; n: number; value: any; onChange: (v: any) => void; onSave: () => void; onReport: () => void }
const Ask = ({ q, n, value, onChange, onSave, onReport }: AskProps) => {
  const many = q.question_type === 'multi_select';
  const choices: string[] = q.question_type === 'bool' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : q.options || [];
  const written = q.question_type === 'gap' || q.question_type === 'short_answer';
  const picked: string[] = Array.isArray(value) ? value : value ? [value] : [];
  const pick = (o: string) => onChange(!many ? o : picked.includes(o) ? picked.filter((x) => x !== o) : [...picked, o]);
  const held = q.is_saved && q.is_reported_by_user && !q.is_corrected;
  const tools = (
    <span className="dk-ask-t">
      {q.is_reported_by_user ? <em>Reported</em> : <IconBtn n="warn" s={18} label={`Report question ${n}`} onClick={onReport} />}
      {!held && <IconBtn n="mark" s={18} label={q.is_saved ? `Question ${n} is saved` : `Save question ${n}`} on={q.is_saved} onClick={onSave} />}
    </span>
  );
  return (
    <div className={cx('dk-ask', written && 'is-line')} id={`ask-${n}`}>
      <b>{n}</b>
      <div>
        <p id={`ask-t-${n}`}>{q.question_text}</p>
        {many && <small>Choose every answer that fits.</small>}
        {q.media && <div className="dk-media"><QuestionMedia media={q.media} /></div>}
        {!written && (
          <div className={cx('dk-ask-o', q.question_type === 'bool' && 'is-row')} role="group" aria-labelledby={`ask-t-${n}`}>
            {choices.map((o) => <button key={o} type="button" aria-pressed={picked.includes(o)} onClick={() => pick(o)}><i className={many ? 'is-box' : ''}>{picked.includes(o) && many && <Icon n="ok" s={14} w={3} />}</i>{q.question_type === 'bool' ? o[0] + o.slice(1).toLowerCase() : o}</button>)}
          </div>
        )}
      </div>
      {written && <input aria-labelledby={`ask-t-${n}`} value={(value as string) || ''} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} />}
      {tools}
    </div>
  );
};

interface PaperProps {
  mock: boolean; onLeave: () => void; onFinish: () => Promise<void> | void;
  parts: any[]; at: number; onPart: (i: number) => void;
  questions: any[]; partOf: (q: any) => string;
  answers: Record<string, any>; onAnswer: (id: string, v: any) => void;
  onSave: (q: any) => void; onReport: (q: any, reason: string) => Promise<void> | void;
}
const usePaper = (p: PaperProps) => {
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<any>(null);
  const order = useMemo(() => p.parts.flatMap((x) => p.questions.filter((q) => p.partOf(q) === x.id)), [p.parts, p.questions]);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [p.at]);
  const here = order.filter((q) => p.partOf(q) === p.parts[p.at]?.id);
  const first = here.length ? order.indexOf(here[0]) + 1 : 0;
  const go = (i: number) => {
    p.onPart(p.parts.findIndex((x) => x.id === p.partOf(order[i])));
    setTimeout(() => document.getElementById(`ask-${i + 1}`)?.scrollIntoView({ block: 'center' }), 60);
  };
  const list = (
    <>
      <h2>{here.length === 0 ? 'No questions in this part' : here.length === 1 ? `Question ${first}` : `Questions ${first} to ${first + here.length - 1}`}</h2>
      {here.map((q, i) => <Ask key={q.id} q={q} n={first + i} value={p.answers[q.id]} onChange={(v) => p.onAnswer(q.id, v)} onSave={() => p.onSave(q)} onReport={() => setReport(q)} />)}
    </>
  );
  const windows = (
    <>
      <HandIn open={ending} onClose={() => setEnding(false)} busy={busy} onGo={go}
        items={order.map((q, i) => ({ index: i, answered: filled(p.answers[q.id]) }))}
        onSend={async () => { setBusy(true); await p.onFinish(); setBusy(false); }} />
      <ReportQuestionDialog isOpen={Boolean(report)} onOpenChange={(o) => !o && setReport(null)} onReport={async (r: string, d?: string) => { await p.onReport(report, d ? `${r}: ${d}` : r); setReport(null); }} />
    </>
  );
  const tabs = p.parts.length > 1 && (
    <div className="dk-ptabs" role="tablist" aria-label="Parts">
      {p.parts.map((x, i) => {
        const mine = order.filter((q) => p.partOf(q) === x.id);
        return <button key={x.id} type="button" role="tab" aria-selected={i === p.at} onClick={() => p.onPart(i)}>Part {i + 1}<small>{mine.filter((q) => filled(p.answers[q.id])).length} of {mine.length}</small></button>;
      })}
    </div>
  );
  const left = (name: string) => (p.mock ? <b className="dk-fc-t">{name}</b> : <Leave label={name} onClick={p.onLeave} />);
  return { list, windows, tabs, left, box, finish: <Btn q sm onClick={() => setEnding(true)}>Finish</Btn> };
};

const BARS = Array.from({ length: 120 }, (_, k) => 10 + Math.abs(Math.sin(k * 0.7) * Math.cos(k * 0.23)) * 46);

interface Audio { playing: boolean; time: number; length: number; onPlay: () => void; onSkip: (s: number) => void; onSeek: (s: number) => void; volume: number; onVolume: (v: number) => void }
/** Listening: the recording on top, its questions below. */
export function ListeningPage(p: PaperProps & { audio: Audio; children?: ReactNode }) {
  const x = usePaper(p);
  const part = p.parts[p.at];
  const { audio } = p;
  const done = audio.length ? audio.time / audio.length : 0;
  return (
    <Focus left={x.left('Listening')} mid={x.tabs} right={x.finish}>
      {p.children}
      <div className="dk-eng" ref={x.box}>
        <div>
          <div className="dk-rec">
            <button type="button" onClick={audio.onPlay} aria-label={audio.playing ? 'Pause' : 'Play'}><Icon n={audio.playing ? 'pause' : 'playSolid'} s={24} /></button>
            <span className="dk-rec-w">
              <svg viewBox="0 0 720 60" preserveAspectRatio="none" aria-hidden="true">{BARS.map((h, k) => <rect key={k} x={k * 6} y={30 - h / 2} width="3" height={h} rx="1.5" opacity={k / 120 < done ? 1 : 0.32} />)}</svg>
              <input type="range" min={0} max={audio.length || 0} step={0.1} value={Math.min(audio.time, audio.length || 0)} aria-label="Place in the recording" onChange={(e) => audio.onSeek(Number(e.target.value))} />
            </span>
            <time>{clock(Math.floor(audio.time))} / {clock(Math.floor(audio.length || 0))}</time>
          </div>
          <div className="dk-rec-c">
            <button type="button" onClick={() => audio.onSkip(-10)}>Back 10 s</button>
            <button type="button" onClick={() => audio.onSkip(10)}>Forward 10 s</button>
            <label><Icon n="headp" s={18} /><input type="range" min={0} max={1} step={0.05} value={audio.volume} aria-label="Volume" onChange={(e) => audio.onVolume(Number(e.target.value))} /></label>
          </div>
          {part?.content && <div className="dk-eng-i" dangerouslySetInnerHTML={html(part.content)} />}
          {x.list}
        </div>
      </div>
      {x.windows}
    </Focus>
  );
}

/** Reading: the text on the left, its questions on the right. */
export function ReadingPage(p: PaperProps & { left: number }) {
  const x = usePaper(p);
  const part = p.parts[p.at];
  const text = useRef<HTMLDivElement>(null);
  useEffect(() => { text.current?.scrollTo({ top: 0 }); }, [p.at]);
  return (
    <Focus left={x.left('Reading')} mid={x.tabs} right={<><span className={cx('dk-time', p.left < 300 && 'is-low')} role="timer" aria-label="Time left">{clock(p.left)}</span>{x.finish}</>}>
      <div className="dk-ex">
        <div className="dk-ps" ref={text}>
          {part?.title && <h2 className="dk-eng-h">{part.title}</h2>}
          {part?.image_url && <img className="dk-eng-p" src={part.image_url} alt="" />}
          <div className="dk-ps-t dk-eng-x" dangerouslySetInnerHTML={html(part?.content)} />
        </div>
        <div className="dk-qs" ref={x.box}>{x.list}</div>
      </div>
      {x.windows}
    </Focus>
  );
}

/* ---- writing ---- */

const MARKS: [string, string][] = [['task_achievement_score', 'Answering the task'], ['coherence_score', 'Order and links'], ['lexical_score', 'Vocabulary'], ['grammar_score', 'Grammar']];
const band = (v: any) => (Number(v) ? Number(v).toFixed(1) : '–');

interface WritingProps { mock: boolean; onLeave: () => void; task: any; text: string; onText: (t: string) => void; words: number; time: number; busy: boolean; onSend: () => void }
export function WritingPage(p: WritingProps) {
  const name = p.task.task_type === 'task1' ? 'Writing, task 1' : 'Writing, task 2';
  const min = p.task.min_words || 0;
  return (
    <Focus left={p.mock ? <b className="dk-fc-t">{name}</b> : <Leave label={name} onClick={p.onLeave} />} mid={<span className="dk-time" role="timer" aria-label="Time so far">{clock(p.time)}</span>}
      right={<Btn sm busy={p.busy} disabled={p.words < min} title={p.words < min ? `Write at least ${min} words first` : undefined} onClick={p.onSend}>Hand in</Btn>}>
      <div className="dk-ex">
        <Prompt task={p.task} />
        <div className="dk-wr">
          <textarea autoFocus value={p.text} onChange={(e) => p.onText(e.target.value)} placeholder="Start writing here" aria-label="Your answer" spellCheck={false} />
          <p className={cx(p.words >= min && 'is-ok')}>{p.words} of {min} words{p.words < min ? '. You can hand in once you reach it.' : ''}</p>
        </div>
      </div>
    </Focus>
  );
}
const Prompt = ({ task }: { task: any }) => (
  <div className="dk-ps">
    <p className="dk-mut">Write at least {task.min_words} words.</p>
    <h1 className="dk-eng-q">{task.prompt}</h1>
    {task.media ? <div className="dk-media"><QuestionMedia media={task.media} /></div> : task.image_url && <img className="dk-eng-p" src={task.image_url} alt="The picture for this task" />}
    <p className="dk-eng-tip">{task.task_type === 'task1' ? 'Pick the two or three main things the data shows and compare them. Leave your own opinion out.' : 'Say what you think in the first lines, then give a reason and an example for each point.'}</p>
  </div>
);

export const WritingSent = ({ onHistory }: { onHistory: () => void }) => (
  <Notice title="Your essay is in" actions={<Btn onClick={onHistory}>Open history</Btn>}>An examiner reads it and gives it a band score, usually within 2 days. You’ll find the result in History.</Notice>
);

/** The essay after marking. */
export const WritingMarked = ({ task, text, words, date, feedback, onBack }: { task: any; text: string; words: number; date: string | null; feedback: any; onBack: () => void }) => (
  <Page>
    <Back onClick={onBack}>History</Back>
    <H1 sub={date ? `Written on ${day(date)}` : undefined}>{task.task_type === 'task1' ? 'Writing task 1' : 'Writing task 2'}</H1>
    {feedback && (
      <div className="dk-bd">
        <div><p>Overall band</p><strong>{band(feedback.overall_score)}</strong></div>
        <div>{MARKS.map(([k, label]) => <Row key={k} title={label} right={<><Meter v={(Number(feedback[k] || 0) / 9) * 100} n={50} w={240} h={16} /><strong>{band(feedback[k])}</strong></>} />)}</div>
      </div>
    )}
    {feedback?.feedback_text && <section className="dk-sec"><H2>What the examiner wrote</H2><p className="dk-eng-t">{feedback.feedback_text}</p></section>}
    <section className="dk-sec"><H2>The question</H2><p className="dk-eng-t">{task.prompt}</p></section>
    <section className="dk-sec"><H2 right={`${words} words`}>What you wrote</H2><p className="dk-eng-t">{text}</p></section>
  </Page>
);

/* ---- results of a reading or listening paper ---- */

export const PaperResult = ({ kind, title, date, score, questions, answers, right, onBack, onMore }: { kind: string; title: string; date?: string; score: number; questions: any[]; answers: Record<string, any>; right: (q: any, a: any) => boolean; onBack: () => void; onMore: () => void }) => (
  <Page>
    <Back onClick={onBack}>History</Back>
    <H1 sub={[title, date && day(date)].filter(Boolean).join(', ')} right={<Btn q onClick={onMore}>More practice</Btn>}>{kind} result</H1>
    <div className="dk-bd">
      <div><p>Right answers</p><strong>{score}<small>of {questions.length}</small></strong></div>
      <div className="dk-bd-m"><Meter v={questions.length ? (score / questions.length) * 100 : 0} n={Math.max(20, questions.length)} w="100%" h={40} /></div>
    </div>
    <section className="dk-sec">
      <H2>Your answers</H2>
      {questions.map((q, i) => {
        const a = answers?.[q.id];
        const ok = right(q, a);
        return (
          <div className="dk-ra" key={q.id}>
            <b>{i + 1}</b><p>{q.question_text}</p>
            <span className={cx(ok ? 'is-r' : filled(a) && 'is-w')}>{!filled(a) ? 'You skipped it' : Array.isArray(a) ? a.join(', ') : a}{filled(a) && <Icon n={ok ? 'ok' : 'x'} s={17} w={2.4} />}</span>
            <span>{ok ? '' : q.correct_answer}</span>
          </div>
        );
      })}
    </section>
  </Page>
);

/* ---- speaking with a partner ---- */

export const SpeakingHome = ({ looking, seconds, onFind, onCancel, onHistory }: { looking: boolean; seconds: number; onFind: () => void; onCancel: () => void; onHistory: () => void }) => (
  <Page>
    <H1 sub="Practise the speaking test with another student, on a video call.">Speaking</H1>
    <div className="dk-spk">
      <div>
        {looking ? (
          <><h2 role="status">Looking for a partner</h2><p>{clock(seconds)}. The call opens by itself when somebody joins.</p><div className="dk-spk-b"><Btn q onClick={onCancel}>Stop looking</Btn></div></>
        ) : (
          <><h2>How it goes</h2>
            <ol><li>One of you asks the questions. We give you the script.</li><li>The other answers, as in the exam.</li><li>The one who asked gives a band for fluency, vocabulary, grammar and pronunciation.</li><li>Then you swap.</li></ol>
            <div className="dk-spk-b"><Btn lg onClick={onFind}>Find a partner</Btn><Btn lg q onClick={onHistory}>Past calls</Btn></div></>
        )}
      </div>
      <svg className={cx(looking && 'is-on')} viewBox="0 0 356 130" aria-hidden="true">{Array.from({ length: 45 }, (_, k) => { const h = 14 + Math.abs(Math.sin(k * 0.5) * Math.cos(k * 0.17)) * 104; return <rect key={k} x={k * 8} y={65 - h / 2} width="4" height={h} rx="2" style={{ animationDelay: `${k * 40}ms` }} />; })}</svg>
    </div>
  </Page>
);

const SCRIPT = ['Tell me about your hometown. What is it like?', 'Do you work or are you a student?', 'Do you think it’s important to have a hobby? Why?'];
const SKILLS: [string, string][] = [['fluency', 'Fluency'], ['vocab', 'Vocabulary'], ['grammar', 'Grammar'], ['pron', 'Pronunciation']];
interface CallProps {
  asking: boolean; status: string; problem: string | null; onRetry: () => void;
  mine: Ref<HTMLVideoElement>; other: Ref<HTMLVideoElement>;
  muted: boolean; onMute: () => void; dark: boolean; onDark: () => void;
  scores: Record<string, number>; onScore: (k: string, v: number) => void; onSend: () => Promise<void>; onSwap: () => void; onLeave: () => void;
}
export function SpeakingCall(p: CallProps) {
  const [busy, setBusy] = useState(false);
  const on = p.status === 'connected';
  return (
    <Focus left={<b className="dk-fc-t">Speaking</b>} mid={<span className="dk-mut" role="status">{on ? 'Connected' : p.status === 'failed' || p.status === 'disconnected' ? 'Your partner’s connection dropped' : 'Connecting to your partner'}</span>} right={<><Btn q sm onClick={p.onSwap}>Swap roles</Btn><Btn q sm danger onClick={p.onLeave}>Leave</Btn></>}>
      <div className="dk-call">
        <div className="dk-call-v">
          <video ref={p.other} autoPlay playsInline />
          {!on && !p.problem && <div className="dk-call-w"><Spin /><p>Waiting for your partner’s picture</p></div>}
          {p.problem && <div className="dk-call-w"><h2>We need your camera and microphone</h2><p>Allow them in your browser, next to the address, and check that no other program is using them.</p><Btn white onClick={p.onRetry}>Try again</Btn></div>}
          <div className="dk-call-me"><video ref={p.mine} autoPlay playsInline muted /><span>You</span></div>
          <div className="dk-call-c">
            <button type="button" aria-pressed={p.muted} aria-label={p.muted ? 'Turn the microphone on' : 'Turn the microphone off'} onClick={p.onMute}><Icon n={p.muted ? 'mute' : 'mic'} s={22} /></button>
            <button type="button" aria-pressed={p.dark} aria-label={p.dark ? 'Turn the camera on' : 'Turn the camera off'} onClick={p.onDark}><Icon n={p.dark ? 'camOff' : 'cam'} s={22} /></button>
          </div>
        </div>
        <div className="dk-call-s">
          {p.asking ? (
            <>
              <h2>You ask</h2>
              {SCRIPT.map((t) => <p className="dk-call-q" key={t}>{t}</p>)}
              <h2 style={{ marginTop: 36 }}>Give a band</h2>
              {SKILLS.map(([k, label]) => <label className="dk-call-r" key={k}><span>{label}<b>{p.scores[k].toFixed(1)}</b></span><input type="range" min={1} max={9} step={0.5} value={p.scores[k]} onChange={(e) => p.onScore(k, Number(e.target.value))} /></label>)}
              <Btn wide busy={busy} onClick={async () => { setBusy(true); await p.onSend(); setBusy(false); }}>Send the band and swap</Btn>
            </>
          ) : (
            <><h2>You answer</h2><p className="dk-mut">Listen to the question and answer in full sentences. Two or three are enough at the start. Your partner gives you a band at the end, then you swap.</p></>
          )}
        </div>
      </div>
    </Focus>
  );
}

export const SpeakingPast = ({ calls, loading, average, onOpen, onNew }: { calls: any[]; loading: boolean; average: string; onOpen: (id: string) => void; onNew: () => void }) => (
  <Page>
    <Back onClick={onNew}>Speaking</Back>
    <H1 sub={!loading && calls.length > 0 ? `${calls.length} so far${Number(average) ? `, ${average} on average` : ''}` : undefined}>Past calls</H1>
    {!loading && calls.length === 0 && <Empty title="No calls yet" action={<Btn onClick={onNew}>Find a partner</Btn>}>Your bands show up here after the first one.</Empty>}
    {calls.map((c) => <Row key={c.id} lead={<Icon n="mic" />} title={c.started_at ? day(c.started_at) : 'Speaking call'} sub={c.started_at ? new Date(c.started_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : undefined} right={<strong className="dk-spk-n">{band(c.speaking_scores?.[0]?.overall_score)}</strong>} onClick={() => onOpen(c.id)} />)}
  </Page>
);

/** After the last part of a full IELTS mock. */
export const EnglishDone = ({ onNext }: { onNext: () => void }) => (
  <Notice title="That was the whole mock" actions={<Btn onClick={onNext}>Open history</Btn>}>Listening and reading are marked already. An examiner reads your writing, and your bands are ready within 2 working days.</Notice>
);
