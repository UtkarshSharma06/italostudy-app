import { Browser } from '@capacitor/browser';
import { useCurrency } from '@/hooks/useCurrency';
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

/** The store's website, over the app. Never call this in the Play version: Google rejects links to another place to pay. */
export const openShop = (slug = '') => { Browser.open({ url: `https://store.italostudy.com/${slug.trim()}` }); };

/** What a book costs on the website, in the student's currency. */
export function useBookPrices() {
  const { formatPrice, getRegionalPrice } = useCurrency();
  return (b: Pick<Book, 'price'>) => { const p = getRegionalPrice(Number(b.price)); return short(formatPrice(p.amount, p.currency)); };
}

/** Where the student stopped reading: "12/114". */
export const readingAt = (id: string) => { const [page, of] = (localStorage.getItem(`book_at_${id}`) || '').split('/').map(Number); return page > 1 && of ? { page, of } : null; };
export const keepReadingAt = (id: string, page: number, of: number) => { try { localStorage.setItem(`book_at_${id}`, `${page}/${of}`); } catch { /* full: only the place is lost */ } };
