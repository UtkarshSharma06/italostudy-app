import { useContext, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Avatar, Btn, cx, Icon, IconBtn, Menu, MenuItem, Modal, Page, Search, Seg, TopSlot } from './kit';
import './chat.css';

type Tab = 'chat' | 'media' | 'links';
interface ChatProps {
  name: string; image?: string; status: string; tab: Tab; setTab: (t: Tab) => void;
  searching: boolean; setSearching: (s: boolean) => void; query: string; setQuery: (q: string) => void;
  admin: boolean; restricted: boolean; onRestrict: () => void; pinned?: { profiles?: { display_name?: string | null }; content?: string | null } | null; onUnpin: () => void; onPinned: () => void;
  listRef: RefObject<HTMLDivElement>; empty: boolean; list: ReactNode; end: ReactNode; foot: ReactNode; children?: ReactNode;
}
export function Chat(p: ChatProps) {
  const slot = useContext(TopSlot);
  const title = (
    <div className="dk-chat-t"><Avatar src={p.image} name={p.name} s={42} /><span><b>{p.name}</b><small>{p.status}</small></span>
      <span style={{ display: 'flex', color: 'var(--mut)', marginLeft: 6 }}><IconBtn n={p.searching ? 'x' : 'search'} label={p.searching ? 'Close search' : 'Search messages'} onClick={() => { p.setSearching(!p.searching); p.setQuery(''); p.setTab('chat'); }} />
        {p.admin && <IconBtn n="lock" on={p.restricted} label={p.restricted ? 'Let everyone write' : 'Let only admins write'} onClick={p.onRestrict} />}</span>
    </div>
  );
  return (
    <div className="dk-chat">
      {slot ? createPortal(title, slot) : title}
      {p.searching && <div className="dk-chat-s"><Search value={p.query} onChange={p.setQuery} placeholder="Search messages" w={360} />{!p.query && <Seg<Tab> label="Show" items={[{ id: 'chat', label: 'All' }, { id: 'media', label: 'Photos and videos' }, { id: 'links', label: 'Links' }]} value={p.tab} onPick={p.setTab} />}</div>}
      {p.pinned && <div className="dk-pin"><Icon n="pin" s={18} /><button type="button" onClick={p.onPinned}><b>{p.pinned.profiles?.display_name || 'Pinned'}</b>{p.pinned.content || 'Pinned file'}</button>{p.admin && <IconBtn n="x" label="Unpin" onClick={p.onUnpin} />}</div>}
      <div className="ms" ref={p.listRef}>{p.empty ? <p className="dk-mut" style={{ margin: 'auto', fontSize: 17 }}>{p.query ? 'No message with that word.' : p.tab === 'chat' ? 'No messages yet. Say hello.' : 'Nothing here yet.'}</p> : p.list}{p.end}</div>
      <div className="dk-cin">{p.foot}</div>
      {p.children}
    </div>
  );
}
export const DayLabel = ({ children }: { children: ReactNode }) => <p className="dk-day">{children}</p>;

