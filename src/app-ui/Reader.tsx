import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { supabase } from '@/integrations/supabase/client';
import { PLAY_BILLING } from '@/lib/nativeApp';
import { shareFile } from '@/lib/savePdf';
import { keepReadingAt, readingAt } from './books';
import { Btn, Empty, Icon, IconBtn, Meter, useEscape } from './kit';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const ZOOM = [1, 1.5, 2, 3];
type Trouble = 'internet' | 'not_yours' | 'places' | 'file';
const TROUBLE: Record<Trouble, [title: string, text: string]> = {
  internet: ['The book didn’t load', 'Check your internet and try again.'],
  not_yours: ['This book isn’t on your account', 'Log in with the account you bought it with, or write to info@italostudy.com.'],
  places: ['Opened in too many places today', 'Try again tomorrow, or write to info@italostudy.com.'],
  file: ['This file can’t be opened', 'We may still be adding it. Write to info@italostudy.com if it stays like this.'],
};

const plain = (label: string | null) => { try { return decodeURIComponent(label || ''); } catch { return label; } };
/** Gets a book from the store's own server, which checks that it belongs to this student. Samples are open to everyone. */
async function load(id: string, sample: string | undefined, onPart: (part: number) => void, signal: AbortSignal) {
  let res: Response;
  try {
    if (sample) res = await fetch(sample, { signal });
    else {
      const { data } = await supabase.auth.getSession();
      const db = supabase as any;
      res = await fetch(`${db.supabaseUrl}/functions/v1/store-download`, {
        method: 'POST', signal, body: JSON.stringify({ product_id: id }),
        headers: { 'Content-Type': 'application/json', apikey: db.supabaseKey, Authorization: `Bearer ${data.session?.access_token}` },
      });
    }
  } catch { throw 'internet' satisfies Trouble; }
  if (!res.ok) {
    const why = await res.text().catch(() => '');
    throw (res.status === 403 ? (/locations|sharing/i.test(why) ? 'places' : 'not_yours') : res.status === 404 || (sample && res.status === 400) ? 'file' : res.status === 401 ? 'not_yours' : 'internet') satisfies Trouble;
  }
  const size = Number(res.headers.get('content-length'));
  const parts: BlobPart[] = [];
  let got = 0;
  try {
    for (const reader = res.body!.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value as BlobPart);
      got += value.length;
      if (size) onPart(Math.min(99, Math.round((got / size) * 100)));
    }
  } catch { throw 'internet' satisfies Trouble; }
  return { file: new Blob(parts, { type: 'application/pdf' }), mark: sample || res.headers.get('x-pdf-watermarked') === 'true' ? null : plain(res.headers.get('x-watermark-label')) || 'ItaloStudy' };
}

/**
 * The pages to show. Samples have adverts with a QR code to the website's shop. In the Play version those
 * pages are left out, because Google rejects apps that send students to another place to pay.
 */
async function pagesOf(doc: PDFDocumentProxy, isSample: boolean) {
  const all = Array.from({ length: doc.numPages }, (_, k) => k + 1);
  if (!PLAY_BILLING || !isSample) return all;
  const advert = await Promise.all(all.map(async (n) => {
    const text = await (await doc.getPage(n)).getTextContent();
    return /store\s*\.\s*italostudy/i.test(text.items.map((x) => ('str' in x ? x.str : '')).join(' '));
  }));
  return all.filter((_, k) => !advert[k]);
}

/** One page. It is only drawn while it is near the screen, so a long book doesn't fill the phone's memory. */
function PdfPage({ doc, n, shape, width, mark }: { doc: PDFDocumentProxy; n: number; shape: number; width: number; mark: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [ownShape, setOwnShape] = useState(shape);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: box.current!.closest('.au-rd-in'), rootMargin: '120% 60%' });
    seen.observe(box.current!);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    const c = canvas.current!;
    if (!near) { c.width = 0; c.height = 0; return; }
    let task: ReturnType<Awaited<ReturnType<PDFDocumentProxy['getPage']>>['render']> | undefined;
    let here = true;
    doc.getPage(n).then((page) => {
      if (!here) return;
      const plain = page.getViewport({ scale: 1 });
      setOwnShape(plain.width / plain.height);
      // Sharp on every screen, but never more than about 9 million dots a page.
      const dots = Math.min(width * Math.min(window.devicePixelRatio || 1, 3), Math.sqrt(9e6 * (plain.width / plain.height)));
      const view = page.getViewport({ scale: dots / plain.width });
      // Drawn aside first, so the old picture stays until the sharper one is ready.
      const next = document.createElement('canvas');
      next.width = Math.round(view.width); next.height = Math.round(view.height);
      task = page.render({ canvasContext: next.getContext('2d')!, viewport: view });
      return task.promise.then(() => { if (!here) return; c.width = next.width; c.height = next.height; c.getContext('2d')!.drawImage(next, 0, 0); next.width = 0; });
    }).catch((e) => { if (e?.name !== 'RenderingCancelledException') console.warn('Page', n, 'was not drawn:', e); });
    return () => { here = false; task?.cancel(); };
  }, [near, doc, n, width]);
  return <div ref={box} data-page={n} className="au-rd-page" style={{ aspectRatio: String(ownShape) }}><canvas ref={canvas} role="img" aria-label={`Page ${n}`} />{mark && <span aria-hidden>{mark}</span>}</div>;
}

