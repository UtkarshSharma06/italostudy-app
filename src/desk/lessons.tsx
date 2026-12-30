import { useState, type ReactNode } from 'react';
import DOMPurify from 'dompurify';
import { MathText } from '@/components/MathText';
import { ReportQuestionDialog } from '@/components/ReportQuestionDialog';
import { getEmbedUrl, isEmbeddable } from '@/lib/url';
import { Area, Avatar, Back, Btn, cx, day, Empty, H1, H2, Icon, IconBtn, Lk, Meter, Page, Row, Search, subjectArt } from './kit';
import { Checked, Focus, Leave, Notice } from './test';
import './lessons.css';

/** Exams first, then the subjects of one exam. */
export const LearnPick = ({ title, items, onPick }: { title: string; items: any[]; onPick: (x: any) => void }) => (
  <Page>
    <H1 sub="Short lessons and texts, with a quiz after each part.">{title}</H1>
    {items.length === 0 && <Empty title="No lessons here yet">We’ll add them soon.</Empty>}
    <div className="dk-lp">
      {items.map((x) => {
        const art = subjectArt(x.name);
        return <button key={x.id} type="button" onClick={() => onPick(x)}><span>{art ? <img src={art} alt="" /> : <Icon n="book" s={40} w={1.4} />}</span><b>{x.name}</b>{x.description && <small>{x.description}</small>}</button>;
      })}
    </div>
  </Page>
);

const isDoc = (v: any) => v.content_type === 'doc' || v.content_type === 'article' || !(v.video_url && v.video_url.trim().length > 5);
const File = ({ href, children }: { href?: string; children: ReactNode }) => (href ? <a className="dk-lk" href={href} target="_blank" rel="noopener noreferrer"><Icon n="down" s={18} />{children}</a> : null);
const Quiz = ({ has, done, onClick, children = 'Take the quiz' }: { has?: boolean; done?: boolean; onClick: () => void; children?: ReactNode }) => (has ? <Btn q sm onClick={onClick}>{done && <Icon n="ok" s={16} w={2.6} />}{done ? 'Take the quiz again' : children}</Btn> : null);

interface UnitProps {
  course: string; units: any[]; unit: any; locked: (i: number) => boolean; onUnit: (u: any, i: number) => void; onBack: () => void; onNext?: () => void;
  parts: any[]; query: string; setQuery: (q: string) => void; seen: Set<string>;
  has: Record<'topics' | 'units' | 'subunits', Record<string, boolean>>; passed: Record<'topics' | 'units' | 'subunits', Record<string, boolean>>;
  onQuiz: (id: string, level: 'topic' | 'unit' | 'subunit', x: any) => void; onOpen: (v: any, parent: any) => void;
}
export function LearnUnit(p: UnitProps) {
  const { unit } = p;
  const lesson = (v: any, parent: any) => <Row key={v.id} lead={<Icon n={isDoc(v) ? 'file' : 'play'} />} title={v.title} right={p.seen.has(v.id) ? <span className="dk-ok"><Icon n="ok" s={18} w={2.3} />Done</span> : undefined} onClick={() => p.onOpen(v, parent)} />;
  const at = p.units.findIndex((u) => u.id === unit?.id);
  return (
    <Page>
      <Back onClick={p.onBack}>All subjects</Back>
      {unit ? <H1 sub={unit.description || p.course} right={p.has.topics[unit.id] ? <Btn onClick={() => p.onQuiz(unit.id, 'topic', unit)}>{p.passed.topics[unit.id] ? 'Take the unit quiz again' : 'Take the unit quiz'}</Btn> : undefined}>{unit.name}</H1> : <H1>{p.course}</H1>}
      {p.units.length === 0 ? <Empty title="No lessons here yet">We’ll add them soon.</Empty> : (
        <div className="dk-lu">
          <div>
            <div className="dk-lu-b"><Search value={p.query} onChange={p.setQuery} placeholder="Search this unit" /><File href={unit?.resource_url}>{unit?.resource_title || 'Files for this unit'}</File></div>
            {p.parts.length === 0 && <p className="dk-mut" style={{ padding: '30px 0' }}>{p.query ? `Nothing here for “${p.query}”.` : 'This unit has no lessons yet.'}</p>}
            {p.parts.map((t) => (
              <section className="dk-sec" key={t.id}>
                <H2 right={<><File href={t.resource_url}>Files</File><Quiz has={p.has.units[t.id]} done={p.passed.units[t.id]} onClick={() => p.onQuiz(t.id, 'unit', t)} /></>}>{t.name}</H2>
                {(t.directContent || []).map((v: any) => lesson(v, t))}
                {(t.subunits || []).map((s: any) => (
                  <div key={s.id} className="dk-lu-s">
                    <div><h3>{s.name}</h3><File href={s.resource_url}>Files</File><Quiz has={p.has.subunits[s.id]} done={p.passed.subunits[s.id]} onClick={() => p.onQuiz(s.id, 'subunit', s)} /></div>
                    {(s.content || []).map((v: any) => lesson(v, s))}
                  </div>
                ))}
              </section>
            ))}
            {p.onNext && at < p.units.length - 1 && <Btn q style={{ marginTop: 30 }} onClick={p.onNext}>Next unit: {p.units[at + 1].name}</Btn>}
          </div>
          <nav aria-label="Units"><h2>Units</h2>
            {p.units.map((u, i) => <button key={u.id} type="button" aria-current={u.id === unit?.id || undefined} onClick={() => p.onUnit(u, i)}><i>{i + 1}</i><span>{u.name}</span>{p.locked(i) && <Icon n="lock" s={18} />}</button>)}
          </nav>
        </div>
      )}
    </Page>
  );
}

