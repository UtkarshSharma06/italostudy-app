import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import type { PurchasedBookItem } from '@/hooks/usePurchasedBooks';
import { Back, Btn, cx, day, Empty, H1, H2, Icon, Lk, Loading, Page, Pills, Search } from './kit';
import { bookName, picture, STORE, useMoney, type Book } from './shop';
import './mocks.css';
import './courses.css';
import './store.css';

const go = (url: string) => window.open(url, '_blank', 'noopener,noreferrer');
const Pic = ({ src, w, className, alt = '' }: { src?: string | null; w: number; className?: string; alt?: string }) => (src ? <img className={className} src={picture(src, w)} alt={alt} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : null);

interface StoreProps {
  loading: boolean; list: Book[]; byId: Map<string, Book>; owned: (b: Book) => PurchasedBookItem | undefined; ownedCount: number; exam: string;
  groups: { id: string; name: string }[]; group: string; setGroup: (g: string) => void; search: string; setSearch: (s: string) => void; sort: string; setSort: (s: any) => void;
  inPlus: Set<string>; hasPlus: boolean; onPlans: () => void; book?: string | null; orders: boolean; open: (to: { book?: string; view?: string }) => void;
}
export function Store(p: StoreProps) {
  const money = useMoney();
  const price = (b: Book) => (Number(b.price) > 0 ? money.text(Number(b.price)) : 'Free');
  const was = (b: Book) => (Number(b.discount_price) > Number(b.price) && Number(b.price) > 0 ? money.text(Number(b.discount_price)) : undefined);
  const page = (b: Book) => `${STORE}/${encodeURIComponent((b.slug || b.id).trim())}`;
  const read = (b: Book) => { const o = p.owned(b); go(`${STORE}/orders?${o?.orderId ? `order=${encodeURIComponent(o.orderId)}&` : ''}product=${encodeURIComponent(b.id)}`); };
  const inside = (b: Book) => (b.is_bundle ? (b.bundle_items || []).map((x) => p.byId.get(x)).filter(Boolean) as Book[] : []);
  if (p.loading) return <Loading />;
  if (p.orders) return <Orders read={(id, order) => go(`${STORE}/orders?${order ? `order=${encodeURIComponent(order)}&` : ''}product=${encodeURIComponent(id)}`)} back={() => p.open({})} />;
  if (p.book) {
    const b = [...p.byId.values()].find((x) => x.slug === p.book || x.id === p.book);
    if (!b) return <Page><Back onClick={() => p.open({})}>Book store</Back><Empty title="This book isn’t in the store any more" action={<Btn onClick={() => p.open({})}>See the store</Btn>} /></Page>;
    return <Product key={b.id} b={b} yours={Boolean(p.owned(b))} price={price} was={was(b)} parts={inside(b)} owned={(x) => Boolean(p.owned(x))} inPlus={p.inPlus.has(b.id) && !p.hasPlus} onPlans={p.onPlans} open={p.open} buy={(x) => go(page(x))} read={read}
      bundle={[...p.byId.values()].filter((x) => x.is_bundle && x.bundle_items?.includes(b.id) && !p.owned(x)).sort((x, y) => (x.bundle_items!.length - y.bundle_items!.length))[0]} byId={p.byId} money={money} />;
  }
  // The student's own exam comes first.
  const own = (b: Book) => Number(Boolean(p.exam) && b.title.toLowerCase().includes(p.exam));
  const list = p.group === 'all' && p.sort === 'featured' ? [...p.list].sort((a, b) => own(b) - own(a)) : p.list;
  const star = p.group === 'all' && !p.search ? [...p.byId.values()].filter((b) => b.is_bundle && b.images?.[0] && !p.owned(b) && p.exam && b.title.toLowerCase().includes(p.exam)).sort((a, b) => Number(b.price) - Number(a.price))[0] : undefined;
  return (
    <Page>
      <H1 right={<><Search value={p.search} onChange={p.setSearch} placeholder="Search books and mocks" w={280} /><Btn q onClick={() => p.open({ view: 'orders' })}>My orders</Btn></>}>Book store</H1>
      {star && <section className="dk-shb"><div><h2>{bookName(star)[0]}</h2><p>{bookName(star)[1]}</p><Btn style={{ background: '#14102a', color: '#fff' }} onClick={() => p.open({ book: star.slug || star.id })}>Get the bundle, {price(star)}</Btn></div><Pic src={star.images?.[0]} w={600} /></section>}
      <div className="dk-shp">
        <Pills label="Show" items={[{ id: 'all', label: 'All' }, ...(p.ownedCount ? [{ id: 'owned', label: `Yours ${p.ownedCount}` }] : []), ...p.groups.map((g) => ({ id: g.id, label: g.name.replace(/cent-s/i, 'CEnT-S').replace(/mocks/i, 'mocks') }))]} value={p.group} onPick={(g) => p.setGroup(String(g))} />
        <label className="dk-sort"><select aria-label="Sort" value={p.sort} onChange={(e) => p.setSort(e.target.value)}><option value="featured">Featured</option><option value="price_low">Cheapest first</option><option value="price_high">Most expensive first</option></select><Icon n="down2" s={18} /></label>
      </div>
      {list.length ? (
        <div className="dk-bks">{list.map((b) => { const mine = p.owned(b); const [name, facts] = bookName(b); return (
          <button key={b.id} type="button" onClick={() => p.open({ book: b.slug || b.id })}><span className="dk-cov"><Pic src={b.images?.[0]} w={560} /></span><span className="t"><b>{name}</b><span className={mine ? 'y' : undefined}>{mine ? 'Yours' : price(b)}</span></span><small>{facts}{!mine && was(b) && <s style={{ float: 'right' }}>{was(b)}</s>}</small></button>
        ); })}</div>
      ) : <Empty title={p.search ? 'No book with that name' : 'No books here yet'} action={p.search ? <Btn q onClick={() => p.setSearch('')}>Clear the search</Btn> : undefined}>{p.search ? 'Check the spelling or try a shorter word.' : 'They show up here when they’re ready.'}</Empty>}
      {p.inPlus.size > 0 && !p.hasPlus && <section className="dk-pb" style={{ marginTop: 48 }}><div><h2>Every book, every course, one year</h2><p>Global Plus opens all of these and everything in Global.</p></div><Btn white onClick={p.onPlans}>See Global Plus</Btn></section>}
    </Page>
  );
}