const REACTIONS: Record<string, string> = { '👍': 'Like', '❤️': 'Love', '😂': 'Funny', '😮': 'Wow', '😢': 'Sad', '🙏': 'Thanks' };
const shortOf = (m: any) => m.content?.trim() || (m.file_type?.startsWith('image/') ? 'Photo' : m.file_type?.startsWith('video/') ? 'Video' : m.file_name || 'File');
interface MessageProps {
  m: any; own: boolean; text: ReactNode; time: string; avatar?: string | null; rootRef: RefObject<HTMLDivElement>;
  reactions: Record<string, { count: number; hasReacted: boolean }>; onReact: (e: string) => void;
  onReply: () => void; onCopy: () => void; onPin?: () => void; pinned?: boolean; onDelete?: () => void; onReport?: () => void; onBlock?: () => void;
  onImage: (url: string) => void; onOriginal?: () => void;
}
export function Message(p: MessageProps) {
  const { m } = p;
  const [asking, setAsking] = useState(false);
  const image = m.file_url && m.file_type?.startsWith('image/'), video = m.file_url && m.file_type?.startsWith('video/');
  const name = m.profiles?.display_name || m.profiles?.username || 'Student';
  return (
    <div className={cx('dk-m', p.own && 'me')} ref={p.rootRef} id={`message-${m.id}`}>
      {!p.own && <Avatar src={p.avatar} name={name} />}
      <div>
        {!p.own && <span className="nm">{name}</span>}
        <div className={cx('bu', (image || video) && !m.content && 'is-pic')}>
          {m.reply_to && <button type="button" className="qu" onClick={p.onOriginal}><b>{m.reply_to.profiles?.display_name || 'Student'}</b>{shortOf(m.reply_to)}</button>}
          {image && <button type="button" aria-label="Open the photo" onClick={() => p.onImage(m.file_url)}><img src={m.file_url} alt="" loading="lazy" /></button>}
          {video && <video src={m.file_url} controls preload="metadata" />}
          {m.file_url && !image && !video && <a className="fl" href={m.file_url} target="_blank" rel="noopener noreferrer"><Icon n="file" s={20} />{m.file_name || 'File'}</a>}
          {m.link_preview && <a className="qu" style={{ textDecoration: 'none' }} href={m.link_preview.url} target="_blank" rel="noopener noreferrer"><b>{m.link_preview.title}</b>{m.link_preview.description}</a>}
          {m.content && <p>{p.text}</p>}
        </div>
        {Object.keys(p.reactions).length > 0 && <span className="rc">{Object.entries(p.reactions).map(([e, r]) => <button type="button" key={e} aria-pressed={r.hasReacted} aria-label={`${REACTIONS[e] || e}, ${r.count}`} onClick={() => p.onReact(e)}>{e}{r.count > 1 && ` ${r.count}`}</button>)}</span>}
      </div>
      <time>{p.time}</time>
      <div className="ac"><IconBtn n="undo" label="Reply" s={19} onClick={p.onReply} />
        <Menu align={p.own ? 'right' : 'left'} up button={({ toggle }) => <IconBtn n="more" label="More" s={19} onClick={toggle} />} items={(close) => <>
          <div className="em">{Object.keys(REACTIONS).map((e) => <button type="button" key={e} aria-label={REACTIONS[e]} onClick={() => { p.onReact(e); close(); }}>{e}</button>)}</div>
          {m.content && <MenuItem icon="copy" onClick={() => { p.onCopy(); close(); }}>Copy</MenuItem>}
          {p.onPin && <MenuItem icon="pin" onClick={() => { p.onPin!(); close(); }}>{p.pinned ? 'Unpin' : 'Pin'}</MenuItem>}
          {p.onReport && <MenuItem icon="warn" onClick={() => { p.onReport!(); close(); }}>Report</MenuItem>}
          {p.onBlock && <MenuItem icon="user" onClick={() => { p.onBlock!(); close(); }}>Block this person</MenuItem>}
          {p.onDelete && <MenuItem icon="trash" onClick={() => { setAsking(true); close(); }}>Delete</MenuItem>}
        </>} />
      </div>
      <Modal open={asking} onClose={() => setAsking(false)} title="Delete this message?" foot={<><Btn danger onClick={() => { setAsking(false); p.onDelete?.(); }}>Delete</Btn><Btn q onClick={() => setAsking(false)}>Keep it</Btn></>}><p>It disappears for everyone.</p></Modal>
    </div>
  );
}
export const Gone = ({ own, children }: { own?: boolean; children: ReactNode }) => <p className={cx('dk-m-x', own && 'me')}>{children}</p>;

