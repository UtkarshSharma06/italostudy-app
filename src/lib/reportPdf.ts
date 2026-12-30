import type { jsPDF } from 'jspdf';
import { savePdf } from '@/lib/savePdf';

/** The page every downloaded report is drawn on: our font, margins, header and footer. Sizes are in mm, text in points. */
export const INK = '#14102a', MUTED = '#676279', LINE = '#e8e6ee', TICK = '#d6d2e0', ACCENT = '#5a2fe0', RIGHT = '#0f8a5f', WRONG = '#cf3535', SOFT = '#f5f4f8';
export type Mark = 'right' | 'wrong' | 'skip';
export const LEFT = 20, WIDE = 170, END = LEFT + WIDE, TOP = 38, BOTTOM = 274;

const PT = 0.3528; // mm in a point
interface Style { size?: number; bold?: boolean; color?: string; align?: 'left' | 'right' | 'center'; max?: number }

const load = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
};
/** The logo on white: its see-through parts turn black in a PDF. */
const logo = () => new Promise<string>((ok, no) => {
  const img = new Image();
  img.onerror = no;
  img.onload = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = 680; c.height = 160;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 680, 160); g.drawImage(img, 0, 0, 680, 160);
    ok(c.toDataURL('image/png'));
  };
  img.src = '/logo.webp';
});

