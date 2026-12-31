import { isBocconi } from '@/lib/bocconi';
import { ACCENT, END, LEFT, MUTED, RIGHT, TICK, WIDE, WRONG, count, longDate, newReport, num, place, type Mark } from '@/lib/reportPdf';

const spent = (s: number) => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`;

/** The PDF of one mock or practice set. */
export const generateResultReportPDF = async (d: {
  test: any; sessionTitle: string | null; name: string; exam: string; user: any;
  marksObtained: number; maxMarks: number; accuracy: number; marks: Mark[]; topics: { name: string; right: number; total: number }[];
  rankings: any; avgData: any; sectionPerf: any[]; testConfig?: any;
}) => {
  const { test, rankings, avgData } = d, isMock = test.is_mock || test.test_type === 'mock';
  const won = d.testConfig?.scoring?.correct ?? 1, lost = Math.abs(d.testConfig?.scoring?.incorrect ?? 0);
  const marksOf = (right: number, wrong: number, fallback: number) => d.testConfig && !isBocconi(test.exam_type) ? right * won - wrong * lost : fallback;
  const title = d.sessionTitle || test.subject || d.exam, right = test.correct_answers || 0, wrong = test.wrong_answers || 0, blank = test.skipped_answers || 0;

  const r = await newReport(title), { doc } = r;
  r.title(title, [d.name, `${d.exam} ${isMock ? 'mock test' : 'practice'}`, test.completed_at && longDate(test.completed_at)].filter(Boolean).join(', '));

  /* the score */
  // The page shows one decimal; here it has to add up with the sections below.
  const exact = marksOf(right, wrong, d.marksObtained), score = Math.abs(exact - d.marksObtained) < 0.06 ? exact : d.marksObtained;
  const w = r.text(num(score), LEFT - 1, r.y + 19, { size: 68, bold: true });
  r.text(`of ${num(d.maxMarks)} marks`, LEFT + w + 3, r.y + 19, { size: 15, color: MUTED });
  if (isMock && rankings?.user_rank && rankings?.total_participants) {
    r.text(place(rankings.user_rank), END, r.y + 11, { size: 24, bold: true, align: 'right' });
    r.text(`of ${count(rankings.total_participants, 'student')}`, END, r.y + 19, { size: 12, color: MUTED, align: 'right' });
  }
  r.y += 30;

  /* question by question */
  if (d.marks.length) {
    r.text('Every question, in the order you had them', LEFT, r.y + 3, { size: 10.5, color: MUTED });
    r.y += 8;
    r.ticks(d.marks).gap(2).key([[RIGHT, `${right} right`], [WRONG, `${wrong} wrong`], [TICK, `${blank} blank`]]);
  }
  const off = isBocconi(test.exam_type) ? Number((right * won - score).toFixed(2)) : wrong * lost, open = blank * won;
  const say = [off > 0 && `Your ${count(wrong, 'wrong answer')} took ${num(off)} ${off === 1 ? 'mark' : 'marks'} off.`, blank > 0 && `The ${blank === 1 ? 'one' : blank} you left blank ${blank === 1 ? 'was' : 'were'} worth up to ${num(open)} more.`].filter(Boolean).join(' ');
  if (say) r.para(say, { size: 11.5 });
  r.gap(4);

  const seconds = test.time_taken_seconds || 0, n = d.marks.length || test.total_questions || 0;
  r.nums([
    [`${d.accuracy}%`, 'right, of those answered'],
    ...(seconds ? [[spent(seconds).replace(/ (\d+) s$/, seconds >= 600 ? '' : ' $1 s'), 'in total'] as [string, string]] : []),
    ...(seconds && right + wrong ? [[spent(Math.round(seconds / Math.max(1, n))), 'per question'] as [string, string]] : []),
  ]);

  /* next to the others */
  const best = isMock ? rankings?.leaderboard?.[0] : null;
  const others = [
    best && { name: 'Best score', v: marksOf(best.correct_answers || 0, best.wrong_answers || 0, best.score) },
    { name: 'You', v: score, me: true },
    isMock && avgData && { name: 'Average', v: marksOf(avgData.correct, avgData.incorrect, avgData.score) },
  ].filter(Boolean) as { name: string; v: number; me?: boolean }[];
  if (others.length > 1) {
    r.head('Next to the other students', '', 44);
    others.forEach((o) => {
      r.text(o.name, LEFT, r.y + 5.4, { size: 11.5, bold: o.me });
      r.bar(LEFT + 34, r.y + 2.4, WIDE - 34 - 20, o.v / Math.max(1, d.maxMarks), o.me ? ACCENT : '#a9a3ba', 3);
      r.text(num(o.v), END, r.y + 5.4, { size: 11.5, bold: true, align: 'right' });
      r.y += 9;
    });
    r.gap(7);
  }

  /* sections */
  const parts = (d.sectionPerf || []).filter((s) => s.questionCount);
  if (parts.length > 1 || (parts.length && d.topics.length < 2)) {
    r.head('Sections', '', 16 + parts.length * 8.8);
    r.table(['', 'Right', 'Wrong', 'Blank', 'Time', 'Marks'], [0, 78, 96, 114, 142, 170], parts.map((s) => [s.name, s.correct, s.incorrect, s.skipped, s.timeSecs ? spent(s.timeSecs) : '–', num(marksOf(s.correct, s.incorrect, s.score))]));
  }

  if (parts.length < 2 && d.topics.length > 1) {
    r.head('Topics', 'Right answers');
    [...d.topics].sort((a, b) => a.right / a.total - b.right / b.total).forEach((t, i) => {
      r.room(9.4); if (i) r.rule();
      r.text(t.name, LEFT, r.y + 6.2, { size: 11, max: 88 });
      r.bar(LEFT + 94, r.y + 3.8, 34, t.right / t.total);
      r.text(`${t.right} of ${t.total}`, END, r.y + 6.2, { size: 11, bold: true, align: 'right' });
      r.y += 9.4;
    });
    r.gap(12);
  }

  /* the first five */
  const first = isMock ? (rankings?.leaderboard || []).slice(0, 5) : [];
  if (first.length) {
    r.head('Top five', '', 16 + first.length * 8.8);
    r.table(['', 'Right', 'Wrong', 'Marks'], [0, 114, 142, 170], first.map((e: any) => [`${e.rank}   ${e.display_name || 'Student'}${e.user_id === d.user?.id ? ' (you)' : ''}`, e.correct_answers || 0, e.wrong_answers || 0, num(marksOf(e.correct_answers || 0, e.wrong_answers || 0, e.score))]), { mark: first.findIndex((e: any) => e.user_id === d.user?.id) });
  }

  doc.setPage(1);
  await r.save(title);
};
