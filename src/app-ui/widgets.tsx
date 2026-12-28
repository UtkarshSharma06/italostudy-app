import { useNavigate } from 'react-router-dom';
import { bookName, picture, useBookPrices, type Book } from './books';
import { Icon, LinkBtn, Note, Row, Section } from './kit';

export interface Card { key: string; img?: string | null; title: string; sub?: React.ReactNode; onClick?: () => void; href?: string; play?: boolean; locked?: boolean }

/** A row of covers that scrolls sideways. */
export const Strip = ({ title, onAll, cards, wide }: { title: string; onAll?: () => void; cards: Card[]; wide?: boolean }) => (
  <Section title={title} right={onAll && <LinkBtn onClick={onAll}>View all</LinkBtn>}>
    <div className={`au-strip ${wide ? 'is-wide' : ''}`}>
      {cards.map((c) => {
        const inside = (
          <>
            <i>{c.img ? <img src={c.img} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Icon n="cap" s={28} />}{(c.play || c.locked) && <em><Icon n={c.locked ? 'lock' : 'playSolid'} s={18} /></em>}</i>
            <b>{c.title}</b>
            {c.sub && <small>{c.sub}</small>}
          </>
        );
        return c.href
          ? <a key={c.key} href={c.href} target="_blank" rel="noopener noreferrer">{inside}</a>
          : <div key={c.key} role="button" tabIndex={0} onClick={c.onClick} onKeyDown={(e) => { if (e.key === 'Enter') c.onClick?.(); }}>{inside}</div>;
      })}
    </div>
  </Section>
);

/** Books from the store on the home screen. */
export function BookStrip({ books }: { books: Book[] }) {
  const navigate = useNavigate();
  const { price } = useBookPrices(books);
  return (
    <Strip title="Recommended for you" onAll={() => navigate('/bookstore')}
      cards={books.map((b) => ({ key: b.id, img: b.images?.[0] && picture(b.images[0], 360), title: bookName(b)[0], sub: price(b), onClick: () => navigate(`/bookstore/${b.id}`) }))} />
  );
}

interface Task { name: string; topic: string; minsPerDay: number; practiceLink: string; completed: boolean; autoCompleted: boolean; questionsAnsweredToday: number; isCarryover: boolean; isWeakSpot: boolean; isReview: boolean }
interface PlanProps { daysLeft: number; phase: string; tasks: Task[]; goal: number; onToggle: (name: string) => void; onHow: () => void; onRemove: () => void }

/** Today's tasks from the study planner. */
export function TodaysPlan({ daysLeft, phase, tasks, goal, onToggle, onHow, onRemove }: PlanProps) {
  const navigate = useNavigate();
  const done = tasks.filter((t) => t.completed).length;
  return (
    <Section title="Today’s plan" right={<LinkBtn onClick={() => navigate('/mobile/study-planner')}>Edit</LinkBtn>}>
      <div className="au-ends" style={{ margin: '-6px 0 8px' }}><span>{phase}, {daysLeft} days left</span><span>{done} of {tasks.length} done</span></div>
      <div className="au-list">
        {tasks.map((t) => {
          const notes = [t.topic, !t.completed && t.questionsAnsweredToday > 0 && `${t.questionsAnsweredToday} of ${goal} questions`, !t.completed && t.isCarryover && 'missed yesterday', !t.completed && t.isWeakSpot && 'needs work'].filter(Boolean).join(', ');
          return (
            <Row key={t.name} title={t.name} sub={notes}
              lead={<button type="button" role="checkbox" aria-checked={t.completed} aria-label={`${t.name} done`} disabled={t.autoCompleted} className={`au-box ${t.completed ? 'on' : ''}`} onClick={() => onToggle(t.name)}>{t.completed && <Icon n="ok" s={16} w={2.6} />}</button>}
              right={t.completed ? <small>{t.minsPerDay} min</small> : <LinkBtn onClick={() => navigate(t.practiceLink)}>{t.minsPerDay} min<Icon n="go" s={16} w={2} /></LinkBtn>} />
          );
        })}
      </div>
      {done === 0 && tasks.length > 0 && <Note>A subject ticks itself off once you answer {goal} of its questions.</Note>}
      <div className="au-ends" style={{ marginTop: 14 }}><LinkBtn onClick={onHow}>How this plan works</LinkBtn><LinkBtn onClick={onRemove}>Remove plan</LinkBtn></div>
    </Section>
  );
}

export const NoPlanYet = () => {
  const navigate = useNavigate();
  return <div className="au-list au-more"><Row icon="cal" title="Study plan" sub="A daily schedule built from the syllabus" onClick={() => navigate('/mobile/study-planner')} /></div>;
};

