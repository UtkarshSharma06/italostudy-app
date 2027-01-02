import DOMPurify from 'dompurify';
import { leadsToShop } from '@/lib/nativeApp';
import { Btn, Empty, Page, PageBar, Row, Section, Sheet } from './kit';

interface Notice { id: string; title: string | null; short_description: string | null; created_at: string }
export function Notices({ list, onOpen, onBack }: { list: Notice[]; onOpen: (n: any) => void; onBack: () => void }) {
  const today = new Date().toDateString();
  const groups = [['Today', list.filter((n) => new Date(n.created_at).toDateString() === today)], ['Earlier', list.filter((n) => new Date(n.created_at).toDateString() !== today)]] as const;
  return (
    <>
      <PageBar title="Notifications" onBack={onBack} />
      <Page>
        {!list.length && <Empty icon="bell" title="Nothing new">News about your exam and your account appears here.</Empty>}
        {groups.map(([title, items]) => items.length > 0 && <Section key={title} title={title}><div className="au-lines">{items.map((n) => <Row key={n.id} title={n.title || 'News'} sub={[n.short_description, title === 'Earlier' && new Date(n.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })].filter(Boolean).join(', ') || undefined} onClick={() => onOpen(n)} />)}</div></Section>)}
      </Page>
    </>
  );
}
/** Keeps the words of a link to the shop, without the link, where it isn't allowed. */
const withoutShop = (html: string) => html.replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, (link, words) => (leadsToShop(link) ? words : link));
interface NoticeProps { open: boolean; onClose: () => void; title: string; html?: string; image?: string; at?: string; bare?: boolean; button?: string | null; onButton: () => void }
export const NoticeSheet = (p: NoticeProps) => (
  <Sheet open={p.open} onClose={p.onClose} title={p.bare ? undefined : p.title || 'News'}>
    {!p.bare && p.at && <p className="au-mut">{new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
    {p.image ? <img className="au-pic" src={p.image} alt={p.title} /> : <div className="au-body au-html" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(withoutShop(p.html || '')) }} />}
    <div className="au-sheet-foot"><Btn onClick={p.button ? p.onButton : p.onClose}>{p.button || 'Close'}</Btn></div>
  </Sheet>
);
