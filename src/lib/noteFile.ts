import { supabase } from '@/integrations/supabase/client';
import { IS_NATIVE_APP } from '@/lib/nativeApp';

const BUCKET = 'notes-pdfs';
const HOURS = 2;
const driveId = (url: string) => url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]+)/)?.[1];

/**
 * Note PDFs are in a private folder. Supabase hands out a link that works for two hours, and only to students whose
 * plan includes the file (see supabase/notes-storage.sql in the admin project). `null` means it can't be opened.
 */
export async function noteLink(url: string, saveAs?: string): Promise<string | null> {
  const path = url.split(`/object/public/${BUCKET}/`)[1];
  if (!path) return url;
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(decodeURIComponent(path), HOURS * 3600, saveAs ? { download: `${saveAs}.pdf` } : undefined);
  if (data?.signedUrl) return data.signedUrl;
  // As long as the folder is still public, the address itself works.
  const open = saveAs ? `${url}?download=${encodeURIComponent(`${saveAs}.pdf`)}` : url;
  return fetch(url, { method: 'HEAD', cache: 'no-store' }).then((r) => (r.ok ? open : null)).catch(() => null);
}

const click = (href: string, name: string) => {
  const a = document.createElement('a');
  a.href = href;
  a.setAttribute('download', name);
  document.body.appendChild(a);
  a.click();
  a.remove();
};

/** Opens a note in a new tab, or saves it. Says whether that worked. */
export async function openNote(note: { title: string; pdf_url: string }, save = false): Promise<boolean> {
  const drive = driveId(note.pdf_url);
  if (drive) { click(`https://drive.google.com/uc?export=download&id=${drive}`, `${note.title}.pdf`); return true; }
  // Safari only allows a new tab at the moment of the click, so it's opened before the link is there.
  const tab = save || IS_NATIVE_APP ? null : window.open('', '_blank');
  const link = await noteLink(note.pdf_url, save ? note.title.trim() : undefined).catch(() => null);
  if (!link) { tab?.close(); return false; }
  if (save) click(link, `${note.title}.pdf`);
  else if (tab) { tab.opener = null; tab.location.href = link; }
  else window.open(link, '_blank');
  return true;
}