export const longDate = (d: string | number | Date) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
export const place = (n: number) => `${n.toLocaleString('en')}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
/** At most two decimals, with a real minus sign. */
export const num = (n: number) => String(Number(Number(n).toFixed(2))).replace('-', '−');

export async function newReport(title: string) {
  const [{ jsPDF: Doc }, regular, bold, mark] = await Promise.all([import('jspdf'), load('/fonts/report-regular.ttf'), load('/fonts/report-bold.ttf'), logo().catch(() => '')]);
  const doc: jsPDF = new Doc({ unit: 'mm', format: 'a4', compress: true });
  doc.addFileToVFS('r.ttf', regular); doc.addFont('r.ttf', 'Report', 'normal');
  doc.addFileToVFS('b.ttf', bold); doc.addFont('b.ttf', 'Report', 'bold');
  doc.setProperties({ title, author: 'ItaloStudy' });

  const set = (s: Style) => {
    const size = s.size ?? 11, track = size >= 18 ? -size * PT * 0.03 : size >= 13 ? -size * PT * 0.015 : 0;
    doc.setFont('Report', s.bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(s.color ?? INK); doc.setCharSpace(track);
    return track;
  };
  const width = (t: string, s: Style = {}) => { const track = set(s); doc.setCharSpace(0); const w = doc.getTextWidth(t) + track * t.length; doc.setCharSpace(track); return w; };
  /** Names can be in any alphabet; the browser draws the ones our font doesn't have. */
  const picture = (t: string, x: number, y: number, s: Style) => {
    const c = document.createElement('canvas'), px = (s.size ?? 11) * 6, font = `${s.bold ? 650 : 400} ${px}px 'Instrument Sans',system-ui,sans-serif`;
    let g = c.getContext('2d')!;
    g.font = font;
    const w = Math.ceil(g.measureText(t).width) + 2, mm = PT / 6;
    c.width = w; c.height = Math.ceil(px * 1.7);
    g = c.getContext('2d')!; g.font = font; g.fillStyle = '#fff'; g.fillRect(0, 0, w, c.height); g.fillStyle = s.color ?? INK; g.fillText(t, 0, px * 1.15);
    const k = s.max ? Math.min(1, s.max / (w * mm)) : 1;
    doc.addImage(c.toDataURL('image/png'), 'PNG', s.align === 'right' ? x - w * mm * k : x, y - px * 1.15 * mm * k, w * mm * k, c.height * mm * k);
    return w * mm * k;
  };
  /** One line, `y` is its baseline. Longer than `max` ends in dots. Gives back its width. */
  const text = (value: string | number, x: number, y: number, s: Style = {}) => {
    let t = String(value);
    // eslint-disable-next-line no-control-regex
    if (/[^\u0000-\u024f\u2010-\u2026\u20ac\u2212]/.test(t)) return picture(t, x, y, s);
    let w = width(t, s);
    if (s.max && w > s.max) { while (t.length > 1 && w > s.max) { t = t.slice(0, -1).trimEnd(); w = width(`${t}…`, s); } t += '…'; }
    doc.text(t, s.align === 'right' ? x - w : s.align === 'center' ? x - w / 2 : x, y);
    return w;
  };
  const r = {
    doc, y: TOP, text, width,
    /** Starts a new page when less than `h` is left on this one. */
    room(h: number) { if (r.y + h > BOTTOM) { doc.addPage(); r.y = TOP; } return r; },
    gap(h: number) { r.y += h; return r; },
    lines(t: string, max: number, s: Style = {}) { set(s); return doc.splitTextToSize(t, max) as string[]; },
    para(t: string, s: Style & { x?: number; lead?: number } = {}) {
      const size = s.size ?? 11, lead = s.lead ?? size * PT * 1.45, x = s.x ?? LEFT;
      r.lines(t, s.max ?? END - x, s).forEach((l) => { r.room(lead); r.text(l, x, r.y + size * PT * 0.95, { ...s, max: undefined }); r.y += lead; });
      return r;
    },
    title(big: string, sub: string) {
      let size = 32;
      while (size > 19 && width(big, { size, bold: true }) > WIDE) size -= 1;
      r.text(big, LEFT, r.y + 10, { size, bold: true, max: WIDE });
      r.text(sub, LEFT, r.y + 18, { size: 12, color: MUTED, max: WIDE });
      r.y += 29;
      return r;
    },
    /** A heading that never sits alone at the foot of a page. */
    head(t: string, right = '', keep = 34) {
      r.room(keep);
      r.text(t, LEFT, r.y + 5, { size: 16, bold: true });
      if (right) r.text(right, END, r.y + 5, { size: 10, color: MUTED, align: 'right' });
      r.y += 10;
      return r;
    },
    rule(y = r.y, x = LEFT, to = END) { doc.setDrawColor(LINE); doc.setLineWidth(0.25); doc.line(x, y, to, y); return r; },
    bar(x: number, y: number, w: number, part: number, color = ACCENT, h = 2.2) {
      const v = Math.max(0, Math.min(1, part)) * w;
      doc.setFillColor(LINE); doc.roundedRect(x, y, w, h, h / 2, h / 2, 'F');
      if (v > 0) { doc.setFillColor(color); doc.roundedRect(x, y, Math.max(h, v), h, h / 2, h / 2, 'F'); }
    },
    /** Big numbers next to each other, each with what it counts. */
    nums(items: [string, string][]) {
      const w = WIDE / items.length;
      items.forEach(([n, t], i) => {
        r.text(n, LEFT + i * w, r.y + 7, { size: 21, bold: true, max: w - 4 });
        r.text(t, LEFT + i * w, r.y + 13, { size: 10, color: MUTED, max: w - 4 });
      });
      r.y += 23;
      return r;
    },
    /** One upright line per question: right is tall and green, wrong is red and half as tall, blank is a stub. */
    ticks(marks: Mark[], h = 15) {
      const n = marks.length, step = Math.min(3.4, WIDE / n), rows = step < 1.2 ? Math.ceil((n * 1.2) / WIDE) : 1, per = Math.ceil(n / rows), gap = rows > 1 ? WIDE / per : step;
      for (let row = 0; row < rows; row++) {
        marks.slice(row * per, (row + 1) * per).forEach((m, i) => {
          const tall = m === 'right' ? h : m === 'wrong' ? h * 0.52 : h * 0.18, w = Math.min(1.5, gap * 0.52);
          doc.setFillColor(m === 'right' ? RIGHT : m === 'wrong' ? WRONG : TICK);
          doc.roundedRect(LEFT + i * gap, r.y + h - tall, w, tall, w / 2, w / 2, 'F');
        });
        r.y += h + 3;
      }
      return r;
    },
    key(items: [string, string][]) {
      let x = LEFT;
      items.forEach(([color, t]) => {
        doc.setFillColor(color); doc.roundedRect(x, r.y + 0.6, 1.4, 3.4, 0.7, 0.7, 'F');
        x += 3.4 + r.text(t, x + 3.4, r.y + 3.6, { size: 10, color: MUTED }) + 7;
      });
      r.y += 9;
      return r;
    },
    /** `at` is where each column starts, or ends when it is right-aligned (every column but the first). */
    table(heads: string[], at: number[], rows: (string | number)[][], o: { mark?: number; tall?: number } = {}) {
      const tall = o.tall ?? 8.8;
      const top = () => { heads.forEach((t, i) => r.text(t, LEFT + at[i], r.y + 3.5, { size: 9.5, color: MUTED, align: i ? 'right' : 'left' })); r.y += 6; };
      r.room(6 + tall * Math.min(3, rows.length)); top();
      rows.forEach((row, k) => {
        if (r.y + tall > BOTTOM) { doc.addPage(); r.y = TOP; top(); }
        r.rule();
        const me = o.mark === k;
        row.forEach((v, i) => r.text(v, LEFT + at[i], r.y + tall / 2 + 1.4, { size: 11, bold: i === 0 || i === row.length - 1 || me, color: me ? ACCENT : INK, align: i ? 'right' : 'left', max: i ? undefined : at[1] - at[0] - 14 }));
        r.y += tall;
      });
      return r.gap(12);
    },
    /** Letters some systems refuse in a file name are left out. */
    async save(...name: string[]) {
      const file = `${['ItaloStudy', ...name.filter((t) => /^[\u0020-\u024f]+$/.test(t))].join('-').replace(/[\\/:*?"<>|.,\s]+/g, '-').slice(0, 90)}.pdf`;
      const pages = doc.getNumberOfPages(), today = longDate(new Date());
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        if (mark) doc.addImage(mark, 'PNG', LEFT - 0.3, 16, 34, 8, 'logo'); else r.text('ItaloStudy', LEFT, 22, { size: 14, bold: true });
        r.text(i === 1 ? today : title, END, 21.5, { size: 10, color: MUTED, align: 'right', max: 110 });
        r.text('app.italostudy.com', LEFT, 285, { size: 9.5, color: MUTED });
        if (pages > 1) r.text(`${i} of ${pages}`, END, 285, { size: 9.5, color: MUTED, align: 'right' });
      }
      await savePdf(doc, file);
    },
  };
  return r;
}
