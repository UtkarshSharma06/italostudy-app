import type { FormEvent, RefObject } from 'react';
import DOMPurify from 'dompurify';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { Area, Btn, clock, cx, day, Field, Icon, IconBtn, Lk, Modal, plural, Row, Seg, Spin, Tag } from './kit';
import './popups.css';

/* ---------- a message from the admin panel ---------- */

interface NoticeProps { open: boolean; onClose: () => void; title?: string; html?: string; image?: string; at?: string; bare?: boolean; button?: { label: string; run: () => void } | null }
export const NoticeWindow = (p: NoticeProps) => (
  <Modal open={p.open} onClose={p.onClose} title={!p.bare && p.title ? p.title : undefined} w={500}>
    {p.at && !p.bare && <p className="dk-when">{day(p.at, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
    {p.image ? <img src={p.image} alt={p.title || ''} style={{ width: '100%', borderRadius: 18 }} /> : <div className="dk-html" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(p.html || '') }} />}
    {p.button ? <Btn wide style={{ marginTop: 24 }} onClick={p.button.run}>{p.button.label}</Btn> : <Btn wide q style={{ marginTop: 24 }} onClick={p.onClose}>Close</Btn>}
  </Modal>
);

export interface NoticeItem { id: string; title?: string | null; short_description?: string | null; created_at: string; is_read?: boolean }
const ago = (d: string) => { const h = (Date.now() - +new Date(d)) / 36e5; return h < 1 ? 'Just now' : h < 24 ? plural(Math.floor(h), 'hour') + ' ago' : h < 48 ? 'Yesterday' : day(d); };
const NoticeRow = ({ n, onOpen }: { n: NoticeItem; onOpen: () => void }) => <Row title={n.title || 'Update'} sub={<>{n.short_description && <>{n.short_description}<br /></>}{ago(n.created_at)}</>} onClick={onOpen} right={n.is_read ? <span /> : <i className="dk-new" aria-label="New" />} />;
interface BellProps { open: boolean; setOpen: (o: boolean) => void; unread: number; items: NoticeItem[]; onOpen: (n: any) => void; onAll: () => void; allOpen: boolean; onAllClose: () => void; all: NoticeItem[]; loading: boolean }
export const Bell = (p: BellProps) => (
  <div className="dk-menu">
    <button type="button" className="dk-ib" onClick={() => p.setOpen(!p.open)} aria-expanded={p.open} title="Notifications" aria-label={p.unread ? `Notifications, ${p.unread} new` : 'Notifications'}><Icon n="bell" />{p.unread > 0 && <i className="dk-dot" />}</button>
    {p.open && (
      <>
        <div className="dk-away" onClick={() => p.setOpen(false)} />
        <div className="dk-menu-l is-right dk-bell">
          <h2>Notifications</h2>
          {p.items.length === 0 ? <p className="dk-mut" style={{ padding: '10px 0 16px' }}>Nothing new.</p> : p.items.map((n) => <NoticeRow key={n.id} n={n} onOpen={() => p.onOpen(n)} />)}
          <Btn q wide sm onClick={p.onAll}>See all</Btn>
        </div>
      </>
    )}
    <Modal open={p.allOpen} onClose={p.onAllClose} title="All notifications" w={560}>
      {p.loading ? <div className="dk-wait"><Spin s={26} /></div> : p.all.length === 0 ? <p>Nothing here yet.</p> : p.all.map((n) => <NoticeRow key={n.id} n={n} onOpen={() => p.onOpen(n)} />)}
    </Modal>
  </div>
);

/* ---------- CEnT-S seats ---------- */

export interface Slot { id: string; location?: string; city?: string; university?: string; test_date?: string; seats_count?: string | number; seats?: string | number }
interface SeatsProps { open: boolean; onClose: () => void; state: 'on' | 'expired' | 'off'; slots: Slot[]; loading: boolean; onRefresh: () => void; linked: boolean; onTelegram: () => void; onUnlink: () => void; onPlans: () => void; onBook: () => void }
export const SeatsWindow = (p: SeatsProps) => p.state !== 'on' ? (
  <Modal open={p.open} onClose={p.onClose} title={p.state === 'expired' ? 'Your plan has ended' : 'CEnT-S slot tracker'} w={480}>
    <p>{p.state === 'expired' ? 'Renew Global to see the open seats and get Telegram alerts again.' : 'We check the CISIA calendar for you. When a seat opens you get a message on Telegram, with the city, the date and how many are left.'}</p>
    <Btn wide style={{ marginTop: 24 }} onClick={p.onPlans}>{p.state === 'expired' ? 'Renew the plan' : 'Get Global'}</Btn>
    <Btn wide q style={{ marginTop: 10 }} onClick={p.onClose}>Not now</Btn>
  </Modal>
) : (
  <Modal open={p.open} onClose={p.onClose} title="Open seats" w={620} foot={
    p.linked ? <><Btn q onClick={p.onUnlink}>Disconnect Telegram</Btn><Btn onClick={p.onTelegram}>Open Telegram</Btn></> : <Btn onClick={p.onTelegram}>Send me Telegram alerts</Btn>
  }>
    <p className="dk-seats-h">{p.linked ? 'Telegram alerts are on.' : 'CEnT-S seats, straight from the CISIA calendar.'}<Lk onClick={p.onRefresh} disabled={p.loading}>{p.loading ? 'Checking' : 'Check again'}</Lk></p>
    <div className="dk-seats">
      {p.loading ? <div className="dk-wait"><Spin s={26} /></div> : p.slots.length === 0 ? <p style={{ padding: '30px 0' }}>No open seats right now. New ones appear without notice, so keep the alerts on.</p>
        : p.slots.map((s) => {
          const n = Number.parseInt(String(s.seats_count ?? s.seats ?? ''), 10);
          return <Row key={s.id} title={s.university || s.city} sub={[s.city, /casa/i.test(s.location || '') ? 'CEnT@home' : 'At the university', s.test_date && day(s.test_date)].filter(Boolean).join(', ')} right={<>{n > 0 && <strong className={n <= 10 ? 'dk-few' : ''}>{plural(n, 'seat')}</strong>}<Btn q sm onClick={p.onBook}>Book</Btn></>} />;
        })}
    </div>
  </Modal>
);

/* ---------- what do you think of the site? ---------- */

const Stars = ({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) => (
  <div className="dk-stars"><span>{label}</span><div role="radiogroup" aria-label={label}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} of 5`} className={value >= n ? 'on' : ''} onClick={() => onChange(n)}>{n}</button>)}</div></div>
);
export interface FeedbackProps {
  open: boolean; onClose: () => void; step: number; setStep: (n: number) => void; canGo: boolean; busy: boolean; onSend: () => void; canSend: boolean;
  category: string; setCategory: (c: string) => void; rating: number; setRating: (n: number) => void; review: string; setReview: (t: string) => void; words: number; maxWords: number;
  questions: [number, (n: number) => void]; mocks: [number, (n: number) => void]; videos: [number, (n: number) => void]; design: [number, (n: number) => void]; trust: [number, (n: number) => void];
  bugs: boolean; setBugs: (b: boolean) => void; bugText: string; setBugText: (t: string) => void; nps: number | null; setNps: (n: number) => void; wish: string; setWish: (t: string) => void;
}
export const FeedbackWindow = (p: FeedbackProps) => (
  <Modal open={p.open} onClose={p.onClose} w={560} title={['What is it about?', 'How is the content?', 'And the site itself?', 'Last one'][p.step - 1]} foot={
    <>{p.step > 1 && <Btn q onClick={() => p.setStep(p.step - 1)}>Back</Btn>}{p.step < 4 ? <Btn disabled={!p.canGo} onClick={() => p.setStep(p.step + 1)}>Next</Btn> : <Btn disabled={!p.canSend} busy={p.busy} onClick={p.onSend}>Send</Btn>}</>
  }>
    <div className="dk-step" aria-label={`Step ${p.step} of 4`}>{[1, 2, 3, 4].map((n) => <i key={n} className={n <= p.step ? 'on' : ''} />)}</div>
    {p.step === 1 && <>
      <Seg label="About" value={p.category} onPick={p.setCategory} items={[{ id: 'bug', label: 'A bug' }, { id: 'content', label: 'Content' }, { id: 'feature', label: 'An idea' }, { id: 'general', label: 'Something else' }]} />
      <Area className="dk-gap" label="Tell us" value={p.review} onChange={(e) => p.setReview(e.target.value)} placeholder={p.category === 'bug' ? 'What went wrong, and on which page?' : 'What do you like, and what should be better?'} note={p.words > p.maxWords ? <span className="dk-wrong">{p.words} words. Please keep it under {p.maxWords}.</span> : `${p.words} of ${p.maxWords} words`} />
      <Stars label="ItaloStudy overall" value={p.rating} onChange={p.setRating} />
    </>}
    {p.step === 2 && <><Stars label="Questions" value={p.questions[0]} onChange={p.questions[1]} /><Stars label="Mock tests" value={p.mocks[0]} onChange={p.mocks[1]} /><Stars label="Video lessons" value={p.videos[0]} onChange={p.videos[1]} /></>}
    {p.step === 3 && <>
      <Stars label="Easy to use" value={p.design[0]} onChange={p.design[1]} /><Stars label="Safe with my account" value={p.trust[0]} onChange={p.trust[1]} />
      <div className="dk-stars"><span>Did something break?</span><Seg label="Did something break?" value={p.bugs ? 'yes' : 'no'} onPick={(v) => p.setBugs(v === 'yes')} items={[{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }]} /></div>
      {p.bugs && <Area className="dk-gap" value={p.bugText} onChange={(e) => p.setBugText(e.target.value)} placeholder="What happened, and on which page?" aria-label="What happened" />}
    </>}
    {p.step === 4 && <>
      <p>Would you tell a friend about ItaloStudy? 0 is never, 10 is for sure.</p>
      <div className="dk-nps" role="radiogroup" aria-label="From 0 to 10">{Array.from({ length: 11 }, (_, n) => <button key={n} type="button" role="radio" aria-checked={p.nps === n} className={p.nps === n ? 'on' : ''} onClick={() => p.setNps(n)}>{n}</button>)}</div>
      <Area className="dk-gap" label="One thing you’d change" value={p.wish} onChange={(e) => p.setWish(e.target.value)} />
    </>}
  </Modal>
);

/* ---------- support ---------- */

interface Ticket { id: string; subject: string; status: 'open' | 'closed'; has_unread_admin_reply: boolean; created_at: string }
interface SupportProps {
  open: boolean; setOpen: (o: boolean) => void; button: boolean; unread: number; view: string; setView: (v: any) => void;
  topics: { id: string; question: string; answer: string }[]; topic: { question: string; answer: string } | null; setTopic: (t: any) => void;
  tickets: Ticket[]; ticket: Ticket | null; setTicket: (t: any) => void; messages: { id: string; message: string; sender_type: 'user' | 'admin'; created_at: string }[]; loading: boolean; end: RefObject<HTMLDivElement>;
  subject: string; setSubject: (s: string) => void; text: string; setText: (s: string) => void; busy: boolean; onCreate: (e: FormEvent) => void; onReply: (e: FormEvent) => void;
}
export const SupportPanel = (p: SupportProps) => {
  const back = p.view === 'main' ? null : p.view === 'ticket-detail' ? 'ticket-list' : 'main';
  const title = p.view === 'main' ? 'How can we help?' : p.view === 'new-ticket' ? 'New message' : p.view === 'ticket-list' ? 'Your messages' : p.view === 'ticket-detail' ? p.ticket?.subject : 'Help';
  const ticketRow = (t: Ticket) => <Row key={t.id} title={t.subject} sub={`${t.status === 'open' ? 'Open' : 'Closed'}, ${ago(t.created_at).toLowerCase()}`} onClick={() => { p.setTicket(t); p.setView('ticket-detail'); }} right={t.has_unread_admin_reply && t.status === 'open' ? <Tag tone="acc">New reply</Tag> : undefined} />;
  return (
    <div className="dk">
      {p.open && (
        <div className="dk-help" role="dialog" aria-label="Support">
          <header>{back && <IconBtn n="back" label="Back" onClick={() => p.setView(back)} />}<h2>{title}</h2><IconBtn n="x" label="Close" onClick={() => p.setOpen(false)} /></header>
          {p.view === 'main' && (
            <div className="dk-help-b">
              <p className="dk-mut">We usually answer within a few hours.</p>
              <Btn wide style={{ margin: '16px 0 8px' }} onClick={() => p.setView('new-ticket')}>Write to us</Btn>
              {p.tickets.slice(0, 2).map(ticketRow)}
              {p.tickets.length > 2 && <Lk style={{ padding: '8px 0' }} onClick={() => p.setView('ticket-list')}>All {p.tickets.length} messages</Lk>}
              {p.topics.length > 0 && <h3>Common questions</h3>}
              {p.topics.map((t) => <Row key={t.id} title={t.question} onClick={() => { p.setTopic(t); p.setView('topic-detail'); }} />)}
              <p className="dk-mut" style={{ marginTop: 18 }}>Or email <a className="dk-lk" href="mailto:info@italostudy.com">info@italostudy.com</a></p>
            </div>
          )}
          {p.view === 'new-ticket' && (
            <form className="dk-help-b" onSubmit={p.onCreate}>
              <Field label="Subject" value={p.subject} onChange={(e) => p.setSubject(e.target.value)} />
              <Area className="dk-gap" label="Message" value={p.text} onChange={(e) => p.setText(e.target.value)} rows={7} />
              <Btn type="submit" wide style={{ marginTop: 18 }} busy={p.busy} disabled={!p.subject.trim() || !p.text.trim()}>Send</Btn>
            </form>
          )}
          {p.view === 'ticket-list' && <div className="dk-help-b">{p.tickets.length ? p.tickets.map(ticketRow) : <p className="dk-mut">You haven’t written to us yet.</p>}</div>}
          {(p.view === 'topic-detail' || p.view === 'topic-list') && (
            <div className="dk-help-b">
              {p.view === 'topic-list' ? p.topics.map((t) => <Row key={t.id} title={t.question} onClick={() => { p.setTopic(t); p.setView('topic-detail'); }} />) : <><h3 style={{ marginTop: 0 }}>{p.topic?.question}</h3><p style={{ fontSize: 16, lineHeight: '25px', whiteSpace: 'pre-line' }}>{p.topic?.answer}</p><Btn q style={{ marginTop: 22 }} onClick={() => p.setView('new-ticket')}>Still need help</Btn></>}
            </div>
          )}
          {p.view === 'ticket-detail' && p.ticket && (
            <>
              <div className="dk-help-b dk-talk">
                {p.loading ? <div className="dk-wait"><Spin s={26} /></div> : p.messages.map((m) => <div key={m.id} className={cx('dk-say-m', m.sender_type === 'user' && 'me')}><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{m.message}</ReactMarkdown><small>{clock(m.created_at)}</small></div>)}
                <div ref={p.end} />
              </div>
              {p.ticket.status === 'closed' ? <p className="dk-mut" style={{ padding: '14px 24px 20px' }}>This conversation is closed.</p> : (
                <form className="dk-help-f" onSubmit={p.onReply}>
                  <textarea value={p.text} rows={1} aria-label="Message" placeholder="Write a message" onChange={(e) => p.setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); p.onReply(e); } }} />
                  <Btn type="submit" busy={p.busy} disabled={!p.text.trim()} aria-label="Send"><Icon n="up" w={2.200} /></Btn>
                </form>
              )}
            </>
          )}
        </div>
      )}
      {p.button && <button type="button" className={cx('dk-help-o', p.open && 'on')} onClick={() => p.setOpen(!p.open)} aria-label={p.open ? 'Close support' : 'Support'} title="Support"><Icon n={p.open ? 'x' : 'q'} s={22} />{!p.open && p.unread > 0 && <b>{p.unread}</b>}</button>}
    </div>
  );
};
