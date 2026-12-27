import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { loadYTApi } from '@/lib/youtube';
import './lesson-player.css';

export interface Lesson {
  id: string;
  title: string;
  /** YouTube video ID, or `src` for a plain video file. */
  videoId?: string;
  src?: string;
  poster?: string | null;
  seconds?: number | null;
  locked?: boolean;
  done?: boolean;
}

interface Props {
  lessons: Lesson[];
  currentId: string;
  heading?: string;
  onSelect?: (id: string) => void;
  /** Leave out when lessons can't be marked as done. */
  onDone?: (id: string) => void;
  onClose: () => void;
}

/** Turns the phone sideways, hides the system bars and keeps the screen on. See VideoScreenPlugin.java. */
const VideoScreen = registerPlugin<{ set(o: { mode: 'closed' | 'open' | 'full'; awake: boolean }): Promise<void> }>('VideoScreen');
const phoneScreen = (mode: 'closed' | 'open' | 'full', awake = false) => { VideoScreen.set({ mode, awake }).catch(() => {}); };

/** What both kinds of video can do. */
interface Engine {
  play(): void; pause(): void; seek(s: number): void; rate(r: number): void;
  time(): number; length(): number; loaded(): number;
  /** Turns captions on or off. False when the video has none. */
  captions(on: boolean): boolean;
  destroy(): void;
}
interface EngineEvents { ready(): void; state(s: 'playing' | 'paused' | 'waiting' | 'ended'): void; error(message: string): void }

const YT_ERRORS: Record<number, string> = { 100: 'This video was removed or made private.', 101: 'The owner of this video does not allow it to play here.', 150: 'The owner of this video does not allow it to play here.' };

async function youTubeEngine(box: HTMLElement, videoId: string, start: number, on: EngineEvents): Promise<Engine> {
  await loadYTApi();
  const slot = box.appendChild(document.createElement('div'));
  const { YT } = window;
  const p = new YT.Player(slot, {
    videoId, width: '100%', height: '100%',
    playerVars: { autoplay: 1, controls: 0, disablekb: 1, rel: 0, iv_load_policy: 3, fs: 0, playsinline: 1, start: Math.floor(start) || undefined, origin: window.location.origin },
    events: {
      onReady: () => on.ready(),
      onError: (e: any) => on.error(YT_ERRORS[e.data] || 'This video could not be played.'),
      onStateChange: (e: any) => {
        const s = YT.PlayerState;
        if (e.data === s.PLAYING) on.state('playing');
        else if (e.data === s.PAUSED || e.data === s.CUED) on.state('paused');
        else if (e.data === s.BUFFERING) on.state('waiting');
        else if (e.data === s.ENDED) on.state('ended');
      },
    },
  });
  return {
    play: () => p.playVideo?.(), pause: () => p.pauseVideo?.(), seek: (s) => p.seekTo?.(s, true), rate: (r) => p.setPlaybackRate?.(r),
    time: () => p.getCurrentTime?.() || 0, length: () => p.getDuration?.() || 0, loaded: () => p.getVideoLoadedFraction?.() || 0,
    captions: (show) => {
      if (!show) { p.unloadModule?.('captions'); return true; }
      p.loadModule?.('captions');
      p.setOption?.('captions', 'track', { languageCode: 'en' });
      return true;
    },
    destroy: () => { try { p.destroy?.(); } catch { /* already gone */ } box.replaceChildren(); },
  };
}

function fileEngine(box: HTMLElement, src: string, start: number, on: EngineEvents): Engine {
  const v = box.appendChild(document.createElement('video'));
  Object.assign(v, { src, playsInline: true, autoplay: true, controls: false });
  v.onloadedmetadata = () => { if (start) v.currentTime = start; on.ready(); };
  v.onplaying = () => on.state('playing');
  v.onpause = () => on.state(v.ended ? 'ended' : 'paused');
  v.onwaiting = () => on.state('waiting');
  v.onended = () => on.state('ended');
  v.onerror = () => on.error('This video could not be played.');
  return {
    play: () => { v.play().catch(() => on.state('paused')); }, pause: () => v.pause(), seek: (s) => { v.currentTime = s; }, rate: (r) => { v.playbackRate = r; },
    time: () => v.currentTime, length: () => v.duration || 0, loaded: () => v.duration && v.buffered.length ? v.buffered.end(v.buffered.length - 1) / v.duration : 0,
    captions: () => false,
    destroy: () => { v.onerror = v.onpause = null; v.removeAttribute('src'); v.load(); v.remove(); },
  };
}

