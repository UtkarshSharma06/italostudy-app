import { useState, type ReactNode, type RefObject } from 'react';
import { Avatar, Bar, Btn, Chips, Icon, IconBtn, Screen, Search, Sheet } from './kit';

type Tab = 'chat' | 'media' | 'links';
interface ChatProps {
  name: string; image?: string; status: string; onBack: () => void; tab: Tab; setTab: (t: Tab) => void;
  searching: boolean; setSearching: (s: boolean) => void; query: string; setQuery: (q: string) => void;
  admin: boolean; restricted: boolean; onRestrict: () => void; pinned?: { profiles?: { display_name?: string | null }; content?: string | null } | null; onUnpin: () => void; onPinned: () => void;
  listRef: RefObject<HTMLDivElement>; empty: boolean; list: ReactNode; end: ReactNode; foot: ReactNode; children?: ReactNode;
}
export const Chat = (p: ChatProps) => (
  <Screen name="chat" mainRef={p.listRef as RefObject<HTMLElement>}
    bar={
      <>
        <Bar title={<span className="au-chat-t"><Avatar name={p.name} src={p.image} size={38} /><span><b>{p.name}</b><small>{p.status}</small></span></span>} onBack={p.onBack} asks>
          {p.admin && <IconBtn n="lock" on={p.restricted} label={p.restricted ? 'Let everyone write' : 'Let only admins write'} onClick={p.onRestrict} />}
          <IconBtn n={p.searching ? 'x' : 'search'} label={p.searching ? 'Close search' : 'Search'} onClick={() => { p.setSearching(!p.searching); p.setQuery(''); p.setTab('chat'); }} />
        </Bar>
        {p.searching && <div className="au-chat-s"><Search value={p.query} onChange={p.setQuery} placeholder="Search messages" />{!p.query && <Chips label="Show" items={[{ id: 'chat' as Tab, label: 'All' }, { id: 'media' as Tab, label: 'Photos and videos' }, { id: 'links' as Tab, label: 'Links' }]} value={p.tab} onPick={p.setTab} />}</div>}
        {p.pinned && <div className="au-pinned"><Icon n="pin" s={18} /><button type="button" onClick={p.onPinned}><b>{p.pinned.profiles?.display_name || 'Pinned'}</b>{p.pinned.content || 'Pinned file'}</button>{p.admin && <IconBtn n="x" label="Unpin" onClick={p.onUnpin} />}</div>}
      </>
    }
    foot={<div className="au-chat-f">{p.foot}</div>}>
    <div className="au-msgs">{p.empty ? <p className="au-mut au-chat-0">{p.query ? 'No message with that word.' : 'No messages yet. Say hello.'}</p> : p.list}{p.end}</div>
    {p.children}
  </Screen>
);
export const DayLabel = ({ children }: { children: ReactNode }) => <p className="au-day">{children}</p>;

