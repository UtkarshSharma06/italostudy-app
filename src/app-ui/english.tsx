import type { ReactNode } from 'react';
import { Bar, Btn, Icon, IconBtn, Loading, Nums, Screen, Seg, Title } from './kit';

/* ---- reading, listening and writing tests ---- */
interface EnglishProps {
  type: 'reading' | 'listening' | 'writing'; loading: boolean; onBack: () => void; title: string; time: string; feedback: any;
  tab: string; setTab: (t: string) => void; at: number; total: number; source: any; html: (s: string) => string;
  questions: any[]; answer: (q: any) => ReactNode; onSave: (q: any) => void; onReport: (q: any) => void; answered: number;
  essay: string; setEssay: (v: string) => void; onNextPart: () => void; onFinish: () => void; busy: boolean;
  audio?: ReactNode; playing: boolean; onPlay: () => void; now: number; length: number; onSeek: (s: number) => void; clock: (s: number) => string; children?: ReactNode;
}
const SOURCE = { reading: 'Text', listening: 'Notes', writing: 'Task' };
const PART = { reading: 'text', listening: 'part', writing: 'task' };
export function EnglishTest(p: EnglishProps) {
  const words = p.essay.trim().split(/\s+/).filter(Boolean).length;
  const part = (n: number) => `${PART[p.type][0].toUpperCase()}${PART[p.type].slice(1)} ${n + 1}`;
  return (
    <Screen bar={<Bar title={{ reading: 'Reading', listening: 'Listening', writing: 'Writing' }[p.type]} onBack={p.onBack}>{!p.feedback && !p.loading && <span className="au-tleft"><Icon n="clock" s={18} />{p.time}</span>}</Bar>}
      foot={!p.loading && (
        <div className="au-cta">
          {p.type === 'listening' && <div className="au-play"><IconBtn n={p.playing ? 'pause' : 'playSolid'} label={p.playing ? 'Pause' : 'Play'} onClick={p.onPlay} /><span>{p.clock(p.now)}</span><input type="range" aria-label="Place in the recording" min={0} max={p.length || 100} step={1} value={p.now} onChange={(e) => p.onSeek(Number(e.target.value))} /><span>{p.clock(p.length)}</span></div>}
          <div className={p.type !== 'listening' && p.total > 1 ? 'is-two' : ''}>{p.type !== 'listening' && p.total > 1 && <Btn soft onClick={p.onNextPart}>{part((p.at + 1) % p.total)}</Btn>}<Btn busy={p.busy} disabled={!!p.feedback} onClick={p.onFinish}>{p.feedback ? 'Finished' : 'Finish'}</Btn></div>
        </div>
      )}>
      {p.audio}
      {p.loading ? <Loading /> : (
        <div className="au-pg">
          <Seg label="Show" items={[{ id: 'resource', label: SOURCE[p.type] }, { id: 'questions', label: p.type === 'writing' ? 'Your answer' : `Questions ${p.answered}/${p.questions.length}` }]} value={p.tab} onPick={p.setTab} />
          {p.feedback && (p.feedback.manual_pending ? <div className="au-note"><Icon n="clock" s={20} /><p>Your text is being marked. It takes about 2 days.</p></div> : (
            <section className="au-sec"><h2>Your score: {p.feedback.overall_score}</h2><Nums items={[{ n: p.feedback.task_achievement_score, t: 'task' }, { n: p.feedback.coherence_score, t: 'structure' }, { n: p.feedback.lexical_score, t: 'words' }, { n: p.feedback.grammar_score, t: 'grammar' }]} /><p className="au-mut au-pre au-gap-s">{p.feedback.feedback_text}</p></section>
          ))}
          {p.tab === 'resource' ? (
            <div className="au-gap">
              <Title sub={p.total > 1 ? `${part(p.at)} of ${p.total}` : undefined}>{p.type === 'writing' ? 'Write your answer to this' : p.title}</Title>
              {p.type === 'writing' ? <p className="au-body au-pre">{p.source?.prompt}</p> : <div className="au-body au-read" dangerouslySetInnerHTML={{ __html: p.html(p.source?.content || '') }} />}
              {p.source?.image_url && <div className="au-media"><img src={p.source.image_url} alt="Picture for this part" /></div>}
            </div>
          ) : p.type === 'writing' ? (
            <div className="au-gap"><textarea className="au-area au-essay" aria-label="Your answer" placeholder="Start writing" value={p.essay} onChange={(e) => p.setEssay(e.target.value)} readOnly={!!p.feedback} /><p className="au-mut">{words} {words === 1 ? 'word' : 'words'}</p></div>
          ) : p.questions.map((q, i) => (
            <div className="au-eq" key={q.id}>
              <header><b>Question {i + 1}</b><IconBtn n="flag" label={q.is_reported_by_user ? 'You reported this question' : 'Report this question'} on={q.is_reported_by_user} disabled={q.is_reported_by_user} onClick={() => p.onReport(q)} /><IconBtn n="mark" label={q.is_saved ? 'Remove from saved' : 'Save this question'} on={q.is_saved} disabled={q.is_saved && q.is_reported_by_user && !q.is_corrected} onClick={() => p.onSave(q)} /></header>
              <div className="au-old">{p.answer(q)}</div>
            </div>
          ))}
        </div>
      )}
      {p.children}
    </Screen>
  );
}