interface ProductProps { b: Book; yours: boolean; price: (b: Book) => string; was?: string; parts: Book[]; owned: (b: Book) => boolean; inPlus: boolean; onPlans: () => void; open: StoreProps['open']; buy: (b: Book) => void; read: (b: Book) => void; bundle?: Book; byId: Map<string, Book>; money: ReturnType<typeof useMoney> }
function Product({ b, yours, price, was, parts, owned, inPlus, onPlans, open, buy, read, bundle, byId, money }: ProductProps) {
  const [at, setAt] = useState(0);
  const pics = b.images || [];
  const points = (b.whats_included || []).map((f) => f.replace(/^[^\p{L}\p{N}]+/u, '').trim()).filter(Boolean).slice(0, 6);
  const [name, facts] = bookName(b);
  const each = bundle ? (bundle.bundle_items || []).map((x) => byId.get(x)).filter(Boolean) as Book[] : [];
  const sum = each.reduce((a, x) => a + money.local(Number(x.price)).amount, 0);
  const all = bundle && money.local(Number(bundle.price));
  return (
    <Page><Back onClick={() => open({})}>Book store</Back>
      <div className="dk-pd">
        <div><Pic className="im" src={pics[at]} w={1000} alt={`${name}, picture ${at + 1}`} />
          {(pics.length > 1 || b.sample_url) && <div className="dk-tmb">{pics.map((src, k) => <button key={src} type="button" className={cx(k === at && 'on')} aria-label={`Picture ${k + 1}`} aria-pressed={k === at} onClick={() => setAt(k)}><Pic src={src} w={160} /></button>)}{b.sample_url && <button type="button" className="sm" onClick={() => go(b.sample_url!)}>See a sample</button>}</div>}
        </div>
        <div><h1>{name}</h1><p className="fa">{facts}</p>
          {yours ? <><p className="dk-right" style={{ fontSize: 18, fontWeight: 600, margin: '22px 0' }}>It’s yours</p><div className="bs"><Btn lg onClick={() => read(b)}>Open it</Btn><Btn q lg onClick={() => open({ view: 'orders' })}>My orders</Btn></div></>
            : <><div className="dk-pr2">{price(b)}{was && <s>{was}</s>}</div><div className="bs"><Btn lg onClick={() => buy(b)}>{b.is_bundle ? 'Buy the bundle' : 'Buy the book'}</Btn>{inPlus && <Btn q lg onClick={onPlans}>Included in Global Plus</Btn>}</div></>}
          {points.length > 0 && <div className="dk-pts">{points.map((f) => <p key={f}><Icon n="ok" s={21} w={2.2} />{f}</p>)}</div>}
        </div>
      </div>
      {bundle && all && !yours && <section className="dk-bun"><span aria-hidden="true">{each.slice(0, 6).map((x) => <Pic key={x.id} src={x.images?.[0]} w={220} />)}</span><div><h3>{each.length === (bundle.bundle_items || []).length ? `All ${each.length}` : bookName(bundle)[0]} for {all.text}</h3>{sum > all.amount && <p>{money.sum(sum, all.currency)} if you buy them one by one</p>}</div><Btn onClick={() => open({ book: bundle.slug || bundle.id })}>See the bundle</Btn></section>}
      {parts.length > 0 && <section className="dk-sec"><H2>In this bundle</H2><div className="dk-bks">{parts.map((x) => <button key={x.id} type="button" onClick={() => open({ book: x.slug || x.id })}><span className="dk-cov"><Pic src={x.images?.[0]} w={560} /></span><span className="t"><b>{bookName(x)[0]}</b><span className={owned(x) ? 'y' : undefined}>{owned(x) ? 'Yours' : price(x)}</span></span><small>{bookName(x)[1]}</small></button>)}</div></section>}
      {b.description && <section className="dk-sec"><H2>About</H2><p className="dk-abt">{b.description.trim()}</p></section>}
      {(b.faqs?.length ?? 0) > 0 && <section className="dk-sec"><H2>Questions</H2>{b.faqs!.map((q) => <div className="dk-qa" key={q.question}><b>{q.question.replace(/^\d+\.\s*/, '')}</b><p>{q.answer}</p></div>)}</section>}
    </Page>
  );
}

