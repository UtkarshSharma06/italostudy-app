import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { shareFile } from '@/lib/savePdf';
import { bookName, picture, type Book } from './books';
import { Btn, Empty, Icon, LinkBtn, Loading, Row, Section, Sheet, cx } from './kit';
import { buildStoreInvoiceHtml, formatInvoiceMoney } from './storeInvoice';

const db = supabase as any;

/* ---- the slider ---- */

export interface Banner { id: string; title?: string | null; image_url: string; mobile_image_url?: string | null; link_url?: string | null }

/** The banners from the store admin, the same ones the website shows. Moves on every five seconds until it is touched. */
export function Slides({ items, onOpen }: { items: Banner[]; /** What a banner opens, if it leads somewhere the app can show. */ onOpen: (b: Banner) => (() => void) | undefined }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (still || items.length < 2) return;
    const t = setInterval(() => {
      const el = track.current;
      if (!el || document.hidden) return;
      const next = (at + 1) % items.length;
      el.scrollTo({ left: (el.children[next] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft, behavior: 'smooth' });
    }, 5000);
    return () => clearInterval(t);
  }, [still, at, items.length]);
  return (
    <div className="au-slides" role="group" aria-label="News from the store">
      <div ref={track} onPointerDown={() => setStill(true)} onScroll={(e) => { const el = e.currentTarget; setAt(Math.min(items.length - 1, Math.round(el.scrollLeft / (el.children[0].clientWidth + 12)))); }}>
        {items.map((b, k) => {
          const go = onOpen(b);
          const img = (
            <picture>
              {b.mobile_image_url && <source media="(max-width: 599px)" srcSet={picture(b.mobile_image_url, 1000)} />}
              <img src={picture(b.image_url, 1600)} alt={b.title || `Store banner ${k + 1} of ${items.length}`} loading={k ? 'lazy' : undefined} />
            </picture>
          );
          return go ? <button type="button" key={b.id} onClick={go}>{img}</button> : <div key={b.id}>{img}</div>;
        })}
      </div>
      {items.length > 1 && <p aria-hidden>{items.map((b, k) => <i key={b.id} className={cx(k === at && 'is-on')} />)}</p>}
    </div>
  );
}

/* ---- saved books, kept under the website's own name ---- */

const SAVED = 'italostudy_wishlist';
const savedNow = (): { id: string }[] => { try { return JSON.parse(localStorage.getItem(SAVED) || '[]') || []; } catch { return []; } };
export function useSaved() {
  const [saved, setSaved] = useState(savedNow);
  const toggle = (b: Book) => {
    const next = saved.some((x) => x.id === b.id) ? saved.filter((x) => x.id !== b.id) : [...saved, { id: b.id, title: b.title, slug: b.slug, price: b.price, images: b.images }];
    localStorage.setItem(SAVED, JSON.stringify(next));
    setSaved(next);
  };
  return { ids: saved.map((x) => x.id), toggle };
}

/* ---- reviews ---- */

interface Review { id: string; user_name?: string | null; rating: number; title?: string | null; body?: string | null; created_at: string }
export const useReviews = (id: string) => useQuery({
  queryKey: ['app-store-reviews', id], staleTime: 10 * 60_000, placeholderData: undefined,
  queryFn: async () => {
    const { data, error } = await db.from('store_reviews').select('id, user_name, rating, title, body, created_at').eq('product_id', id).eq('is_approved', true).order('created_at', { ascending: false });
    if (error) throw error;
    return data as Review[];
  },
});
const Stars = ({ n }: { n: number }) => <span className="au-rate" role="img" aria-label={`${n} of 5 stars`}>{[1, 2, 3, 4, 5].map((k) => <i key={k} className={cx(k <= n && 'is-on')}><Icon n="star" s={17} /></i>)}</span>;