const TAGS = ['p', 'br', 'strong', 'em', 'u', 's', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'a', 'img', 'blockquote', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'div', 'span', 'figure', 'figcaption'];
const Text = ({ t }: { t: string }) => (/<\/?[a-z][\s\S]*>/i.test(t)
  ? <MathText isHtml className="dk-lt" content={DOMPurify.sanitize(t, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'target', 'rel'] })} />
  : <div className="dk-lt">{t.split('\n').filter((l) => l.trim()).map((l, i) => <p key={i}>{l}</p>)}</div>);

interface LessonProps {
  unit: string; lesson: any; all: any[]; seen: Set<string>; onPick: (v: any) => void; onBack: () => void; next?: any;
  comments: any[]; me?: string; text: string; setText: (t: string) => void; replyTo: any; setReplyTo: (c: any) => void; onSend: () => void; onDelete: (id: string) => void;
}
export function LearnLesson(p: LessonProps) {
  const v = p.lesson;
  const doc = isDoc(v);
  const url = doc ? v.video_url || v.resource_url : v.video_url;
  const embed = isEmbeddable(url);
  const name = (c: any) => c.profiles?.display_name || 'Student';
  const comment = (c: any, reply?: boolean) => (
    <div className={cx('dk-lc', reply && 'is-r')} key={c.id}>
      <Avatar name={name(c)} src={c.profiles?.avatar_url} s={36} />
      <div><p><b>{name(c)}</b><span className="dk-mut">{day(c.created_at)}</span></p><p>{c.comment_text}</p>
        <div>{!reply && <Lk onClick={() => { p.setReplyTo(c); document.getElementById('dk-lc-in')?.focus(); }}>Reply</Lk>}{p.me === c.user_id && <Lk onClick={() => p.onDelete(c.id)}>Delete</Lk>}</div></div>
    </div>
  );
  return (
    <Page>
      <Back onClick={p.onBack}>{p.unit}</Back>
      <H1 right={<><File href={v.resource_url}>Files</File>{p.next && <Btn onClick={() => p.onPick(p.next)}>Next lesson</Btn>}</>}>{v.title}</H1>
      <div className="dk-lu">
        <div>
          {doc && v.text_content ? <Text t={v.text_content} />
            : url && embed ? <div className={cx('dk-lv', doc && 'is-doc')}><iframe src={getEmbedUrl(url)} title={v.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>
              : <Empty title={url ? 'This one opens in a new tab' : 'This lesson is empty for now'} action={url ? <Btn onClick={() => window.open(url, '_blank', 'noopener')}>Open it</Btn> : undefined}>{url ? 'Its owner doesn’t let us show it here.' : 'We’ll add it soon.'}</Empty>}
          {v.description && <p className="dk-lu-d">{v.description}</p>}
          <section className="dk-sec">
            <H2>Comments</H2>
            {p.replyTo && <p className="dk-lc-to">Reply to {name(p.replyTo)}<Lk onClick={() => p.setReplyTo(null)}>Cancel</Lk></p>}
            <Area id="dk-lc-in" value={p.text} onChange={(e) => p.setText(e.target.value)} placeholder="Ask something about this lesson" aria-label="Your comment" rows={3} />
            <Btn style={{ margin: '12px 0 20px' }} disabled={!p.text.trim()} onClick={p.onSend}>{p.replyTo ? 'Send reply' : 'Send'}</Btn>
            {p.comments.filter((c) => !c.parent_id).map((c) => <div key={c.id}>{comment(c)}{p.comments.filter((r) => r.parent_id === c.id).map((r) => comment(r, true))}</div>)}
          </section>
        </div>
        <nav aria-label="Lessons"><h2>In this unit</h2>
          {p.all.map((x, i) => <button key={x.id} type="button" aria-current={x.id === v.id || undefined} onClick={() => p.onPick(x)}><i>{p.seen.has(x.id) ? <Icon n="ok" s={15} w={2.8} /> : i + 1}</i><span>{x.title}</span></button>)}
        </nav>
      </div>
    </Page>
  );
}

interface QuizProps { name?: string; questions: any[]; at: number; answers: number[]; over: boolean; onAnswer: (i: number) => void; onAgain: () => void; onLeave: () => void; onReport: (id: string, reason: string) => Promise<void> | void }
export function LearnQuiz(p: QuizProps) {
  const [report, setReport] = useState<any>(null);
  const q = p.questions[p.at];
  const leave = <Leave label={p.name || 'Quiz'} onClick={p.onLeave} />;
  if (!q) return <Notice title="No quiz here yet" actions={<Btn onClick={p.onLeave}>Back to the unit</Btn>}>We’ll add the questions soon.</Notice>;
  const right = p.questions.filter((x, i) => p.answers[i] === x.correct_index).length;
  if (p.over) {
    return (
      <Focus scroll left={leave} right={<Btn q sm onClick={p.onAgain}>Try again</Btn>}>
        <div className="dk-lq">
          <h1>{right} of {p.questions.length} right</h1>
          <Meter v={(right / p.questions.length) * 100} n={Math.max(20, p.questions.length)} w="100%" h={36} />
          {p.questions.map((x, i) => (
            <section key={x.id}>
              <div className="dk-qt"><span>Question {i + 1}</span><button type="button" onClick={() => setReport(x)}><Icon n="warn" s={19} />Report</button></div>
              <MathText className="dk-qh is-small" content={x.question_text || ''} />
              <Checked options={x.options || []} correct={x.correct_index} chosen={p.answers[i]} />
              {x.explanation && <div className="dk-lq-w"><b>Why</b><MathText content={x.explanation} /></div>}
            </section>
          ))}
          <Btn onClick={p.onLeave}>Back to the unit</Btn>
        </div>
        <ReportQuestionDialog isOpen={Boolean(report)} onOpenChange={(o) => !o && setReport(null)} onReport={async (r: string, d?: string) => { await p.onReport(report.id, d ? `${r}: ${d}` : r); setReport(null); }} />
      </Focus>
    );
  }
  return (
    <Focus left={leave} mid={<span className="dk-mut">Question {p.at + 1} of {p.questions.length}</span>}>
      <div className="dk-qb is-solo"><div className="dk-qs">
        <MathText className="dk-qh" content={q.question_text || ''} />
        <div className="dk-ops" role="group" aria-label="Answers">
          {(q.options || []).map((o: string, k: number) => <button key={k} type="button" className={cx('dk-op', p.answers[p.at] === k && 's')} aria-pressed={p.answers[p.at] === k} onClick={() => p.onAnswer(k)}><i>{'ABCDEFGHIJ'[k]}</i><MathText content={o || ''} /></button>)}
        </div>
        <p className="dk-mut" style={{ marginTop: 22 }}>The next question opens as soon as you answer.</p>
      </div></div>
    </Focus>
  );
}
