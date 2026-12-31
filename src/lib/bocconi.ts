/**
 * The online Bocconi test runs differently from the other exams: one clock for everything, subjects and difficulty
 * mixed, three questions on a page and no way back to an earlier page. Wrong answers cost 0.2, or 0.33 when a
 * critical thinking question has only three answers.
 * https://www.unibocconi.it/en/applying-bocconi/bachelor-and-law-programs/application-and-admissions/online-bocconi-test
 */
export const PER_PAGE = 3;
/** Applicants below this total are left out of the selection. */
export const LOWEST_SCORE = 17;
const WRONG_OF_THREE = -0.33;

export const isBocconi = (exam?: string | null) => /bocconi/i.test(exam || '');

interface Scoring { correct: number; incorrect: number; skipped?: number }
interface Answered { user_answer?: number | null; correct_index?: number; options?: unknown }

const three = (options: unknown) => Array.isArray(options) && options.length === 3;
export const wrongMark = (exam: string | null | undefined, scoring: Scoring, options: unknown) => (isBocconi(exam) && three(options) ? WRONG_OF_THREE : scoring.incorrect);

/** What one answer is worth. */
export const markOf = (exam: string | null | undefined, scoring: Scoring, q: Answered) =>
  q.user_answer === null || q.user_answer === undefined ? scoring.skipped || 0 : q.user_answer === q.correct_index ? scoring.correct : wrongMark(exam, scoring, q.options);

/** Marks of a finished test. Counting right and wrong isn't enough for Bocconi, so its stored total comes first. */
export const testMarks = (t: { exam_type?: string | null; correct_answers?: number | null; wrong_answers?: number | null; skipped_answers?: number | null; precise_score?: number | string | null }, scoring: Scoring) =>
  isBocconi(t.exam_type) && t.precise_score !== null && t.precise_score !== undefined && Number.isFinite(Number(t.precise_score))
    ? Number(t.precise_score)
    : (t.correct_answers || 0) * scoring.correct + (t.wrong_answers || 0) * scoring.incorrect + (t.skipped_answers || 0) * (scoring.skipped || 0);

/** A full Bocconi mock always gets the official time. Shorter ones keep the time set in the admin panel. */
export const mockMinutes = (exam: { id?: string; durationMinutes?: number; totalQuestions?: number } | undefined, exam_type: string | undefined, questions: number, set?: number | null) =>
  isBocconi(exam_type) && exam?.durationMinutes && questions === exam.totalQuestions ? exam.durationMinutes : set || undefined;

export const pageStart = (index: number) => Math.floor(Math.max(0, index) / PER_PAGE) * PER_PAGE;

const dice = (seed: string) => {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const sourceOf = (q: any): string => (q.passage ? String(q.passage).trim() : q.media ? JSON.stringify(q.media) : '');

/**
 * Mixes the questions, the same way for everyone who takes the same mock. Questions about the same text or table stay
 * on one page, because nobody can turn back to it.
 */
export const mixQuestions = <T,>(questions: T[], seed: string): T[] => {
  const groups: T[][] = [];
  const open = new Map<string, T[]>();
  questions.forEach((q) => {
    const source = sourceOf(q);
    const group = source ? open.get(source) : undefined;
    if (group && group.length < PER_PAGE) { group.push(q); return; }
    const fresh = [q];
    groups.push(fresh);
    if (source) open.set(source, fresh);
  });
  const roll = dice(seed);
  for (let i = groups.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [groups[i], groups[j]] = [groups[j], groups[i]]; }
  const out: T[] = [];
  while (groups.length) {
    const room = PER_PAGE - (out.length % PER_PAGE);
    const fits = groups.findIndex((g) => g.length <= room);
    out.push(...groups.splice(Math.max(0, fits), 1)[0]);
  }
  return out;
};

/** The rules, in the words used before a mock starts. */
export const RULES = { order: 'Three questions on a page, subjects mixed', back: 'You can’t come back to a page once you’ve left it' };
export const marksText = (exam: string | null | undefined, incorrect: number) =>
  !incorrect ? 'nothing taken off for a wrong one' : `−${Math.abs(incorrect)} for a wrong one${isBocconi(exam) ? `, −${Math.abs(WRONG_OF_THREE)} when a question has only three answers` : ''}`;
/** Said under the result of a full mock. */
export const lowestNote = (exam: string | null | undefined, questions: number) => (isBocconi(exam) && questions >= 50 ? `In the real test, Bocconi only considers scores of ${LOWEST_SCORE} or more.` : undefined);
export const threeAnswers = `−${Math.abs(WRONG_OF_THREE)}`;
