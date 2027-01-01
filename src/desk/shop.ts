import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCurrency } from '@/hooks/useCurrency';
import { usePricing } from '@/context/PricingContext';
import { usePurchasedBooks } from '@/hooks/usePurchasedBooks';
import { short } from '@/app-ui/pay';
import { bookName, picture, type Book } from '@/app-ui/books';

export { bookName, picture, type Book };
export interface CourseCard { id: string; title: string; slug?: string; price_eur: number; discount_price_eur?: number | null; regional_prices?: Record<string, number> | null; exam_model_id?: string; launch_date?: string | null; thumbnail_url?: string | null; is_free?: boolean; lectures_count?: number | null }

export const STORE = 'https://store.italostudy.com';
export const openStore = (b?: Pick<Book, 'slug'> | null) => window.open(b?.slug ? `${STORE}/${b.slug}` : STORE, '_blank', 'noopener,noreferrer');
export const isSoon = (launch?: string | null) => Boolean(launch) && (launch!.trim().toLowerCase() === 'coming soon' || (!Number.isNaN(Date.parse(launch!)) && new Date(launch!) > new Date()));

/** "cent-s-prep" and "CENT-S Entrance Exam" both mean the CEnT-S. */
export const examKey = (id?: string | null) => (id || '').toLowerCase().replace(/-prep$/, '');
export const examShort = (name?: string | null) => { const n = (name || 'exam').split(/\s*\(|\s+(Entrance|Test|Exam)\b/)[0].trim(); return /^cent-s/i.test(n) ? 'CEnT-S' : n; };

const SUBJECTS: [RegExp, RegExp][] = [
  [/reason|logic/, /logic|reasoning/], [/read|compreh|general/, /reading/], [/phys/, /physics/], [/math/, /mathematics/], [/bio/, /biology/], [/chem/, /chemistry/],
];

/** Whole words only: "Ultimate" has "imat" in it. */
export const isFor = (title: string, key?: string) => Boolean(key) && new RegExp(`(^|[^a-z])${key!.replace(/[^a-z0-9]/g, '\\$&')}(?![a-z])`).test(title.toLowerCase());

/** Prices as this student sees them: the shop's own numbers in their currency. */
export function useMoney() {
  const { formatPrice, getRegionalPrice } = useCurrency();
  const local = (euros: number, regional?: Record<string, number> | null) => { const p = getRegionalPrice(euros, regional || undefined); return { ...p, text: short(formatPrice(p.amount, p.currency)) }; };
  return { local, text: (euros: number, regional?: Record<string, number> | null) => local(euros, regional).text, sum: (amount: number, currency: string) => short(formatPrice(amount, currency)) };
}

/** The books, courses and plans that fit this student's exam. */
export function useShop(examId?: string) {
  const { config } = usePricing();
  const { books: owned } = usePurchasedBooks();
  const money = useMoney();
  const { data } = useQuery({
    queryKey: ['desk_shop'], staleTime: 1000 * 60 * 30,
    queryFn: async () => {
      const [p, c] = await Promise.all([
        (supabase as any).from('store_products').select('id, title, slug, description, price, discount_price, category_id, images, is_active, is_bundle, bundle_items, whats_included, sample_url').order('created_at', { ascending: false }),
        (supabase as any).from('courses').select('id, title, slug, price_eur, discount_price_eur, regional_prices, exam_model_id, launch_date, thumbnail_url, is_free, lectures_count').eq('is_active', true),
      ]);
      return { products: (p.data || []) as (Book & { is_active?: boolean })[], courses: (c.data || []) as CourseCard[] };
    },
  });
  const key = examKey(examId);
  const all = (data?.products || []).filter((b) => b.is_active !== false);
  const mine = all.filter((b) => isFor(b.title, key));
  const courses = (data?.courses || []).filter((c) => key && (c.exam_model_id || '').toLowerCase().includes(key));
  const has = (b?: Pick<Book, 'id'> | null) => Boolean(b && owned.some((o) => o.id === b.id));
  const singles = mine.filter((b) => !b.is_bundle && !/mock/i.test(b.title));
  const bookFor = (subject?: string | null) => { const want = SUBJECTS.find(([re]) => re.test((subject || '').toLowerCase()))?.[1]; return want ? singles.find((b) => want.test(b.title.toLowerCase())) : undefined; };
  const cost = (c: CourseCard) => (Number(c.discount_price_eur) > 0 && Number(c.discount_price_eur) < c.price_eur ? Number(c.discount_price_eur) : c.price_eur);
  const plan = (id: string) => config?.plans?.find((p) => p.id === id && p.isVisible !== false);
  return { ...money, all, books: mine, courses, bookFor, has, owned, cost, plan, price: (b: Pick<Book, 'price'>) => money.text(Number(b.price)), was: (b: Pick<Book, 'price' | 'discount_price'>) => (Number(b.discount_price) > Number(b.price) ? money.text(Number(b.discount_price)) : undefined) };
}
/** One plain sentence from a description that was written for the shop. */
export const firstLine = (text?: string | null, max = 150) => { const t = (text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); const s = t.match(/^.*?[.!?](?=\s|$)/)?.[0] || t; return s.length > max ? `${s.slice(0, max).replace(/\s\S*$/, '')}…` : s; };
