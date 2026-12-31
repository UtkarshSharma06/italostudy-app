import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/** One answered (or skipped) question, as the analytics page needs it. */
export interface Q { test: string; subject: string; topic: string; level: string; at: number; right: boolean; skip: boolean; time: number; /** Asked with only three answers to choose from. */ three: boolean }
interface Test { id: string; total_questions: number }

const BASE = 'test_id, subject, topic, difficulty, question_number, user_answer, correct_index, time_spent_seconds';
const kept = new Map<string, Promise<Q[]>>();

/** The server sends at most 1,000 rows at a time, so the tests are asked for in groups that stay under that. */
const groups = (tests: Test[]) => {
  const out: string[][] = []; let sum = Infinity;
  for (const t of tests) { const n = Math.max(1, t.total_questions || 0); if (sum + n > 900) { out.push([]); sum = 0; } out[out.length - 1].push(t.id); sum += n; }
  return out;
};
const ask = async (ids: string[], own: boolean, COLS: string): Promise<Q[]> => {
  const { data, error } = await (supabase as any).rpc('get_questions_secure', { target_test_ids: ids }).select(COLS);
  let rows: any[] = data || [];
  if (!rows.length && own) { const direct = await supabase.from('questions').select(COLS).in('test_id', ids); if (direct.error && error) throw direct.error; rows = direct.data || []; }
  else if (error) throw error;
  return rows.map((q) => {
    const skip = q.user_answer === null || q.user_answer === undefined;
    return { test: q.test_id, subject: (q.subject || '').trim(), topic: (q.topic || '').trim(), level: (q.difficulty || '').toLowerCase(), at: q.question_number || 0, right: !skip && Number(q.user_answer) === Number(q.correct_index), skip, time: q.time_spent_seconds || 0, three: Array.isArray(q.options) && q.options.length === 3 };
  });
};

/** Every question of these tests. `null` while they load. */
/** `options` is only asked for where the number of answers changes the marks, as it's a lot of text. */
export const useRows = (tests: Test[], own: boolean, options = false) => {
  const key = tests.map((t) => t.id).join();
  const [got, setGot] = useState<{ key: string; rows: Q[]; failed?: boolean } | null>(null);
  useEffect(() => {
    if (!key) return;
    let on = true;
    let job = kept.get(key);
    if (!job) { job = Promise.all(groups(tests).map((ids) => ask(ids, own, options ? `${BASE}, options` : BASE))).then((x) => x.flat()); kept.set(key, job); }
    job.then((rows) => on && setGot({ key, rows })).catch((e) => { console.error('Analytics questions:', e); kept.delete(key); if (on) setGot({ key, rows: [], failed: true }); });
    return () => { on = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!key) return { rows: [] as Q[], failed: false };
  return got?.key === key ? { rows: got.rows, failed: !!got.failed } : { rows: null, failed: false };
};

export interface Tally { n: number; right: number; wrong: number; skip: number; /** Right answers out of the ones answered, 0 to 100. */ acc: number; /** Seconds a question, where a time was kept. */ time: number }
export const tally = (rows: Q[]): Tally => {
  let right = 0, skip = 0, time = 0, timed = 0;
  for (const q of rows) { if (q.right) right++; if (q.skip) skip++; if (q.time > 1) { time += q.time; timed++; } }
  const done = rows.length - skip;
  return { n: rows.length, right, wrong: done - right, skip, acc: done ? Math.round((right / done) * 100) : 0, time: timed ? Math.round(time / timed) : 0 };
};
/** Groups by a name, whatever its capitals, and counts each group. */
export const by = (rows: Q[], name: (q: Q) => string) => {
  const m = new Map<string, { name: string; rows: Q[] }>();
  for (const q of rows) { const s = name(q), k = s.toLowerCase(); if (!s) continue; const g = m.get(k); if (g) g.rows.push(q); else m.set(k, { name: s, rows: [q] }); }
  return [...m.values()].map((g) => ({ name: g.name, rows: g.rows, ...tally(g.rows) }));
};
