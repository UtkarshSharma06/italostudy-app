import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Browser } from '@capacitor/browser';
import { Share } from '@capacitor/share';
import GlobalPlusUpsell from '@/components/pricing/GlobalPlusUpsell';
import { useExam } from '@/context/ExamContext';
import { usePricing } from '@/context/PricingContext';
import { usePurchasedBooks } from '@/hooks/usePurchasedBooks';
import { supabase } from '@/integrations/supabase/client';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { bookProduct } from '@/lib/playBilling';
import { bookName, picture, readingAt, useBookPrices, type Book } from './books';
import { BuyBar } from './courses';
import { Btn, Chips, Empty, Icon, IconBtn, Loading, Meter, Note, Page, PageBar, Row, Search, Section, Title } from './kit';
import { PlayBuyBar } from './PlayPlans';
import { Orders, Reviews, Slides, Thumb, useSaved, type Banner } from './storeExtras';

const Reader = lazy(() => import('./Reader'));
const SITE = 'https://store.italostudy.com';

/** The store's products and categories, the same ones the website shows. */
const useCatalog = () => useQuery({
  queryKey: ['app-store'], staleTime: 60_000, retry: false,
  queryFn: async () => {
    const db = supabase as any;
    const [books, groups, banners, setting] = await Promise.all([
      db.from('store_products').select('id, title, slug, description, price, discount_price, category_id, images, is_bundle, bundle_items, whats_included, faqs, sample_url, download_url').eq('is_active', true).order('created_at', { ascending: false }),
      db.from('store_categories').select('id, name').order('created_at', { ascending: true }),
      db.from('store_banners').select('id, title, image_url, mobile_image_url, link_url').eq('is_active', true).order('display_order'),
      db.from('system_settings').select('value').eq('key', 'store_config').maybeSingle(),
    ]);
    if (books.error || groups.error) throw books.error || groups.error;
    return { books: books.data as Book[], groups: groups.data as { id: string; name: string }[], banners: (banners.data || []) as Banner[], closed: Boolean(setting.data?.value?.maintenance_mode) };
  },
});
const groupName = (name: string) => name.replace(/cent-s/i, 'CEnT-S').replace(/\bMOCKS\b/, 'mocks');
const letters = (s?: string) => (s || '').toLowerCase().replace(/[^a-z]/g, '');

const Card = ({ book, right, onOpen }: { book: Book; right?: string; onOpen: () => void }) => {
  const [name, facts] = bookName(book);
  return (
    <button type="button" className="au-book" onClick={onOpen}>
      <i>{book.images?.[0] ? <img src={picture(book.images[0], 480)} alt="" loading="lazy" onLoad={(e) => { const c = e.currentTarget; c.classList.toggle('is-tall', c.naturalHeight > c.naturalWidth * 1.15); }} onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Icon n="blog" s={40} />}</i>
      <b>{name}</b><small>{facts}</small>{right && <strong>{right}</strong>}
    </button>
  );
};

interface Opened { id: string; title: string; sample?: string }

