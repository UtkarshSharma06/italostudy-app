import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Btn, cx, Icon, Lk } from './kit';
import { bookName, firstLine, openStore, picture, type Book } from './shop';

const STAY = 6000;

/** The first sentence, ended at a natural break when it runs long, so no line stops mid-thought. */
const brief = (text?: string | null) => {
  const t = firstLine(text, 88);
  if (!t.endsWith('…')) return t;
  return /.{30}[:;]\s/.test(t) ? `${t.split(/[:;]\s/)[0]}.` : `${t.replace(/(,| designed| built| written| with| that| which| so)\s(?!.*(,| designed| built| written| with| that| which| so)\s).*$/, '').replace(/…$/, '')}.`;
};

/** The student's books, one after another. It waits while the mouse or the keyboard is on it, and stops for good once a book is picked. */
export function BookTurner({ books, has, price, label }: { books: Book[]; has: (b: Book) => boolean; price: (b: Book) => string; label: (b: Book) => string }) {
  const navigate = useNavigate();
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [held, setHeld] = useState(false);
  const n = books.length;
  const now = at % n;
  useEffect(() => {
    if (!on || held || n < 2) return;
    const id = window.setInterval(() => { if (!document.hidden) setAt((k) => (k + 1) % n); }, STAY);
    return () => window.clearInterval(id);
  }, [on, held, n]);
  const pick = (k: number) => { setAt(k); setOn(false); };
  return (
    <section className="dk-card dk-turn" aria-roledescription="carousel" aria-label="Books for your exam" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHeld(false); }}>
      <div className="p" aria-hidden="true">{books.map((b, k) => {
        const d = (k - now + n) % n;
        return <img key={b.id} src={picture(b.images![0], 480)} alt="" data-d={d < 3 ? d : d === n - 1 ? 'out' : 'in'} style={{ zIndex: n - d + (d === n - 1 && n > 3 ? n : 0) }} />;
      })}</div>
      <div className="i">
        <div className="w" aria-live={on && !held ? 'off' : 'polite'}>{books.map((b, k) => {
          const own = has(b);
          return (
            <div key={b.id} className={cx(k === now && 'is-on')} aria-hidden={k !== now}>
              <p>{label(b)}</p>
              <h3>{bookName(b)[0].replace(/^CEnT-S\s*(20\d\d)?\s*/i, '').replace(/ Theory Textbook$/i, '').replace(/^\w+$/, '$& textbook')}</h3>
              <p>{brief(b.description)}</p>
              <div className="dk-buy">{own ? <Btn onClick={() => navigate('/bookstore')}>Open the book</Btn> : <><strong>{price(b)}</strong><Btn onClick={() => openStore(b)}>Buy the book</Btn></>}</div>
              {!own && b.sample_url && <Lk onClick={() => window.open(b.sample_url!, '_blank', 'noopener,noreferrer')}>See a sample</Lk>}
            </div>
          );
        })}</div>
        {n > 1 && <div className="d">
          {books.map((b, k) => <button key={b.id} type="button" aria-label={bookName(b)[0]} aria-current={k === now} onClick={() => pick(k)}><i /></button>)}
          <button type="button" className="z" aria-label={on ? 'Stop turning' : 'Turn the books'} title={on ? 'Stop turning' : 'Turn the books'} onClick={() => setOn(!on)}><Icon n={on ? 'pause' : 'turn'} s={17} /></button>
        </div>}
      </div>
    </section>
  );
}