const REACTIONS: Record<string, string> = { '👍': 'Like', '❤️': 'Love', '😂': 'Funny', '😮': 'Wow', '😢': 'Sad', '🙏': 'Thanks' };
const shortOf = (m: any) => m.content?.trim() || (m.file_type?.startsWith('image/') ? 'Photo' : m.file_type?.startsWith('video/') ? 'Video' : m.file_name || 'File');
interface MessageProps {
  m: any; own: boolean; text: ReactNode; time: string; press: Record<string, any>; rootRef: RefObject<HTMLDivElement>;
  reactions: Record<string, { count: number; hasReacted: boolean }>; onReact: (e: string) => void;
  open: boolean; setOpen: (o: boolean) => void; onReply: () => void; onCopy: () => void; onPin?: () => void; pinned?: boolean; onDelete?: () => void; onReport?: () => void; onBlock?: () => void;
  onImage: (url: string) => void; onOriginal?: () => void;
}
export function ChatMessage(p: MessageProps) {
  const { m } = p;
  const media = m.file_url && (m.file_type?.startsWith('image/') || m.file_type?.startsWith('video/'));
  const [asking, setAsking] = useState<'delete' | 'block' | null>(null);
  const act = (fn?: () => void) => () => { fn?.(); setAsking(null); p.setOpen(false); };
  return (
    <div className={`au-m ${p.own ? 'is-mine' : ''}`} ref={p.rootRef} id={`message-${m.id}`} {...p.press}>
      <div className={media && !m.content ? 'is-media' : ''}>
        {!p.own && <b>{m.profiles?.display_name || m.profiles?.username || 'Student'}</b>}
        {m.reply_to && <button type="button" className="au-quote" onClick={p.onOriginal}><b>{m.reply_to.profiles?.display_name || 'Student'}</b>{shortOf(m.reply_to)}</button>}
        {media && (m.file_type.startsWith('video/') ? <video src={m.file_url} controls preload="metadata" playsInline /> : <button type="button" className="au-m-img" aria-label="Open the photo" onClick={() => p.onImage(m.file_url)}><img src={m.file_url} alt="" loading="lazy" /></button>)}
        {m.file_url && !media && <a className="au-m-file" href={m.file_url} target="_blank" rel="noopener noreferrer"><Icon n="file" s={20} />{m.file_name || 'File'}</a>}
        {m.link_preview && <a className="au-quote" href={m.link_preview.url} target="_blank" rel="noopener noreferrer"><b>{m.link_preview.title}</b>{m.link_preview.description}</a>}
        {m.content && <p>{p.text}</p>}
        <em>{p.time}</em>
      </div>
      {Object.keys(p.reactions).length > 0 && <span className="au-reacts">{Object.entries(p.reactions).map(([e, r]) => <button type="button" key={e} aria-pressed={r.hasReacted} aria-label={`${REACTIONS[e] || e}, ${r.count}`} onClick={(ev) => { ev.stopPropagation(); p.onReact(e); }}>{e}{r.count > 1 && ` ${r.count}`}</button>)}</span>}
      <Sheet open={p.open} onClose={() => { setAsking(null); p.setOpen(false); }} title={asking === 'delete' ? 'Delete this message?' : asking === 'block' ? `Block ${m.profiles?.display_name || 'this student'}?` : 'Message'}>
        {asking ? (
          <><p className="au-mut">{asking === 'delete' ? 'It disappears for everyone.' : 'You won’t see their messages. You can undo this in Settings.'}</p><div className="au-sheet-foot"><Btn danger onClick={act(asking === 'delete' ? p.onDelete : p.onBlock)}>{asking === 'delete' ? 'Delete' : 'Block'}</Btn></div></>
        ) : (
          <>
            <div className="au-react">{Object.keys(REACTIONS).map((e) => <button type="button" key={e} aria-label={REACTIONS[e]} onClick={() => { p.onReact(e); p.setOpen(false); }}>{e}</button>)}</div>
            <div className="au-acts">
              <button type="button" onClick={act(p.onReply)}><Icon n="undo" />Reply</button>
              {m.content && <button type="button" onClick={act(p.onCopy)}><Icon n="copy" />Copy</button>}
              {p.onPin && <button type="button" onClick={act(p.onPin)}><Icon n="pin" />{p.pinned ? 'Unpin' : 'Pin'}</button>}
              {p.onReport && <button type="button" onClick={act(p.onReport)}><Icon n="warn" />Report</button>}
              {p.onBlock && <button type="button" onClick={() => setAsking('block')}><Icon n="user" />Block this person</button>}
              {p.onDelete && <button type="button" className="is-bad" onClick={() => setAsking('delete')}><Icon n="trash" />Delete</button>}
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

interface InputProps { value: string; onChange: (v: string) => void; onKeyDown: (e: React.KeyboardEvent) => void; onSend: () => void; onAttach: () => void; busy: boolean; off?: boolean; reply: { user: string; content: string } | null; onCancelReply: () => void; files: File[]; onRemove: (k: number) => void; onEdit: (k: number) => void; picker: ReactNode; children?: ReactNode }
export const ChatInput = (p: InputProps) => (
  <>
    {p.reply && <div className="au-replying"><span><b>{p.reply.user}</b>{p.reply.content}</span><IconBtn n="x" label="Don’t reply" onClick={p.onCancelReply} /></div>}
    {p.files.length > 0 && <div className="au-files">{p.files.map((f, k) => <span key={`${f.name}-${k}`}>{f.type.startsWith('image/') ? <button type="button" aria-label="Crop this photo" onClick={() => p.onEdit(k)}><img src={URL.createObjectURL(f)} alt="" /></button> : <em><Icon n="file" s={20} />{f.name}</em>}<button type="button" aria-label="Remove" className="au-files-x" onClick={() => p.onRemove(k)}><Icon n="x" s={14} w={2.4} /></button></span>)}</div>}
    <div className="au-inp">
      {p.picker}
      <IconBtn n="clip" label="Add a photo or file" onClick={p.onAttach} disabled={p.off || p.busy} />
      <textarea rows={1} value={p.value} aria-label="Message" placeholder={p.files.length ? 'Add a caption' : 'Message'} disabled={p.off || p.busy} onChange={(e) => p.onChange(e.target.value)} onKeyDown={p.onKeyDown} />
      <button type="button" className="au-send" aria-label="Send" onClick={p.onSend} disabled={p.off || p.busy || (!p.value.trim() && !p.files.length)}><Icon n="send" s={20} /></button>
    </div>
    {p.children}
  </>
);