/** Reads a book: scroll through the pages, pinch or double-tap to zoom, tap once to hide the bars. */
export default function Reader({ id, title, sample, onClose }: { id: string; title: string; sample?: string; onClose: () => void }) {
  const area = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const [part, setPart] = useState(0);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [book, setBook] = useState<{ doc: PDFDocumentProxy; file: Blob; mark: string | null; shape: number; pages: number[] } | null>(null);
  const [fit, setFit] = useState(0);
  const [zoom, setZoom] = useState(1);
  // Opens where they stopped.
  const [page, setPage] = useState(() => readingAt(id)?.page || 1);
  const [bars, setBars] = useState(true);
  const [saving, setSaving] = useState(false);
  const of = book?.pages.length || 0;
  useEscape(true, onClose);

  useEffect(() => {
    const stop = new AbortController();
    let doc: PDFDocumentProxy | undefined;
    setTrouble(null); setPart(0);
    (async () => {
      const { file, mark } = await load(id, sample, setPart, stop.signal);
      const task = pdfjs.getDocument({ data: await file.arrayBuffer(), useSystemFonts: true, isEvalSupported: false });
      try {
        doc = await task.promise;
        const first = (await doc.getPage(1)).getViewport({ scale: 1 });
        const pages = await pagesOf(doc, Boolean(sample));
        if (stop.signal.aborted) { doc.destroy(); return; }
        setBook({ doc, file, mark, shape: first.width / first.height, pages });
      } catch (e) { console.warn('Book not opened:', e); throw 'file' satisfies Trouble; }
    })().catch((why) => { if (!stop.signal.aborted) setTrouble(why in TROUBLE ? why : 'internet'); });
    return () => { stop.abort(); doc?.destroy(); };
  }, [id, sample, turn]);

  // As wide as the screen, but not wider than a printed page on a tablet.
  useLayoutEffect(() => {
    const el = area.current!;
    const measure = () => setFit(Math.min(el.clientWidth - 16, 820));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const goTo = useCallback((n: number) => {
    const to = sheet.current?.children[n - 1] as HTMLElement | undefined;
    if (to) area.current!.scrollTop = n === 1 ? 0 : to.offsetTop - 72;
  }, []);
  // Also after turning the phone, when every page gets another size.
  useLayoutEffect(() => { if (book && fit && page > 1) goTo(Math.min(page, of)); }, [book, fit]); // eslint-disable-line react-hooks/exhaustive-deps

  const wait = useRef(0);
  const onScroll = () => {
    if (wait.current || !book) return;
    wait.current = requestAnimationFrame(() => {
      wait.current = 0;
      const el = area.current, pages = sheet.current?.children;
      if (!el || !pages) return;
      const line = el.scrollTop + el.clientHeight * 0.4;
      let from = 0, to = pages.length - 1;
      while (from < to) { const mid = Math.ceil((from + to) / 2); if ((pages[mid] as HTMLElement).offsetTop <= line) from = mid; else to = mid - 1; }
      const now = el.scrollTop + el.clientHeight >= el.scrollHeight - 4 ? pages.length : from + 1;
      setPage(now);
      keepReadingAt(id, now, pages.length);
    });
  };
  useEffect(() => () => cancelAnimationFrame(wait.current), []);

  // Zooming keeps the point under the fingers where it is.
  const zoomNow = useRef(1);
  const zoomTo = useCallback((next: number, x?: number, y?: number, settle = true) => {
    const el = area.current, s = sheet.current;
    if (!el || !s) return;
    const z = Math.max(1, Math.min(4, next));
    const px = x ?? el.clientWidth / 2, py = y ?? el.clientHeight / 2;
    const ratio = z / zoomNow.current;
    const left = el.scrollLeft, topNow = el.scrollTop;
    zoomNow.current = z;
    s.style.width = `${fit * z}px`;
    el.scrollLeft = (left + px) * ratio - px;
    el.scrollTop = (topNow + py) * ratio - py;
    if (settle) setZoom(z);
  }, [fit]);

  useEffect(() => {
    const el = area.current!;
    let pinch: { far: number; from: number } | null = null;
    let tap = { at: 0, x: 0, y: 0, moved: false };
    let single = 0;
    const far = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    const start = (e: TouchEvent) => {
      if (e.touches.length === 2) { pinch = { far: far(e), from: zoomNow.current }; tap.moved = true; } else if (e.touches.length === 1) tap = { ...tap, x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false };
    };
    const move = (e: TouchEvent) => {
      if (pinch && e.touches.length === 2) {
        e.preventDefault();
        const at = el.getBoundingClientRect();
        zoomTo(pinch.from * (far(e) / pinch.far), (e.touches[0].clientX + e.touches[1].clientX) / 2 - at.left, (e.touches[0].clientY + e.touches[1].clientY) / 2 - at.top, false);
      } else if (Math.hypot(e.touches[0].clientX - tap.x, e.touches[0].clientY - tap.y) > 10) tap.moved = true;
    };
    const end = (e: TouchEvent) => {
      if (pinch && e.touches.length < 2) { pinch = null; setZoom(zoomNow.current); return; }
      if (tap.moved || e.touches.length || (e.target as HTMLElement).closest('button')) return;
      const at = el.getBoundingClientRect();
      if (Date.now() - tap.at < 280) { clearTimeout(single); tap.at = 0; zoomTo(zoomNow.current > 1.05 ? 1 : 2, tap.x - at.left, tap.y - at.top); } else { tap.at = Date.now(); single = window.setTimeout(() => setBars((b) => !b), 290); }
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    return () => { clearTimeout(single); el.removeEventListener('touchstart', start); el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); };
  }, [zoomTo]);

  const save = async () => {
    if (!book || saving) return;
    setSaving(true);
    const url = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(book.file); }).catch(() => '');
    if (url) await shareFile(`${title.replace(/[^\p{L}\p{N} -]+/gu, '').trim() || 'Book'}.pdf`, url.split('base64,')[1], true).catch((e) => console.warn('Not shared:', e));
    setSaving(false);
  };

  const all = Boolean(book) || Boolean(trouble);
  return createPortal(
    <div className={`au-rd ${bars || !book ? '' : 'is-bare'}`} role="dialog" aria-modal="true" aria-label={title} data-state="open">
      <header>
        <button type="button" className="au-ib" onClick={onClose} aria-label="Close the book"><Icon n="x" s={24} w={2} /></button>
        <p><b>{title}</b>{sample && <small>Sample</small>}</p>
        {/* The server writes the student's name on every page. A file too big for that is only shown, with the name over it. */}
        {book && !sample && !book.mark && <IconBtn n="share" label="Save or send the PDF" disabled={saving} onClick={save} />}
      </header>
      <div ref={area} className="au-rd-in" onScroll={onScroll} tabIndex={0} aria-label="Pages">
        {trouble ? <Empty icon={trouble === 'internet' ? 'wifi' : trouble === 'not_yours' ? 'lock' : 'file'} title={TROUBLE[trouble][0]} action={<Btn onClick={() => setTurn((t) => t + 1)}>Try again</Btn>}>{TROUBLE[trouble][1]}</Empty>
          : !all ? <div className="au-rd-wait" role="status"><Meter v={part || 4} w={180} />{part ? `Opening your book, ${part}%` : 'Opening your book'}</div>
            : <div ref={sheet} className="au-rd-sheet" style={{ width: fit * zoom }}>{book!.pages.map((n) => <PdfPage key={n} doc={book!.doc} n={n} shape={book!.shape} width={fit * zoom} mark={book!.mark} />)}</div>}
      </div>
      {book && (
        <footer>
          <button type="button" className="au-ib" disabled={zoom <= 1} onClick={() => zoomTo([...ZOOM].reverse().find((z) => z < zoom - 0.05) || 1)} aria-label="Smaller"><Icon n="minus" w={2} /></button>
          <label><input type="range" min={1} max={of} value={page} disabled={of < 2} onChange={(e) => goTo(Number(e.target.value))} aria-label="Page" aria-valuetext={`Page ${page} of ${of}`} style={{ '--v': `${of > 1 ? ((page - 1) / (of - 1)) * 100 : 100}%` } as React.CSSProperties} /><span>Page {page} of {of}</span></label>
          <button type="button" className="au-ib" disabled={zoom >= 3} onClick={() => zoomTo(ZOOM.find((z) => z > zoom + 0.05) || 3)} aria-label="Bigger"><Icon n="plus" w={2} /></button>
        </footer>
      )}
    </div>,
    document.body,
  );
}
