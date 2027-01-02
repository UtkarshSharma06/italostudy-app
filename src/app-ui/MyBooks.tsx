import { Suspense, lazy, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import GlobalPlusUpsell from '@/components/pricing/GlobalPlusUpsell';
import { usePricing } from '@/context/PricingContext';
import { usePurchasedBooks } from '@/hooks/usePurchasedBooks';
import { supabase } from '@/integrations/supabase/client';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { bookName, openShop, picture, readingAt } from './books';
import { Btn, Empty, Icon, IconBtn, Loading, Meter, Page, PageBar, Search, Section, Title } from './kit';
import { Orders } from './storeExtras';

const Reader = lazy(() => import('./Reader'));

interface Mine { id: string; title: string; image?: string; source: 'order' | 'plan' }

/** Which of the student's books are bundles (opened book by book), and which have no file yet. */
const useFacts = (ids: string[]) => useQuery({
  queryKey: ['my-books', ids.join()], enabled: ids.length > 0, staleTime: 60_000, retry: 1, placeholderData: undefined,
  queryFn: async () => {
    const { data, error } = await (supabase as any).from('store_products').select('id, is_bundle, download_url').in('id', ids);
    if (error) throw error;
    return new Map<string, { is_bundle?: boolean; download_url?: string | null }>(data.map((b: any) => [b.id, b]));
  },
});

const Cover = ({ book, soon, onOpen }: { book: Mine; soon: boolean; onOpen: () => void }) => {
  const at = readingAt(book.id);
  return (
    <button type="button" className="au-book" disabled={soon} onClick={onOpen}>
      <i>{book.image ? <img src={picture(book.image, 480)} alt="" loading="lazy" onLoad={(e) => { const c = e.currentTarget; c.classList.toggle('is-tall', c.naturalHeight > c.naturalWidth * 1.15); }} onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Icon n="blog" s={40} />}</i>
      <b>{bookName(book)[0]}</b>
      {soon ? <small>Coming soon</small> : at ? <><small>Page {at.page} of {at.of}</small><Meter v={(at.page / at.of) * 100} /></> : <small>{book.source === 'plan' ? 'With your plan' : bookName(book)[1]}</small>}
    </button>
  );
};

/** The books and mock packs on the student's account, and their orders. Books are sold on the website only. */
export default function MyBooks() {
  const { id } = useParams();
  const { key } = useLocation();
  const navigate = useNavigate();
  const { config } = usePricing();
  const { books, ready, failed } = usePurchasedBooks();
  const facts = useFacts(books.map((b) => b.id));
  const [search, setSearch] = useState('');
  const [reading, setReading] = useState<{ id: string; title: string } | null>(null);

  // They may have bought a book in the browser meanwhile.
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible') window.dispatchEvent(new Event('books-changed')); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, []);

  const shelf = books.filter((b) => !facts.data?.get(b.id)?.is_bundle);
  const soon = (b: { id: string }) => { const f = facts.data?.get(b.id); return Boolean(f && !f.download_url); };
  const read = (b: { id: string; title: string }) => setReading({ id: b.id, title: bookName(b)[0] });
  const reader = reading && <Suspense fallback={null}><Reader key={reading.id} {...reading} onClose={() => setReading(null)} /></Suspense>;

  if (id === 'orders') {
    const open = new Set(shelf.filter((b) => !soon(b)).map((b) => b.id));
    return (
      <>
        <PageBar onBack={() => (key === 'default' ? navigate('/bookstore', { replace: true }) : navigate(-1))} asks />
        <Page><Title>Orders</Title><Orders canRead={(x) => open.has(x)} plan={shelf.filter((b) => b.source === 'plan').length} onRead={read} onMine={() => navigate('/bookstore')} /></Page>
        {reader}
      </>
    );
  }

  const again = <Btn onClick={() => { window.dispatchEvent(new Event('books-changed')); facts.refetch(); }}>Try again</Btn>;
  const waiting = !ready || facts.isLoading;
  const q = search.trim().toLowerCase();
  const found = shelf.filter((b) => b.title.toLowerCase().includes(q));
  const started = q ? [] : found.filter((b) => !soon(b) && readingAt(b.id));
  const rest = found.filter((b) => !started.includes(b));
  const grid = (list: Mine[]) => <div className="au-books">{list.map((b) => <Cover key={b.id} book={b} soon={soon(b)} onOpen={() => read(b)} />)}</div>;
  const withPlus = config?.plans?.find((p) => p.id === 'global_plus' && p.isVisible !== false)?.includedProductIds?.length;
  return (
    <>
      <Page>
        <div className="au-shop"><Title>My books</Title><IconBtn n="file" label="Orders" onClick={() => navigate('/bookstore/orders')} /></div>
        {waiting ? <Loading />
          : (failed && !shelf.length) || facts.isError ? <Empty icon="wifi" title="Your books didn’t load" action={again}>Check your internet.</Empty>
            : !shelf.length ? (
              <Empty icon="blog" title="No books yet" action={PLAY_BILLING ? undefined : <Btn onClick={() => openShop()}>Open the store</Btn>}>
                {PLAY_BILLING ? 'The books on your ItaloStudy account open here. If one is missing, check that you’re logged in with the right email.' : 'Books you buy in the store open here. Use the same email there.'}
              </Empty>
            ) : (
              <>
                {shelf.length > 6 && <Search value={search} onChange={setSearch} placeholder="Search your books" />}
                {started.length > 0 && <Section title="Reading now">{grid(started)}</Section>}
                {rest.length > 0 && <Section title={started.length ? 'The rest' : undefined}>{grid(rest)}</Section>}
                {!found.length && <Empty icon="blog" title="No book with that name">Check the spelling or try a shorter word.</Empty>}
              </>
            )}
        {!waiting && !q && Boolean(withPlus) && <GlobalPlusUpsell subtitle="The CEnT-S and IMAT books, and every course, for a year" />}
      </Page>
      {reader}
    </>
  );
}