const STATUS = ['paid', 'shipped', 'delivered'];
function Orders({ read, back }: { read: (id: string, order?: string) => void; back: () => void }) {
  const { user } = useAuth() as any;
  const money = useMoney();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['desk_orders', user?.id], enabled: Boolean(user?.id), retry: 1,
    queryFn: async () => {
      const { data: rows, error } = await (supabase as any).from('store_orders').select('*, order_items:store_order_items ( id, unit_price, product:store_products ( id, title, images, is_bundle, bundle_items ) )').eq('user_id', user.id).in('status', STATUS).order('created_at', { ascending: false });
      if (error) throw error;
      return rows as any[];
    },
  });
  useEffect(() => { window.scrollTo(0, 0); }, []);
  if (isLoading) return <Loading />;
  const items = (data || []).flatMap((o) => (o.order_items || []).filter((x: any) => x.product).map((x: any, k: number, l: any[]) => ({ ...x, order: o, paid: l.length > 1 ? undefined : Number(o.regional_amount) > 0 && o.regional_currency ? money.sum(Number(o.regional_amount), o.regional_currency) : money.sum(Number(o.total_amount), o.currency || 'EUR') })));
  const last = items[0];
  return (
    <Page><Back onClick={back}>Book store</Back>
      <H1 sub="Your books open in the store reader, with your name on each page.">My orders</H1>
      {!data ? <Empty title="Your orders didn’t load" action={<Btn onClick={() => refetch()}>Try again</Btn>}>Check your internet and try again.</Empty> : !last ? <Empty title="No orders yet" action={<Btn onClick={back}>See the books</Btn>}>Books and mock packs you buy are listed here.</Empty> : <>
        <div className="dk-ord"><Pic src={last.product.images?.[0]} w={600} /><div><p>Your latest</p><h2>{bookName(last.product)[0]}</h2><p style={{ marginBottom: 22 }}>{bookName(last.product)[1]}</p><Btn lg onClick={() => read(last.product.id, last.order.id)}>Open it</Btn></div></div>
        <table className="dk-tbl dk-otb"><thead><tr><th>Item</th><th>Bought</th><th>Paid</th><th /></tr></thead><tbody>{items.map((x) => <tr key={x.id}><td><span className="it"><Pic src={x.product.images?.[0]} w={140} /><b>{bookName(x.product)[0]}</b></span></td><td className="dk-mut">{day(x.order.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}</td><td>{x.paid || 'In one order'}</td><td className="n"><Lk onClick={() => read(x.product.id, x.order.id)}>Open</Lk></td></tr>)}</tbody></table>
      </>}
    </Page>
  );
}