interface InputProps { value: string; onChange: (v: string) => void; onKeyDown: (e: React.KeyboardEvent) => void; onSend: () => void; onAttach: () => void; busy: boolean; off?: boolean; reply: { user: string; content: string } | null; onCancelReply: () => void; files: File[]; onRemove: (k: number) => void; onEdit: (k: number) => void; picker: ReactNode; children?: ReactNode }
export const ChatInput = (p: InputProps) => (
  <>
    {p.reply && <div className="re"><Icon n="undo" s={18} /><p><b>{p.reply.user}</b>{p.reply.content}</p><IconBtn n="x" label="Don’t reply" onClick={p.onCancelReply} /></div>}
    {p.files.length > 0 && <div className="fs">{p.files.map((f, k) => <span key={`${f.name}-${k}`}>{f.type.startsWith('image/') ? <button type="button" aria-label="Crop this photo" onClick={() => p.onEdit(k)}><img src={URL.createObjectURL(f)} alt="" /></button> : <em><Icon n="file" s={20} />{f.name}</em>}<button type="button" className="x" aria-label="Remove" onClick={() => p.onRemove(k)}><Icon n="x" s={14} w={2.4} /></button></span>)}</div>}
    <div className="bx">{p.picker}
      <IconBtn n="clip" label="Add a photo or file" onClick={p.onAttach} disabled={p.off || p.busy} />
      <textarea rows={1} value={p.value} aria-label="Message" placeholder={p.files.length ? 'Add a caption' : 'Write a message'} disabled={p.off || p.busy} onChange={(e) => p.onChange(e.target.value)} onKeyDown={p.onKeyDown} />
      <button type="button" className="go" aria-label="Send" onClick={p.onSend} disabled={p.off || p.busy || (!p.value.trim() && !p.files.length)}><Icon n="up" s={21} w={2.2} /></button>
    </div>
    {p.children}
  </>
);
export const Lightbox = ({ src, at, of, zoom, setZoom, onPrev, onNext, onDownload, onClose }: { src: string; at: number; of: number; zoom: number; setZoom: (z: number) => void; onPrev?: () => void; onNext?: () => void; onDownload: () => void; onClose: () => void }) => (
  <div className="dk dk-lbx" role="dialog" aria-label="Photo" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <header><span>{of > 1 && `${at + 1} of ${of}`}</span><div><IconBtn n="minus" label="Smaller" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))} /><IconBtn n="plus" label="Bigger" onClick={() => setZoom(Math.min(3, zoom + 0.25))} /><IconBtn n="dl" label="Download" onClick={onDownload} /><IconBtn n="x" label="Close" onClick={onClose} /></div></header>
    <img src={src} alt="" style={{ transform: `scale(${zoom})` }} />
    {onPrev && <IconBtn n="back" label="Previous photo" onClick={onPrev} {...{ style: { left: 28 } }} />}{onNext && <IconBtn n="go" label="Next photo" onClick={onNext} {...{ style: { right: 28 } }} />}
  </div>
);
export const Crop = ({ children, zoom, setZoom, onClose, onSave, busy }: { children: ReactNode; zoom: number; setZoom: (z: number) => void; onClose: () => void; onSave: () => void; busy: boolean }) => (
  <Modal open onClose={onClose} title="Crop the photo" foot={<><Btn busy={busy} onClick={onSave}>Save</Btn><Btn q onClick={onClose}>Cancel</Btn></>}>
    <div className="dk-crop">{children}</div>
    <label className="dk-zoom"><Icon n="minus" s={18} /><input type="range" aria-label="Zoom" min={1} max={3} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /><Icon n="plus" s={18} /></label>
  </Modal>
);

/** /community/upgrade */
export function Join({ onPlans, onChat, price }: { onPlans: () => void; onChat: () => void; price?: string }) {
  return (
    <Page>
      <div className="dk-join">
        <div><h1>Study with people sitting the same test</h1><p>Ask about a question, find someone for tonight’s mock, share notes.</p>
          <div className="go"><Btn lg onClick={onPlans}>See plans</Btn>{price && <span>Global from {price}</span>}</div></div>
        <div className="pv" aria-hidden="true">
          <div className="dk-m"><Avatar name="D A" /><div className="bu">Why is the answer 0.2 M and not 0.1 M?</div></div>
          <div className="dk-m"><Avatar name="P S" /><div className="bu">Half a litre. So 0.1 ÷ 0.5.</div></div>
          <div className="dk-m me"><div className="bu">Same here, I lost that mark too.</div></div>
        </div>
      </div>
      <div className="dk-j3"><div><b>Quick answers</b><p>Post the question you’re stuck on. Someone has usually solved it.</p></div><div><b>Files and photos</b><p>Send your working, a page of notes or a PDF.</p></div><div><b>Looked after</b><p>We remove spam and anything unkind.</p></div></div>
      <div style={{ marginTop: 40 }}><Btn q onClick={onChat}>Back to home</Btn></div>
    </Page>
  );
}
