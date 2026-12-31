import { isBocconi, testMarks, threeAnswers } from '@/lib/bocconi';
import { ACCENT, BOTTOM, END, INK, LEFT, MUTED, TICK, TOP, WIDE, count, longDate, newReport, num, place } from '@/lib/reportPdf';

export interface ReportData {
  name: string; exam: string;
  stats: { accuracy: string; timeSpent: string; percentile: string; rank: number };
  subjectData: { subject: string; accuracy: number | string; total: number; correct: number }[];
  mockHistory: any[]; topicMastery: any[];
  scoring?: { correct: number; incorrect: number };
}
interface Topic { name: string; subject: string; right: number; total: number; acc: number }

/** The report behind the Download button in Analytics. Every sentence in it comes from the student's own answers. */
export async function progressReport(d: ReportData, o: { subjects: string[]; mocks: boolean; syllabus?: Record<string, any> }) {
  const same = (a: string, b: string) => a.toLowerCase().trim() === b.toLowerCase().trim();
  const subjects = d.subjectData.filter((s) => o.subjects.includes(s.subject));
  const done: Topic[] = d.topicMastery.map((t) => {
    const total = Number(t.total_answered ?? 0), acc = Math.round(Number(t.accuracy_percentage ?? t.accuracy ?? 0));
    return { name: String(t.topic || ''), subject: String(t.subject || ''), total, acc, right: Number(t.correct_answered ?? t.correct ?? Math.round((total * acc) / 100)) };
  }).filter((t) => t.total > 0 && t.name && o.subjects.some((s) => same(s, t.subject)));
  const planned = (subject: string): string[] => {
    const s = subject.toLowerCase().trim(), sets = Object.entries(o.syllabus || {}).filter(([, list]) => Array.isArray(list));
    const found = sets.filter(([k]) => same(k, s));
    return (found.length ? found : sets.filter(([k]) => k.toLowerCase().includes(s) || s.includes(k.toLowerCase().trim()))).flatMap(([, list]) => (list as any[]).map((t) => String(t?.name ?? t)));
  };
  const parts = subjects.map((s) => {
    const mine = done.filter((t) => same(t.subject, s.subject)).sort((a, b) => a.acc - b.acc || b.total - a.total);
    return { ...s, topics: mine, open: planned(s.subject).filter((n) => !mine.some((t) => same(t.name, n))) };
  });
  const won = d.scoring?.correct ?? 1, lost = Math.abs(d.scoring?.incorrect ?? 0);
  const mocks = (o.mocks ? d.mockHistory : []).filter((m) => m.total_questions > 0 && (m.completed_at || m.created_at)).map((m) => {
    const right = m.correct_answers || 0, wrong = m.wrong_answers || 0, max = m.total_questions * won, marks = testMarks(m, { correct: won, incorrect: -lost });
    return { date: m.completed_at || m.created_at, right, wrong, blank: Math.max(0, m.total_questions - right - wrong), took: right * won - marks, three: isBocconi(m.exam_type), marks, max, part: Math.max(0, marks / max) };
  }).sort((a, b) => +new Date(a.date) - +new Date(b.date));

  const r = await newReport(`${d.exam} progress report`), { doc } = r;
  r.title(d.name, `${d.exam} progress report`);

  /* the headline */
  const answered = subjects.reduce((n, s) => n + s.total, 0), right = subjects.reduce((n, s) => n + s.correct, 0), all = subjects.length === d.subjectData.length;
  const acc = all && parseFloat(d.stats.accuracy) ? Math.round(parseFloat(d.stats.accuracy)) : answered ? Math.round((right / answered) * 100) : 0;
  if (answered || acc) {
    r.text(`You get ${acc} of every 100 questions right.`, LEFT, r.y + 5, { size: 16, bold: true });
    r.text('Practice and mocks together', END, r.y + 5, { size: 10, color: MUTED, align: 'right' });
    r.y += 11;
    for (let i = 0; i < 100; i++) { const on = i < acc, h = on ? 13 : 7; doc.setFillColor(on ? ACCENT : TICK); doc.roundedRect(LEFT + i * 1.708, r.y + 13 - h, 0.9, h, 0.45, 0.45, 'F'); }
    r.y += 25;
  } else r.para('No answers yet. Do one practice set and this report fills up with your own numbers.', { size: 13, color: MUTED }).gap(10);

  const top = Math.round(parseFloat(d.stats.percentile)), hours = parseFloat(d.stats.timeSpent) || 0;
  const nums: [string, string][] = [
    [hours < 1 ? `${Math.round(hours * 60)} min` : `${num(Number(hours.toFixed(1)))} h`, 'studied'],
    [answered.toLocaleString('en'), 'questions answered'],
    ...(o.mocks ? [[String(mocks.length), mocks.length === 1 ? 'mock test' : 'mock tests'] as [string, string]] : []),
    ...(answered && d.stats.rank > 0 ? [[place(d.stats.rank), top > 0 && top < 100 ? `in the ranking, top ${top}%` : 'in the ranking'] as [string, string]] : []),
  ];
  r.nums(nums);

  /* subjects */
  if (subjects.length) {
    r.head('Subjects', 'Right answers');
    parts.forEach((s, i) => {
      r.room(11); if (i) r.rule();
      const pc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
      r.text(s.subject, LEFT, r.y + 7, { size: 11.5, bold: true, max: 62 });
      r.bar(LEFT + 66, r.y + 4.5, 52, pc / 100);
      r.text(s.total ? `${s.correct} of ${s.total}` : 'not started', END - 17, r.y + 7, { size: 10.5, color: MUTED, align: 'right' });
      r.text(s.total ? `${pc}%` : '–', END, r.y + 7, { size: 11.5, bold: true, align: 'right' });
      r.y += 11;
    });
    r.gap(12);
  }

  /* what to do next */
  const enough = done.filter((t) => t.total >= 5), weak = enough.filter((t) => t.acc < 70).sort((a, b) => a.acc - b.acc || b.total - a.total).slice(0, 3);
  const strong = enough.filter((t) => t.acc >= 80).sort((a, b) => b.acc - a.acc || b.total - a.total)[0];
  const unseen = parts.filter((s) => s.open.length).sort((a, b) => b.open.length - a.open.length)[0];
  const avg = (k: 'wrong' | 'blank' | 'took') => mocks.reduce((n, m) => n + m[k], 0) / Math.max(1, mocks.length);
  const steps: [string, string][] = weak.map((t) => [`${t.name}, ${t.subject}`, `${t.right} right of ${t.total}`]);
  if (unseen) steps.push([`${unseen.topics.length ? 'Open the rest of' : 'Start'} ${unseen.subject}`, `You haven’t tried ${count(unseen.open.length, 'topic')} yet. ${unseen.open.length === 1 ? 'It is' : 'Start with'} ${unseen.open[0]}.`]);
  if (mocks.length && avg('blank') >= 3) steps.push(['Leave fewer questions blank', `You skip about ${Math.round(avg('blank'))} in each mock. ${lost ? `A wrong answer costs ${num(lost)} and a right one gives ${num(won)}, so answer when you can rule out two options.` : 'A wrong answer costs nothing here, so never leave one empty.'}`]);
  else if (!mocks.length && o.mocks && answered >= 30) steps.push(['Take a full mock', 'You haven’t done one yet. It shows how you hold up with the real timing.']);
  if (strong) steps.push([`Keep ${strong.name} warm`, `Your best topic, ${strong.right} right of ${strong.total}. A few questions a week will hold it there.`]);
  if (steps.length) {
    r.head('What to do next', '', 44);
    if (weak.length) r.para(`${weak.length > 1 ? 'Begin with your weakest topics' : 'Begin with your weakest topic'}. Read the explanations of the questions you missed, then do ten new ones.`, { size: 11 }).gap(4);
    steps.forEach(([t, why], i) => {
      if (i < weak.length) {
        r.room(8);
        r.text(i + 1, LEFT, r.y + 5, { size: 11.5, bold: true, color: ACCENT });
        r.text(t, LEFT + 12, r.y + 5, { size: 11.5, bold: true, max: WIDE - 50 });
        r.text(why, END, r.y + 5, { size: 10.5, color: MUTED, align: 'right' });
        r.y += i === weak.length - 1 ? 9.5 : 8;
        return;
      }
      const body = r.lines(why, WIDE - 12, { size: 10.5 });
      r.room(9 + body.length * 5.2);
      r.text(i + 1, LEFT, r.y + 5, { size: 11.5, bold: true, color: ACCENT });
      r.text(t, LEFT + 12, r.y + 5, { size: 11.5, bold: true, max: WIDE - 12 });
      body.forEach((l, k) => r.text(l, LEFT + 12, r.y + 10.4 + k * 5.2, { size: 10.5, color: MUTED }));
      r.y += 10.6 + body.length * 5.2;
    });
    r.gap(8);
  }

  /* mocks */
  if (mocks.length) {
    r.head('Mock tests', lost ? `Marks, ${num(won)} for right and −${num(lost)} for wrong${mocks[0].three ? ` (${threeAnswers} with three answers)` : ''}` : 'Marks', mocks.length > 1 ? 100 : 40);
    if (mocks.length > 1) {
      const show = mocks.slice(-15), h = 42, x = (i: number) => LEFT + 18 + (i / (show.length - 1)) * (WIDE - 26), y = (v: number) => r.y + h - v * h;
      [0, 50, 100].forEach((v) => { r.rule(y(v / 100), LEFT + 10); r.text(`${v}%`, LEFT, y(v / 100) + 1.2, { size: 9, color: MUTED }); });
      doc.setDrawColor(ACCENT); doc.setLineWidth(0.7); doc.setLineJoin('round');
      show.slice(1).forEach((m, i) => doc.line(x(i), y(show[i].part), x(i + 1), y(m.part)));
      show.forEach((m, i) => {
        doc.setFillColor('#ffffff'); doc.circle(x(i), y(m.part), 1.5, 'F'); doc.setFillColor(ACCENT); doc.circle(x(i), y(m.part), 1.05, 'F');
        if (i === 0 || i === show.length - 1) {
          r.text(`${Math.round(m.part * 100)}%`, x(i), y(m.part) - 3.4, { size: 10.5, bold: true, align: 'center' });
          r.text(new Date(m.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), x(i), r.y + h + 5, { size: 9.5, color: MUTED, align: 'center' });
        }
      });
      r.y += h + 14;
      const from = show.length < mocks.length ? `the one ${show.length - 1} mocks before` : 'your first', move = Math.round(show[show.length - 1].part * 100) - Math.round(show[0].part * 100), cost = avg('took');
      r.para([
        move ? `Your last mock is ${count(Math.abs(move), 'percentage point')} ${move > 0 ? 'above' : 'below'} ${from}.` : `Your last mock is level with ${from}.`,
        cost >= 1 ? `Wrong answers take about ${num(Number(cost.toFixed(1)))} marks off each time.` : '',
      ].join(' '), { size: 11.5 }).gap(6);
    }
    r.table(['Date', 'Right', 'Wrong', 'Blank', 'Marks'], [0, 88, 110, 132, 170], [...mocks].reverse().map((m) => [longDate(m.date), m.right, m.wrong, m.blank, `${num(m.marks)} of ${num(m.max)}`]));
  }

  /* every topic */
  parts.filter((s) => s.topics.length || s.open.length).forEach((s) => {
    // A subject stays on one page when it fits on one.
    const tall = 10 + s.topics.length * 9.4 + (s.open.length ? 12 + r.lines(s.open.join(', '), WIDE, { size: 10.5 }).length * 5.4 : 0);
    r.head(s.subject, s.topics.length ? 'Right answers' : '', tall < BOTTOM - TOP ? tall : 40);
    s.topics.forEach((t, i) => {
      if (r.y + 9.4 > BOTTOM) r.room(20); else if (i) r.rule();
      r.text(t.name, LEFT, r.y + 6.2, { size: 11, max: 88 });
      r.bar(LEFT + 94, r.y + 3.8, 34, t.acc / 100);
      r.text(`${t.right} of ${t.total}`, END - 17, r.y + 6.2, { size: 10.5, color: MUTED, align: 'right' });
      r.text(`${t.acc}%`, END, r.y + 6.2, { size: 11, bold: true, align: 'right' });
      r.y += 9.4;
    });
    if (s.open.length) {
      r.gap(s.topics.length ? 4 : 0).room(16);
      r.text(s.topics.length ? `Not started, ${s.open.length}` : 'Nothing answered here yet. The topics are:', LEFT, r.y + 4, { size: 10.5, bold: true, color: INK });
      r.y += 6.5;
      r.para(s.open.join(', '), { size: 10.5, color: MUTED });
    }
    r.gap(12);
  });

  await r.save(d.exam, 'report', d.name);
}
