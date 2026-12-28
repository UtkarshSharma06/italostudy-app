import { useEffect } from 'react';
import { useCurrency } from '@/hooks/useCurrency';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { bookProduct, loadPlayPrices, usePlayPrices } from '@/lib/playBilling';
import { short } from './pay';

/** Small things about store products that more than one screen needs. */
export interface Book {
  id: string; title: string; slug: string; description?: string | null; price: number; discount_price?: number | null; category_id?: string | null; images?: string[] | null;
  is_bundle?: boolean; bundle_items?: string[] | null; whats_included?: string[] | null; faqs?: { question: string; answer: string }[] | null; sample_url?: string | null; download_url?: string | null;
}

/** Titles are written for search engines: "ItaloStudy CEnT-S Mock Pack – 10 Full-Length Tests (PDF)". The app shows the name, and the rest under it. */
export function bookName(b: Pick<Book, 'title' | 'is_bundle' | 'bundle_items'>): [name: string, facts: string] {
  const [name, ...rest] = b.title.trim().replace(/\s*\((\d+\s)?PDFs?\)$/i, '').replace(/^ItaloStudy\s+/i, '').split(/\s+[–—|]\s+|:\s+/);
  return [name, rest.join(', ') || (b.is_bundle && b.bundle_items?.length ? `${b.bundle_items.length} books` : 'PDF book')];
}
/** A picture in the size it is shown at, instead of the shop's full-size one. */
export const picture = (url: string, width: number) => url.replace(/(res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d|[^,]+$)/, `$1w_${width},c_limit,q_auto,f_auto/`);

/** What a book costs this student: Google's own price in the Play version, the website's in the other one. */
export function useBookPrices(books: Pick<Book, 'id'>[] | undefined) {
  const { formatPrice, getRegionalPrice } = useCurrency();
  const { state, items } = usePlayPrices();
  const ids = books?.map((b) => b.id).join();
  useEffect(() => { if (PLAY_BILLING && ids) loadPlayPrices(ids.split(',').map(bookProduct)); }, [ids]);
  const local = (euros: number) => { const p = getRegionalPrice(euros); return short(formatPrice(p.amount, p.currency)); };
  return {
    loading: PLAY_BILLING && (state === 'idle' || state === 'loading'),
    price: (b: Pick<Book, 'id' | 'price'>) => (PLAY_BILLING ? items[bookProduct(b.id)]?.text : local(Number(b.price))),
    was: (b: Pick<Book, 'price' | 'discount_price'>) => (!PLAY_BILLING && Number(b.discount_price) > Number(b.price) ? local(Number(b.discount_price)) : undefined),
  };
}

/** Where the student stopped reading: "12/114". */
export const readingAt = (id: string) => { const [page, of] = (localStorage.getItem(`book_at_${id}`) || '').split('/').map(Number); return page > 1 && of ? { page, of } : null; };
export const keepReadingAt = (id: string, page: number, of: number) => { try { localStorage.setItem(`book_at_${id}`, `${page}/${of}`); } catch { /* full: only the place is lost */ } };