/** The store: every book and mock pack, the student's own ones, and one page per product. */
export default function Store() {
  const { id } = useParams();
  const { key } = useLocation();
  const navigate = useNavigate();
  const { activeExam } = useExam();
  const { config, openPricingModal } = usePricing();
  const { data, isLoading, refetch } = useCatalog();
  const mine = usePurchasedBooks();
  const prices = useBookPrices(data?.books);
  const [picked, setShow] = useState('all');
  // Closed in the store admin: nothing is sold, but students can still read their own books.
  const show = data?.closed ? 'mine' : picked;
  const [search, setSearch] = useState('');
  const [reading, setReading] = useState<Opened | null>(null);
  const saved = useSaved();
  const top = useRef<HTMLSpanElement>(null);
  const listAt = useRef(0);

  // The list is where it was after looking at a book; a book starts at the top.
  useLayoutEffect(() => {
    const main = top.current?.closest('main');
    if (!main) return;
    main.scrollTop = id ? 0 : listAt.current;
  }, [id, Boolean(data)]);
  // Back from the website's checkout, in the version that uses it.
  useEffect(() => {
    if (PLAY_BILLING) return;
    const back = () => { if (document.visibilityState === 'visible') window.dispatchEvent(new Event('books-changed')); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  const byId = useMemo(() => new Map(data?.books.map((b) => [b.id, b])), [data]);
  const owned = useMemo(() => new Set(mine.books.map((b) => b.id)), [mine.books]);
  const inPlus = useMemo(() => {
    const plus = config?.plans?.find((p) => p.isVisible !== false && (p.id === 'global_plus' || (p.includedProductIds?.length ?? 0) > 0));
    return new Set((plus?.includedProductIds || []).flatMap((x) => [x, ...(byId.get(x)?.bundle_items || [])]));
  }, [config?.plans, byId]);
  const inside = (b: Book) => (b.is_bundle ? (b.bundle_items || []).map((x) => byId.get(x)).filter(Boolean) as Book[] : []);
  const isMine = (b: Book) => owned.has(b.id) || (inside(b).length > 0 && inside(b).every((x) => owned.has(x.id)));
  /** Some packs are listed before their file is added. Nobody should pay for those yet. */
  const isReady = (b: Book): boolean => (b.is_bundle ? inside(b).length > 0 && inside(b).length === b.bundle_items!.length && inside(b).every(isReady) : Boolean(b.download_url));
  const label = (b: Book) => (isMine(b) ? 'Yours' : isReady(b) ? prices.price(b) : 'Coming soon');
  const go = (to: string) => { if (!id) listAt.current = top.current?.closest('main')?.scrollTop || 0; navigate(`/bookstore/${to}`); };
  const open = (b: Book) => go(b.id);
  /** Banners link to the website's pages. The app opens its own page of the same product. */
  const leadsTo = ({ link_url }: Banner) => {
    const link = link_url?.trim();
    if (!link) return undefined;
    const slug = link.replace(/^https?:\/\/store\.italostudy\.com/i, '').replace(/^\/(store\/)?|[/?#].*$/g, '');
    const book = data?.books.find((b) => b.slug === slug);
    if (book) return () => open(book);
    return PLAY_BILLING ? undefined : () => { Browser.open({ url: /^https?:/i.test(link) ? link : `${SITE}/${link.replace(/^\//, '')}` }); };
  };
  const read = (b: { id: string; title: string }) => setReading({ id: b.id, title: bookName(b)[0] });
  const reader = reading && <Suspense fallback={null}><Reader key={reading.id + reading.sample} {...reading} onClose={() => setReading(null)} /></Suspense>;

  if (isLoading) return <><span ref={top} />{id && <PageBar onBack={() => navigate('/bookstore')} />}<Loading /></>;
  if (!data) return <><span ref={top} />{id && <PageBar onBack={() => navigate('/bookstore')} />}<Page><Empty icon="wifi" title="The store didn’t load" action={<Btn onClick={() => refetch()}>Try again</Btn>}>Check your internet.</Empty></Page></>;

  const back = () => (key === 'default' ? navigate('/bookstore', { replace: true }) : navigate(-1));
  if (id === 'orders') return <><span ref={top} /><PageBar onBack={back} asks /><Page><Title>Orders</Title><Orders all={byId} plan={mine.books.filter((b) => b.source === 'plan' && !byId.get(b.id)?.is_bundle).length} onOpen={open} onMine={() => { listAt.current = 0; setShow('mine'); navigate('/bookstore'); }} /></Page></>;
  if (id === 'saved') {
    const list = data.books.filter((b) => saved.ids.includes(b.id));
    return <><span ref={top} /><PageBar onBack={back} asks /><Page><Title>Saved</Title>{list.length ? <div className="au-books">{list.map((b) => <Card key={b.id} book={b} right={label(b)} onOpen={() => open(b)} />)}</div> : <Empty icon="heart" title="Nothing saved yet">Tap the heart on a book to keep it here.</Empty>}</Page></>;
  }
  if (id) {
    const book = byId.get(id);
    if (!book) return <><span ref={top} /><PageBar onBack={back} asks /><Page><Empty icon="bag" title="This book isn’t in the store any more" action={<Btn onClick={() => navigate('/bookstore', { replace: true })}>See the store</Btn>} /></Page></>;
    const [name, facts] = bookName(book);
    const parts = inside(book);
    const have = parts.filter((x) => owned.has(x.id)).length;
    const yours = isMine(book);
    const at = readingAt(book.id);
    const group = data.groups.find((g) => g.id === book.category_id);
    // In the Play version without the seventh picture: on many books that is a QR code to the website's shop, which Google doesn't allow.
    const pictures = (book.images || []).slice(0, PLAY_BILLING ? 6 : undefined);
    return (
      <>
        <span ref={top} />
        <PageBar onBack={back} asks><IconBtn n="heart" label={saved.ids.includes(book.id) ? 'Saved' : 'Save'} on={saved.ids.includes(book.id)} onClick={() => saved.toggle(book)} />{!PLAY_BILLING && <IconBtn n="share" label="Share" onClick={() => { Share.share({ title: name, url: `${SITE}/${book.slug}` }).catch(() => {}); }} />}</PageBar>
        <Page className="au-grow">
          {pictures.length > 0 && <div className="au-pics" tabIndex={0} role="group" aria-label="Pictures of the book">{pictures.map((src, k) => <img key={src} src={picture(src, 900)} alt={k ? `Page ${k + 1} about ${name}` : `Cover of ${name}`} loading={k > 1 ? 'lazy' : undefined} onError={(e) => { e.currentTarget.style.display = 'none'; }} />)}</div>}
          <div className="au-bhead"><h1>{name}</h1><p>{[group && !book.is_bundle && groupName(group.name), facts].filter(Boolean).join(', ')}</p></div>
          {book.sample_url && !yours && <div className="au-list"><Row icon="eye" title="Look inside" sub="Free sample pages" onClick={() => setReading({ id: `sample-${book.id}`, title: name, sample: book.sample_url! })} /></div>}
          {parts.length > 0 && (
            <Section title={yours ? 'Your books' : `${parts.length} in this bundle`} right={!yours && have > 0 && <span>{have} already yours</span>}>
              <div className="au-list">{parts.map((x) => {
                const my = owned.has(x.id) && isReady(x);
                const place = my && readingAt(x.id);
                return <Row key={x.id} lead={<Thumb src={x.images?.[0]} />} title={bookName(x)[0]} sub={place ? `Page ${place.page} of ${place.of}` : isReady(x) ? bookName(x)[1] : 'Coming soon'} right={my ? <span className="au-acc">Read</span> : undefined} onClick={() => (my ? read(x) : open(x))} />;
              })}</div>
            </Section>
          )}
          {(book.whats_included?.length ?? 0) > 0 && <Section title="What’s inside"><div className="au-ticks">{book.whats_included!.map((f, k) => <p key={k}><Icon n="ok" s={20} w={2.2} />{f.replace(/^[^\p{L}\p{N}]+/u, '')}</p>)}</div></Section>}
          {book.description && <Section title="About"><p className="au-body au-pre">{book.description.trim()}</p></Section>}
          {(book.faqs?.length ?? 0) > 0 && <Section title="Questions">{book.faqs!.map((q, k) => <div className="au-topic" key={k}><b>{q.question}</b><p>{q.answer}</p></div>)}</Section>}
          <Reviews key={book.id} book={book} yours={yours} />
          {!yours && inPlus.has(book.id) && <GlobalPlusUpsell subtitle="This one, all other books and every course for a year" />}
        </Page>
        {yours && parts.length > 0 ? null : yours ? (
          <BuyBar note={at ? `Page ${at.page} of ${at.of}` : 'It’s yours'}><Btn disabled={!isReady(book)} onClick={() => read(book)}>{!isReady(book) ? 'Coming soon' : at ? 'Continue' : 'Read'}</Btn></BuyBar>
        ) : data.closed ? (
          <BuyBar note="The store is closed for now."><Btn disabled>{book.is_bundle ? 'Buy bundle' : 'Buy'}</Btn></BuyBar>
        ) : !isReady(book) ? (
          <BuyBar note="This one isn’t finished yet."><Btn disabled>Coming soon</Btn></BuyBar>
        ) : !mine.ready || mine.failed ? (
          // Without knowing what they own, someone could pay twice.
          <BuyBar price={prices.price(book)} note={mine.failed ? 'We couldn’t check your books.' : undefined}><Btn busy={!mine.failed} onClick={() => window.dispatchEvent(new Event('books-changed'))}>Try again</Btn></BuyBar>
        ) : PLAY_BILLING ? (
          <PlayBuyBar item={bookProduct(book.id)} label={book.is_bundle ? 'Buy bundle' : 'Buy'} none={inPlus.has(book.id) ? 'This one comes with Global Plus.' : undefined} onPlans={openPricingModal} />
        ) : (
          <BuyBar price={prices.price(book)} was={prices.was(book)}><Btn onClick={() => Browser.open({ url: `${SITE}/${book.slug}` })}>{book.is_bundle ? 'Buy bundle' : 'Buy'}</Btn></BuyBar>
        )}
        {reader}
      </>
    );
  }

  const q = search.trim().toLowerCase();
  const fits = (title: string, text?: string | null) => !q || `${title} ${text || ''}`.toLowerCase().includes(q);
  const found = data.books.filter((b) => fits(b.title, b.description));
  // The student's own exam comes first.
  const exam = letters(activeExam?.name);
  const groups = data.groups.map((g) => ({ ...g, name: groupName(g.name), books: found.filter((b) => b.category_id === g.id) }))
    .sort((a, b) => Number(Boolean(exam) && letters(b.name).startsWith(exam)) - Number(Boolean(exam) && letters(a.name).startsWith(exam)));
  const loose = found.filter((b) => !data.groups.some((g) => g.id === b.category_id));
  const sections = [...groups, { id: 'other', name: 'More', books: loose }].filter((g) => g.books.length && (show === 'all' || show === g.id));
  // A bundle is opened book by book, so only its books are listed.
  const shelf = mine.books.filter((b) => !byId.get(b.id)?.is_bundle && fits(b.title));
  const chips = [{ id: 'all', label: 'All' }, { id: 'mine', label: shelf.length && !q ? `Mine ${shelf.length}` : 'Mine' }, ...data.groups.filter((g) => data.books.some((b) => b.category_id === g.id)).map((g) => ({ id: g.id, label: groupName(g.name) }))];
  return (
    <>
      <span ref={top} />
      <Page>
        <div className="au-shop"><Title>Store</Title><IconBtn n="heart" label="Saved" onClick={() => go('saved')} /><IconBtn n="file" label="Orders" onClick={() => go('orders')} /></div>
        <Search value={search} onChange={setSearch} placeholder="Search books and mocks" />
        {show === 'all' && !q && data.banners.length > 0 && <Slides items={data.banners} onOpen={leadsTo} />}
        {data.closed ? <div className="au-gap-s"><Note>The store is closed for now. You can still read your own books.</Note></div> : <Chips<string> scroll label="Show" items={chips} value={show} onPick={setShow} />}
        {show === 'mine' ? (
          !mine.ready ? <Loading /> : mine.failed && !shelf.length ? (
            <Empty icon="wifi" title="Your books didn’t load" action={<Btn onClick={() => window.dispatchEvent(new Event('books-changed'))}>Try again</Btn>}>Check your internet.</Empty>
          ) : shelf.length ? (
            <div className="au-list au-gap-s">{shelf.map((b) => {
              const at = readingAt(b.id);
              const full = byId.get(b.id);
              const soon = full && !isReady(full);
              return <Row key={b.id} lead={<Thumb src={b.image} />} title={bookName(b)[0]} disabled={soon} onClick={() => read(b)}
                sub={soon ? 'Coming soon' : at ? <span className="au-inline"><Meter v={(at.page / at.of) * 100} w={92} />Page {at.page} of {at.of}</span> : b.source === 'plan' ? 'With your plan' : 'PDF book'} right={soon ? <span /> : undefined} />;
            })}</div>
          ) : <Empty icon="blog" title={q ? 'No book with that name' : 'You don’t have a book yet'} action={q || data.closed ? undefined : <Btn onClick={() => setShow('all')}>See all books</Btn>}>{q ? 'Check the spelling or try a shorter word.' : 'Books you buy here or on the website open here.'}</Empty>
        ) : sections.length ? sections.map((g) => (
          <Section key={g.id} title={g.name}><div className="au-books">{g.books.map((b) => <Card key={b.id} book={b} right={label(b)} onOpen={() => open(b)} />)}</div></Section>
        )) : <Empty icon="bag" title={q ? 'No book with that name' : 'No books yet'}>{q ? 'Check the spelling or try a shorter word.' : 'They’ll appear here when they’re ready.'}</Empty>}
        {show !== 'mine' && !q && inPlus.size > 0 && <GlobalPlusUpsell subtitle="All these books and every course for a year" />}
      </Page>
      {reader}
    </>
  );
}
