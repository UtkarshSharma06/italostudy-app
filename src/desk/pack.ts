import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { Plan } from '@/context/PricingContext';
import { isSoon, useShop, type Book } from './shop';

const isMock = (b: Pick<Book, 'title'>) => /mock/i.test(b.title);
/** "…Mock Test Bundle – 20 Full-Length Tests" is 20. */
const testsIn = (b: Pick<Book, 'title'>) => Number(b.title.match(/(\d+)\s+full-length/i)?.[1] || 0);
/** "IMAT 2027 Physics and Mathematics Book (PDF)" is "Physics and Mathematics". */
export const subjectOf = (b: Pick<Book, 'title'>) => b.title.trim().replace(/^ItaloStudy\s+/i, '').replace(/^(CEnT-S|IMAT|Bocconi)\s+/i, '').replace(/^20\d\d\s+/, '').replace(/\s*\(PDF\)$/i, '').replace(/\s*(Theory\s+)?(Text)?book$/i, '').trim();

/** What the plans hold for one exam, counted from the shop, the notes and the mocks in the admin panel. */
export function usePack(slug?: string, examDb?: string, plus?: Pick<Plan, 'includedProductIds' | 'includedCourseIds' | 'autoIncludeAllCourses'>) {
  const shop = useShop(slug);
  const { data } = useQuery({
    queryKey: ['desk_pack', slug, examDb], enabled: Boolean(slug && examDb), staleTime: 1000 * 60 * 10,
    queryFn: async () => {
      const db = supabase as any;
      const [m, s] = await Promise.all([
        db.from('mock_sessions').select('id', { count: 'exact', head: true }).eq('exam_type', slug).eq('is_active', true).lte('start_time', new Date().toISOString()),
        db.from('pdf_subjects').select('title, pdf_chapters(id, pdf_materials(id))').eq('exam_model_id', examDb).order('position', { ascending: true }),
      ]);
      const subjects = ((s.data || []) as { title: string; pdf_chapters?: { pdf_materials?: unknown[] }[] }[]).map((x) => ({ title: x.title.trim(), notes: (x.pdf_chapters || []).filter((c) => c.pdf_materials?.length).length })).filter((x) => x.notes);
      return { mocks: m.error ? undefined : (m.count as number), notes: subjects.reduce((a, x) => a + x.notes, 0), subjects: subjects.map((x) => x.title) };
    },
  });
  const mine = (plus?.includedProductIds || []).map((id) => shop.books.find((b) => b.id === id)).filter((b): b is Book => Boolean(b));
  const books = mine.filter((b) => !isMock(b)).flatMap((b) => (b.is_bundle && b.bundle_items?.length ? b.bundle_items.map((id) => shop.all.find((x) => x.id === id)).filter((x): x is Book & { is_active?: boolean } => Boolean(x)) : [b]));
  const tests = mine.filter(isMock);
  const courses = shop.courses.filter((c) => plus?.autoIncludeAllCourses !== false || plus?.includedCourseIds?.includes(c.id));
  return { books, tests, testCount: tests.reduce((a, b) => a + testsIn(b), 0), courses, soon: courses.filter((c) => isSoon(c.launch_date)).length, mocks: data?.mocks, notes: data?.notes || 0, subjects: data?.subjects || [] };
}
export type Pack = ReturnType<typeof usePack>;