const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};
const minutes = (sec: number) => sec < 60 ? `${Math.round(sec)} sec` : `${Math.round(sec / 60)} min`;

// The website's player uses the same key, so a lesson continues where it was left on either.
const placeKey = (l: Lesson) => `yt_progress_${l.videoId || l.id}`;
const placeOf = (l: Lesson) => Number(localStorage.getItem(placeKey(l))) || 0;
const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SPEED_KEY = 'italostudy_lesson_speed';

const I = ({ d, fill, size = 24 }: { d: string; fill?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const PLAY = 'M8 5.3v13.4c0 .9 1 1.5 1.8 1l10.4-6.7a1.2 1.2 0 0 0 0-2L9.8 4.3A1.2 1.2 0 0 0 8 5.3Z';
const PAUSE = 'M7.3 4.5h1.9c.8 0 1.3.5 1.3 1.3v12.4c0 .8-.5 1.3-1.3 1.3H7.3c-.8 0-1.3-.5-1.3-1.3V5.8c0-.8.5-1.3 1.3-1.3Zm7.5 0h1.9c.8 0 1.3.5 1.3 1.3v12.4c0 .8-.5 1.3-1.3 1.3h-1.9c-.8 0-1.3-.5-1.3-1.3V5.8c0-.8.5-1.3 1.3-1.3Z';
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';
const LOCK = 'M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11ZM8 11V8a4 4 0 0 1 8 0v3';
const PLANE = 'M21.5 12c0 .9-1.1 1.6-2.5 1.6h-4.6L10 21H7.7l2.2-7.4H5.7L4 15.9H2.2L3.4 12 2.2 8.1H4l1.7 2.3h4.2L7.7 3H10l4.4 7.4H19c1.4 0 2.5.7 2.5 1.6Z';

const Ten = ({ back }: { back?: boolean }) => (
  <svg width="38" height="38" viewBox="0 0 38 38" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <g transform={back ? undefined : 'matrix(-1 0 0 1 38 0)'}><path d="M8.5 12.5A13 13 0 1 1 6 19.5" /><path d="M7 5.5v7.5h7.5" /></g>
    <text x="19" y="23.8" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="currentColor" stroke="none">10</text>
  </svg>
);

/** The app's full-screen lesson player: upright with the chapter underneath, or sideways with only the video. */
export default function LessonPlayer({ lessons, currentId, heading, onSelect, onDone, onClose }: Props) {
  const index = Math.max(0, lessons.findIndex((l) => l.id === currentId));
  const lesson = lessons[index];
  const next = lessons.slice(index + 1).find((l) => !l.locked);

  const box = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const [status, setStatus] = useState<'loading' | 'waiting' | 'playing' | 'paused' | 'ended' | 'error'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(0);
  const [length, setLength] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);

  const [chosenFull, setChosenFull] = useState(false);
  const [sideways, setSideways] = useState(() => window.innerWidth > window.innerHeight);
  const full = chosenFull || sideways;

  const [shown, setShown] = useState(true);
  const [panel, setPanel] = useState(false);
  const [locked, setLocked] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [note, setNote] = useState('');
  const [speed, setSpeed] = useState(() => { const s = Number(localStorage.getItem(SPEED_KEY)); return SPEEDS.includes(s) ? s : 1; });
  const [fast, setFast] = useState(false);
  const [jump, setJump] = useState<{ by: number; n: number } | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const live = useRef({ speed, onDone, lesson });
  live.current = { speed, onDone, lesson };

  /* ---- the video ---- */
  const savePlace = useCallback((l: Lesson) => {
    const e = engine.current;
    if (!e) return;
    const t = e.time(), d = e.length();
    // The first seconds and the very end aren't worth coming back to.
    if (t > 5 && t < d - 5) localStorage.setItem(placeKey(l), String(t));
  }, []);

  useEffect(() => {
    const host = box.current!;
    let gone = false;
    setStatus('loading'); setError(''); setNow(placeOf(lesson)); setLength(0); setLoaded(0); setCountdown(null); setCaptions(false); setShown(true); setPanel(false);
    const on: EngineEvents = {
      ready: () => { if (gone) return; setLength(engine.current?.length() || 0); engine.current?.rate(live.current.speed); },
      state: (s) => {
        if (gone) return;
        setStatus(s);
        if (s === 'playing') setLength(engine.current?.length() || 0);
        if (s === 'paused') savePlace(lesson);
        if (s === 'ended') { localStorage.removeItem(placeKey(lesson)); live.current.onDone?.(lesson.id); }
      },
      error: (message) => { if (!gone) { setStatus('error'); setError(navigator.onLine ? message : 'You are offline. Connect to the internet to watch.'); } },
    };
    (async () => {
      try {
        if (!lesson.videoId && !lesson.src) return on.error('This lesson has no video yet.');
        const e = lesson.videoId ? await youTubeEngine(host, lesson.videoId, placeOf(lesson), on) : fileEngine(host, lesson.src!, placeOf(lesson), on);
        if (gone) e.destroy(); else engine.current = e;
      } catch { on.error('The video could not be loaded. Check your connection.'); }
    })();
    return () => { savePlace(lesson); gone = true; engine.current?.destroy(); engine.current = null; host.replaceChildren(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson.id, attempt]);

  const running = status === 'playing' || status === 'waiting';
  useEffect(() => {
    if (!running) return;
    let ticks = 0;
    const timer = setInterval(() => {
      const e = engine.current;
      if (!e) return;
      setNow(e.time()); setLoaded(e.loaded());
      if (++ticks % 12 === 0) savePlace(live.current.lesson);
    }, 250);
    return () => clearInterval(timer);
  }, [running, savePlace]);

  // Leaving the app stops the lesson, like any video app.
  useEffect(() => {
    const stop = () => engine.current?.pause();
    const hidden = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hidden);
    const paused = CapApp.addListener('pause', stop);
    return () => { document.removeEventListener('visibilitychange', hidden); paused.then((l) => l.remove()); };
  }, []);

  /* ---- the phone ---- */
  useEffect(() => { phoneScreen(full ? 'full' : 'open', running); }, [full, running]);
  useEffect(() => {
    const turned = () => {
      const wide = window.innerWidth > window.innerHeight;
      setSideways(wide);
      // Turning the phone sideways by hand is the same as pressing full screen.
      if (wide) setChosenFull(true);
    };
    window.addEventListener('resize', turned);
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('resize', turned); document.body.style.overflow = scroll; phoneScreen('closed'); };
  }, []);

  /* ---- controls ---- */
  const poke = useRef(0);
  const [pokes, setPokes] = useState(0);
  const show = () => { setShown(true); setPokes(++poke.current); };
  useEffect(() => {
    if (!shown || !running || drag !== null || panel) return;
    const timer = setTimeout(() => setShown(false), 3200);
    return () => clearTimeout(timer);
  }, [shown, running, drag, panel, pokes]);

  const seek = (t: number) => {
    const to = Math.min(Math.max(0, t), Math.max(0, (length || Infinity) - 0.5));
    engine.current?.seek(to); setNow(to); setCountdown(null);
  };
  const toggle = () => {
    if (status === 'error') return setAttempt((a) => a + 1);
    if (status === 'ended') { seek(0); engine.current?.play(); }
    else if (running) engine.current?.pause();
    else engine.current?.play();
    show();
  };
  const jumpTimer = useRef(0);
  const skip = (dir: 1 | -1) => {
    seek((engine.current?.time() ?? now) + dir * 10);
    setJump((j) => j && Math.sign(j.by) === dir ? { by: j.by + dir * 10, n: j.n + 1 } : { by: dir * 10, n: 1 });
    clearTimeout(jumpTimer.current);
    jumpTimer.current = window.setTimeout(() => setJump(null), 700);
  };
  const pickSpeed = (s: number) => { setSpeed(s); localStorage.setItem(SPEED_KEY, String(s)); engine.current?.rate(s); setPanel(false); show(); };
  const say = (text: string) => { setNote(text); setTimeout(() => setNote(''), 2200); };
  const toggleCaptions = () => {
    show();
    if (engine.current?.captions(!captions)) { setCaptions(!captions); say(captions ? 'Captions off' : 'Captions on, if this video has them'); } else say('This video has no captions');
  };

  /* One tap shows or hides the controls, two taps on a side jump 10 seconds, holding plays at double speed. */
  const tap = useRef({ at: 0, side: 0, timer: 0, hold: 0, held: false });
  const down = () => {
    const t = tap.current;
    t.held = false;
    t.hold = window.setTimeout(() => { if (!running || locked) return; t.held = true; setFast(true); setShown(false); engine.current?.rate(2); }, 450);
  };
  const up = (e: React.PointerEvent) => {
    const t = tap.current;
    clearTimeout(t.hold);
    if (t.held) { t.held = false; setFast(false); engine.current?.rate(speed); return; }
    if (e.type !== 'pointerup') return;
    if (locked) return show();
    if (panel) return setPanel(false);
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    const side = x < 0.36 ? -1 : x > 0.64 ? 1 : 0, at = Date.now();
    if (side && t.side === side && at - t.at < 320) { clearTimeout(t.timer); t.at = at; skip(side as 1 | -1); setShown(false); return; }
    t.at = at; t.side = side;
    const flip = () => (shown ? setShown(false) : show());
    clearTimeout(t.timer);
    if (side) t.timer = window.setTimeout(flip, 260); else flip();
  };

  const leaveFull = () => { setLocked(false); setChosenFull(false); setSideways(false); };
  const back = () => (full ? leaveFull() : onClose());

  /* ---- what plays next ---- */
  const open = (l: Lesson) => { savePlace(lesson); onSelect?.(l.id); };
  useEffect(() => { if (status === 'ended' && next && onSelect) setCountdown(6); }, [status]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) { open(next!); return; }
    const timer = setTimeout(() => setCountdown((c) => (c === null ? c : c - 1)), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  const at = drag ?? now;
  const pct = length ? Math.min(100, (at / length) * 100) : 0;
  const poster = lesson.poster || (lesson.videoId ? `https://i.ytimg.com/vi/${lesson.videoId}/hqdefault.jpg` : '');
  const doneCount = useMemo(() => lessons.filter((l) => l.done).length, [lessons]);
  const visible = !locked && !fast && (shown || !running) && status !== 'loading' && status !== 'error' && countdown === null;

  return createPortal(
    <div className={`lp ${full ? 'is-full' : ''}`} role="dialog" aria-modal="true" aria-label={lesson.title}>
      <div className="lp-stage">
        <div ref={box} className="lp-video" />
        {status === 'loading' && poster && <img className="lp-poster" src={poster} alt="" onError={(e) => { e.currentTarget.hidden = true; }} />}

        <div className="lp-touch" onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onContextMenu={(e) => e.preventDefault()} />

        {(status === 'loading' || status === 'waiting') && <span className="lp-spin" role="status" aria-label="Loading" />}
        {jump && <span key={jump.n} className={`lp-jump ${jump.by < 0 ? 'is-back' : ''}`}><Ten back={jump.by < 0} /><b>{jump.by > 0 ? '+' : '−'}{Math.abs(jump.by)} sec</b></span>}
        {fast && <span className="lp-pill">2× speed</span>}
        {note && <span className="lp-pill" role="status">{note}</span>}

        <div className={`lp-ui ${visible ? 'is-on' : ''}`} {...(!visible && { inert: '' as any })}>
          <div className="lp-row lp-head">
            <span className="lp-gap" />
            {full && <p>{lesson.title}</p>}
            <button type="button" aria-label={`Speed, now ${speed}×`} aria-expanded={panel} onClick={() => setPanel(!panel)}><b>{speed}×</b></button>
            {lesson.videoId && <button type="button" aria-label="Captions" aria-pressed={captions} onClick={toggleCaptions}><I d="M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5ZM10.5 10.3a2.2 2.2 0 1 0 0 3.4M16.8 10.3a2.2 2.2 0 1 0 0 3.4" /></button>}
            {full && <button type="button" aria-label="Lock the screen" onClick={() => { setLocked(true); show(); }}><I d={LOCK} /></button>}
          </div>

          <div className="lp-row lp-mid" hidden={panel}>
            <button type="button" aria-label="Back 10 seconds" onClick={() => { skip(-1); show(); }}><Ten back /></button>
            <button type="button" className="lp-play" aria-label={running ? 'Pause' : status === 'ended' ? 'Watch again' : 'Play'} onClick={toggle}>
              {status === 'ended' ? <I d="M5 12a7.5 7.5 0 1 0 2.4-5.5M7 3v4h4" size={32} /> : <I d={running ? PAUSE : PLAY} fill size={34} />}
            </button>
            <button type="button" aria-label="Forward 10 seconds" onClick={() => { skip(1); show(); }}><Ten /></button>
          </div>

          <div className="lp-foot">
            {panel && (
              <div className="lp-speeds" role="group" aria-label="Speed">
                {SPEEDS.map((s) => <button key={s} type="button" aria-pressed={s === speed} onClick={() => pickSpeed(s)}>{s}×</button>)}
              </div>
            )}
            <div className="lp-row lp-times">
              <span>{clock(at)}</span><span>{clock(length)}</span>
            </div>
            <div className="lp-row">
              {/* The route: flown part solid, the rest dotted, with the plane where you are. */}
              <div className={`lp-route ${drag !== null ? 'is-drag' : ''}`} style={{ '--at': `${pct}%`, '--loaded': `${loaded * 100}%` } as React.CSSProperties}>
                <i /><s /><span><I d={PLANE} fill size={26} /></span>
                <input type="range" min={0} max={Math.max(1, Math.floor(length))} step={1} value={Math.floor(at)} aria-label="Position in the lesson" aria-valuetext={`${clock(at)} of ${clock(length)}`}
                  onChange={(e) => { setDrag(Number(e.target.value)); show(); }}
                  onPointerUp={() => { if (drag !== null) seek(drag); setDrag(null); }}
                  onKeyUp={() => { if (drag !== null) seek(drag); setDrag(null); }}
                  onPointerCancel={() => setDrag(null)} />
              </div>
              <button type="button" aria-label={full ? 'Leave full screen' : 'Full screen'} onClick={() => (full ? leaveFull() : setChosenFull(true))}>
                <I d={full ? 'M9 4v3.5A1.5 1.5 0 0 1 7.5 9H4M15 4v3.5A1.5 1.5 0 0 0 16.5 9H20M9 20v-3.5A1.5 1.5 0 0 0 7.5 15H4M15 20v-3.5a1.5 1.5 0 0 1 1.5-1.5H20' : 'M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M20 9V5.5A1.5 1.5 0 0 0 18.5 4H15M4 15v3.5A1.5 1.5 0 0 0 5.5 20H9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15'} />
              </button>
            </div>
          </div>
        </div>

        {locked && <button type="button" className={`lp-unlock ${shown ? '' : 'is-off'}`} onClick={() => { setLocked(false); show(); }}><I d={LOCK} size={20} />Tap to unlock</button>}

        {status === 'error' && (
          <div className="lp-over"><p>{error}</p><button type="button" className="lp-sun" onClick={() => setAttempt((a) => a + 1)}>Try again</button></div>
        )}
        {countdown !== null && next && (
          <div className="lp-over">
            <p><small>Next lesson in {countdown}</small>{next.title}</p>
            <div><button type="button" className="lp-ghost" onClick={() => setCountdown(null)}>Stay here</button><button type="button" className="lp-sun" onClick={() => open(next)}>Play now</button></div>
          </div>
        )}

        {/* Always there, so the way out and Android's back button work whatever is on screen. */}
        <button type="button" data-android-back="" className={`lp-back ${visible || !running && !locked ? '' : 'is-off'}`} tabIndex={visible || !running ? 0 : -1} aria-label={full ? 'Leave full screen' : 'Close the lesson'} onClick={back}>
          <I d={full ? 'M15 5l-7 7 7 7' : 'M5 9l7 7 7-7'} size={26} />
        </button>
      </div>

      {!full && (
        <div className="lp-page">
          {heading && <p className="lp-kicker">{heading}</p>}
          <h2>{lesson.title}</h2>
          {lessons.length > 1 && <p className="lp-count">Lesson {index + 1} of {lessons.length}{doneCount > 0 && `, ${doneCount} done`}</p>}
          {onDone && (
            <button type="button" className={`lp-done ${lesson.done ? 'is-done' : ''}`} disabled={lesson.done} onClick={() => onDone(lesson.id)}>
              {lesson.done && <I d={CHECK} size={20} />}{lesson.done ? 'Lesson done' : 'Mark as done'}
            </button>
          )}
          {lessons.length > 1 && (
            <ol>
              {lessons.map((l, i) => {
                const on = l.id === lesson.id;
                const place = !l.done && l.seconds ? Math.min(100, (placeOf(l) / l.seconds) * 100) : 0;
                return (
                  <li key={l.id}>
                    <button type="button" className={on ? 'is-on' : ''} aria-current={on || undefined} onClick={() => !on && open(l)}>
                      <span className="lp-thumb">
                        {(l.poster || l.videoId) && <img src={l.poster || `https://i.ytimg.com/vi/${l.videoId}/mqdefault.jpg`} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />}
                        {l.locked ? <em><I d={LOCK} size={18} /></em> : on ? <em><I d={PLANE} fill size={20} /></em> : null}
                        {place > 0 && <u style={{ width: `${place}%` }} />}
                      </span>
                      <span className="lp-name">
                        <b>{i + 1}. {l.title}</b>
                        <small>{on ? 'Playing now' : l.locked ? 'For enrolled students' : l.done ? 'Done' : place > 0 ? `${minutes(l.seconds! - placeOf(l))} left` : l.seconds ? minutes(l.seconds) : 'Video'}</small>
                      </span>
                      {l.done && <i><I d={CHECK} size={18} /></i>}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
}