/** What students say about a book. People who own it can add theirs; the store admin decides what is shown. */
export function Reviews({ book, yours }: { book: Book; yours: boolean }) {
  const { user } = useAuth() as any;
  const { data: list } = useReviews(book.id);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  if (!list?.length && !yours) return null;
  const send = async () => {
    setBusy(true);
    const { error } = await db.from('store_reviews').insert({ product_id: book.id, user_id: user.id, user_name: user.user_metadata?.full_name || 'Student', rating, title: title.trim(), body: body.trim(), is_approved: false });
    setBusy(false);
    if (error) { toast.error('Your review wasn’t sent. Try again.'); return; }
    toast.success('Thanks. It appears here once we’ve read it.');
    setOpen(false); setRating(0); setTitle(''); setBody('');
  };
  return (
    <Section title="Reviews" right={yours && <LinkBtn onClick={() => setOpen(true)}>Write one</LinkBtn>}>
      {list?.length ? list.map((r) => <div className="au-rev" key={r.id}><Stars n={r.rating} />{r.title && <b>{r.title}</b>}{r.body && <p>{r.body}</p>}<small>{r.user_name || 'Student'}, {day(r.created_at)}</small></div>) : <p className="au-body">Nobody has written about this one yet.</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title="Your review">
        <div className="au-rate" role="radiogroup" aria-label="Stars">{[1, 2, 3, 4, 5].map((k) => <button type="button" key={k} role="radio" aria-checked={rating === k} aria-label={`${k} of 5`} className={cx(k <= rating && 'is-on')} onClick={() => setRating(k)}><Icon n="star" s={32} /></button>)}</div>
        <input className="au-area au-line au-gap-s" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="In a few words" aria-label="In a few words" />
        <textarea className="au-area au-gap-s" value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} placeholder="What helped you, what was missing?" aria-label="Your review" />
        <Btn className="au-gap-s" busy={busy} disabled={!rating || !body.trim()} onClick={send}>Send</Btn>
      </Sheet>
    </Section>
  );
}

/* ---- orders ---- */

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const STATUS: Record<string, string> = { paid: 'Paid', shipped: 'Sent', delivered: 'Delivered', refunded: 'Refunded' };

/** Every store order of this student, from the app and from the website, with the website's invoice. */
export function Orders({ all, plan, onOpen, onMine }: { all: Map<string, Book>; /** How many books come with their plan. */ plan: number; onOpen: (b: Book) => void; onMine: () => void }) {
  const { user, profile } = useAuth() as any;
  const client = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['app-store-orders', user?.id], enabled: Boolean(user?.id), retry: false, placeholderData: undefined, staleTime: 0,
    queryFn: async () => {
      const { data: rows, error } = await db.from('store_orders').select('*, order_items:store_order_items ( id, quantity, unit_price, product:store_products ( id, title, type, images, is_bundle, bundle_items ) )')
        .eq('user_id', user.id).in('status', Object.keys(STATUS)).order('created_at', { ascending: false });
      if (error) throw error;
      return rows as any[];
    },
  });
  useEffect(() => {
    const again = () => client.invalidateQueries({ queryKey: ['app-store-orders'] });
    window.addEventListener('books-changed', again);
    return () => window.removeEventListener('books-changed', again);
  }, [client]);
  if (isLoading) return <Loading />;
  if (!data) return <Empty icon="wifi" title="Your orders didn’t load" action={<Btn onClick={() => refetch()}>Try again</Btn>}>Check your internet.</Empty>;
  const invoice = (o: any) => shareFile(`ItaloStudy-invoice-${o.id.slice(0, 8).toUpperCase()}.html`, buildStoreInvoiceHtml({
    ...o, bundleProducts: Object.fromEntries(all),
    customer: {
      name: o.shipping_address?.name || `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() || profile?.display_name || 'Valued Customer',
      email: user.email || profile?.email, phone: o.shipping_address?.phone || profile?.phone_number,
    },
  }, 'https://store.italostudy.com')).catch(() => { toast.error('The invoice didn’t open. Try again.'); });
  if (!data.length && !plan) return <Empty icon="bag" title="No orders yet">Books you buy here or on the website are listed here.</Empty>;
  return (
    <>
      {plan > 0 && <div className="au-list"><Row icon="blog" title="Books with your plan" sub={`${plan} ${plan === 1 ? 'book' : 'books'}`} onClick={onMine} /></div>}
      {data.map((o) => {
        const google = o.payment_gateway === 'google_play';
        const paid = Number(o.regional_amount) > 0 && o.regional_currency ? formatInvoiceMoney(o.regional_amount, o.regional_currency) : formatInvoiceMoney(o.total_amount, o.currency);
        return (
          <div className="au-order" key={o.id}>
            <div className="au-order-h"><b>{day(o.created_at)}</b><b>{paid}</b></div>
            <p>Order {o.id.slice(0, 8).toUpperCase()}, {STATUS[o.status].toLowerCase()}</p>
            <div className="au-list">{(o.order_items || []).filter((x: any) => x.product).map((x: any) => {
              const b = all.get(x.product.id);
              return <Row key={x.id} lead={<Thumb src={x.product.images?.[0]} />} title={bookName(x.product)[0]} sub={bookName(x.product)[1]} onClick={b ? () => onOpen(b) : undefined} />;
            })}</div>
            {o.status === 'refunded' ? <p className="au-body">The money went back to the way you paid.</p> : google ? <p className="au-body">Google sent the receipt to your email.</p> : <LinkBtn onClick={() => invoice(o)}>Invoice</LinkBtn>}
          </div>
        );
      })}
    </>
  );
}

export const Thumb = ({ src }: { src?: string }) => <span className="au-bthumb">{src ? <img src={picture(src, 160)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Icon n="blog" />}</span>;
