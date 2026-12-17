(function () {
  const STORE_ICON =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1D1D1F"/><stop offset="1" stop-color="#3A3A3C"/></linearGradient></defs><rect width="512" height="512" rx="124" fill="url(#sg)"/><path d="M126 172c0-20 14-34 34-34 40 0 74 16 96 42 22-26 56-42 96-42 20 0 34 14 34 34v186c0 16-14 28-30 26-34-4-68 10-100 34-32-24-66-38-100-34-16 2-30-10-30-26V172z" fill="none" stroke="#fff" stroke-width="32" stroke-linejoin="round"/><path d="M256 180v202" stroke="#fff" stroke-width="24" stroke-linecap="round" opacity=".55"/></svg>'
    );

  const CENTS_BOOKS = [
    { title: 'Biology', pages: '169 pages', img: '/images/store-books/cents-biology.webp' },
    { title: 'Chemistry', pages: '137 pages', img: '/images/store-books/cents-chemistry.webp' },
    { title: 'Mathematics', pages: '115 pages', img: '/images/store-books/cents-mathematics.webp' },
    { title: 'Physics', pages: '114 pages', img: '/images/store-books/cents-physics.webp' },
    { title: 'Reasoning & Data', pages: '76 pages', img: '/images/store-books/cents-reasoning.webp' },
    { title: 'Reading Comp.', pages: '96 pages', img: '/images/store-books/cents-reading.webp' },
  ];

  const IMAT_BOOKS = [
    { title: 'Reading & GK', meta: 'Book 1 · 102p', img: '/images/store-books/imat-reading.webp' },
    { title: 'Logical Reasoning', meta: 'Book 2 · 86p', img: '/images/store-books/imat-reasoning.webp' },
    { title: 'Biology', meta: 'Book 3 · 141p', img: '/images/store-books/imat-biology.webp' },
    { title: 'Chemistry', meta: 'Book 4 · 114p', img: '/images/store-books/imat-chemistry.webp' },
    { title: 'Physics & Math', meta: 'Book 5 · 100p', img: '/images/store-books/imat-physics-math.webp' },
  ];

  const ICON_BOOK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>';
  const ICON_LAYERS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>';
  const ICON_TARGET = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>';
  const ICON_TAG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/></svg>';

  const CSS = `
  .sti-bd{position:fixed;inset:0;z-index:9998;background:rgba(15,23,42,.52);backdrop-filter:blur(18px) saturate(1.2);-webkit-backdrop-filter:blur(18px) saturate(1.2);opacity:0;transition:opacity .38s ease}
  .sti-bd.on{opacity:1}
  .sti-wrap{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Inter","Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
  .sti{position:relative;width:min(1060px,100%);border-radius:28px;background:#fff;color:#1D1D1F;pointer-events:auto;overflow:hidden;
    box-shadow:0 48px 120px -24px rgba(0,0,0,.38),0 0 0 1px rgba(0,0,0,.07);transform:translateY(22px) scale(.96);opacity:0;
    transition:transform .56s cubic-bezier(.16,1,.3,1),opacity .32s ease;will-change:transform,clip-path}
  .sti.on{transform:none;opacity:1}
  .sti-in{transition:transform .25s ease,opacity .25s}
  .sti-grid{display:grid;grid-template-columns:388px 1fr;min-height:600px}

  /* Left Editorial Column */
  .sti-l{padding:36px 32px 30px;display:flex;flex-direction:column;background:#fff;border-right:1px solid rgba(0,0,0,.06)}
  .sti-eyebrow{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6E6E73}
  .sti-eyebrow-dot{width:6px;height:6px;border-radius:50%;background:#1D1D1F}
  .sti-h{margin:14px 0 0;font-size:32px;line-height:1.08;font-weight:700;letter-spacing:-.035em;color:#1D1D1F}
  .sti-h span{display:block;color:#6E6E73;font-weight:600}
  .sti-p{margin:12px 0 0;font-size:13.5px;line-height:1.55;color:#6E6E73}

  .sti-tabs{margin:22px 0 0;display:flex;flex-direction:column;gap:4px}
  .sti-tab{position:relative;display:flex;gap:12px;align-items:flex-start;padding:11px 12px;border-radius:14px;cursor:pointer;transition:background .22s ease}
  .sti-tab:hover{background:#F5F5F7}
  .sti-tab.on{background:#F5F5F7}
  .sti-tab i{flex:none;width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-style:normal;background:#fff;color:#6E6E73;border:1px solid rgba(0,0,0,.08);transition:all .24s ease}
  .sti-tab.on i{background:#1D1D1F;color:#fff;border-color:#1D1D1F}
  .sti-tab b{display:block;font-size:13.5px;font-weight:650;letter-spacing:-.01em;margin-top:1px;color:#1D1D1F}
  .sti-tab span{display:block;font-size:12px;line-height:1.45;color:#6E6E73;max-height:0;overflow:hidden;opacity:0;transition:max-height .36s ease,opacity .28s ease,margin .28s}
  .sti-tab.on span{max-height:60px;opacity:1;margin-top:3px}
  .sti-tab .bar{position:absolute;left:56px;right:12px;bottom:4px;height:2px;border-radius:2px;background:rgba(0,0,0,.07);overflow:hidden;opacity:0;transition:opacity .25s}
  .sti-tab.on .bar{opacity:1}
  .sti-tab .bar u{display:block;height:100%;width:0;background:#1D1D1F}

  /* Mobile preview strip (only visible < 760px) */
  .sti-mstrip{display:none;gap:10px;overflow-x:auto;padding:4px 0 6px;margin-top:16px;-webkit-overflow-scrolling:touch}
  .sti-mstrip::-webkit-scrollbar{display:none}
  .sti-mcard{flex:none;width:96px;border-radius:12px;overflow:hidden;background:#F5F5F7;border:1px solid rgba(0,0,0,.07)}
  .sti-mcard img{width:96px;height:96px;object-fit:cover;display:block}
  .sti-mcard div{padding:6px 7px;font-size:10.5px;font-weight:600;color:#1D1D1F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

  .sti-cta{margin-top:auto;padding-top:20px;display:flex;gap:10px}
  .sti-btn{border:0;cursor:pointer;font:inherit;font-weight:600;font-size:13.5px;letter-spacing:-.01em;border-radius:999px;padding:13px 20px;transition:transform .16s ease,background .2s ease,opacity .2s}
  .sti-btn:active{transform:scale(.97)}
  .sti-go{flex:1;background:#1D1D1F;color:#fff;box-shadow:0 8px 20px -8px rgba(0,0,0,.45)}
  .sti-go:hover{background:#000}
  .sti-later{background:#F5F5F7;color:#1D1D1F}.sti-later:hover{background:#E8E8ED}

  .sti-x{position:absolute;right:16px;top:16px;z-index:8;width:32px;height:32px;border-radius:50%;border:0;background:rgba(0,0,0,.06);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#1D1D1F;transition:background .18s,transform .18s}
  .sti-x:hover{background:rgba(0,0,0,.12);transform:scale(1.04)}

  /* Right Stage Showcase */
  .sti-r{position:relative;background:#F5F5F7;padding:24px;display:flex;align-items:center;justify-content:center}
  .sti-win{position:relative;width:100%;height:552px;border-radius:20px;background:#fff;box-shadow:0 24px 60px -24px rgba(0,0,0,.16),0 0 0 1px rgba(0,0,0,.06);overflow:hidden;display:flex;flex-direction:column}
  .sti-chrome{height:40px;flex:none;display:flex;align-items:center;gap:7px;padding:0 16px;border-bottom:1px solid rgba(0,0,0,.06);background:rgba(250,250,252,.92)}
  .sti-chrome i{width:9px;height:9px;border-radius:50%;background:#E5E5EA}
  .sti-url{margin:0 auto;transform:translateX(-14px);font-size:11.5px;font-weight:600;color:#6E6E73;background:#F5F5F7;padding:4px 14px;border-radius:999px;letter-spacing:-.01em}
  .sti-stage{position:relative;flex:1;overflow:hidden}
  .sti-pane{position:absolute;inset:0;padding:20px 22px;opacity:0;transform:translateY(10px);transition:opacity .38s ease,transform .44s cubic-bezier(.2,1,.3,1);pointer-events:none;display:flex;flex-direction:column}
  .sti-pane.on{opacity:1;transform:none;pointer-events:auto}

  .sti-shdr{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:14px}
  .sti-shdr b{font-size:15px;font-weight:700;letter-spacing:-.02em;color:#1D1D1F}
  .sti-shdr span{font-size:11.5px;font-weight:600;color:#6E6E73}

  /* Pane 0: 6 Real CEnT-S Book Covers (3x2 grid) */
  .sti-cgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;flex:1;align-content:start}
  .sti-bitem{display:flex;flex-direction:column;cursor:pointer;opacity:0;transform:translateY(14px);transition:opacity .4s ease,transform .45s cubic-bezier(.2,1.15,.3,1)}
  .sti-bitem.on{opacity:1;transform:none}
  .sti-bthumb{position:relative;aspect-ratio:1/1;border-radius:12px;overflow:hidden;background:#F5F5F7;box-shadow:0 8px 20px -10px rgba(0,0,0,.22),0 0 0 1px rgba(0,0,0,.06);transition:transform .28s cubic-bezier(.2,1,.3,1),box-shadow .28s ease}
  .sti-bitem:hover .sti-bthumb{transform:translateY(-3px) scale(1.02);box-shadow:0 16px 30px -12px rgba(0,0,0,.28),0 0 0 1px rgba(0,0,0,.08)}
  .sti-bthumb img{width:100%;height:100%;object-fit:cover;display:block}
  .sti-bmeta{display:flex;justify-content:space-between;align-items:center;padding:7px 2px 0;gap:6px}
  .sti-bmeta strong{font-size:12px;font-weight:650;color:#1D1D1F;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sti-bmeta small{font-size:11px;font-weight:500;color:#6E6E73;flex:none}

  /* Pane 1: 5 Real IMAT Book Covers */
  .sti-igrid{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:6px;align-items:start}
  .sti-icard{display:flex;flex-direction:column;cursor:pointer;opacity:0;transform:translateY(18px);transition:opacity .42s ease,transform .48s cubic-bezier(.2,1.15,.3,1)}
  .sti-icard.on{opacity:1;transform:none}
  .sti-icover{aspect-ratio:2/3;border-radius:10px;overflow:hidden;background:#F5F5F7;box-shadow:0 12px 24px -10px rgba(0,0,0,.25),0 0 0 1px rgba(0,0,0,.08);transition:transform .28s ease,box-shadow .28s ease}
  .sti-icard:hover .sti-icover{transform:translateY(-5px);box-shadow:0 18px 34px -12px rgba(0,0,0,.32)}
  .sti-icover img{width:100%;height:100%;object-fit:cover;display:block}
  .sti-icard strong{font-size:11.5px;font-weight:650;color:#1D1D1F;margin-top:8px;line-height:1.25}
  .sti-icard small{font-size:10.5px;color:#6E6E73;margin-top:2px}
  .sti-inote{margin-top:auto;border-radius:14px;background:#F5F5F7;border:1px solid rgba(0,0,0,.06);padding:14px 16px;display:flex;justify-content:space-between;align-items:center;gap:14px}
  .sti-inote b{display:block;font-size:13px;font-weight:650;color:#1D1D1F}
  .sti-inote p{margin:2px 0 0;font-size:12px;color:#6E6E73}
  .sti-inote-pill{flex:none;font-size:11px;font-weight:650;color:#1D1D1F;background:#fff;border:1px solid rgba(0,0,0,.08);padding:6px 12px;border-radius:999px}

  /* Pane 2: 2 Real Mock Series Covers */
  .sti-mgrid{display:grid;grid-template-columns:1fr 1fr;gap:14px;flex:1;align-content:start}
  .sti-mockcard{display:flex;flex-direction:column;border-radius:16px;background:#F5F5F7;border:1px solid rgba(0,0,0,.07);overflow:hidden;cursor:pointer;opacity:0;transform:translateY(14px);transition:all .45s cubic-bezier(.2,1.1,.3,1)}
  .sti-mockcard.on{opacity:1;transform:none}
  .sti-mockcard:hover{transform:translateY(-3px);box-shadow:0 16px 32px -14px rgba(0,0,0,.18)}
  .sti-mockimg{aspect-ratio:1/1;background:#fff;overflow:hidden}
  .sti-mockimg img{width:100%;height:100%;object-fit:cover;display:block}
  .sti-mockbody{padding:12px 14px}
  .sti-mockbody strong{display:block;font-size:13px;font-weight:700;color:#1D1D1F}
  .sti-mockbody span{display:block;font-size:11.5px;color:#6E6E73;margin-top:2px}
  .sti-statbar{margin-top:auto;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;padding-top:12px}
  .sti-statbar div{background:#F5F5F7;border:1px solid rgba(0,0,0,.06);border-radius:12px;padding:10px 12px;text-align:center}
  .sti-statbar b{display:block;font-size:15px;font-weight:700;color:#1D1D1F}
  .sti-statbar span{font-size:11px;color:#6E6E73}

  /* Pane 3: Bundles + Global Plus + LAUNCH20 */
  .sti-bundle{border-radius:18px;background:#1D1D1F;color:#fff;padding:20px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;opacity:0;transform:scale(.98);transition:all .42s ease}
  .sti-bundle.on{opacity:1;transform:none}
  .sti-bcopy small{display:inline-block;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#F5D061}
  .sti-bcopy h3{margin:6px 0 4px;font-size:19px;font-weight:700;letter-spacing:-.02em;color:#fff}
  .sti-bcopy p{margin:0;font-size:12.5px;line-height:1.45;color:#A1A1AA}
  .sti-bfan{display:flex;align-items:center;flex:none}
  .sti-bfan img{width:64px;height:64px;object-fit:cover;border-radius:10px;border:2px solid #1D1D1F;box-shadow:0 10px 22px rgba(0,0,0,.45)}
  .sti-bfan img+img{margin-left:-18px}
  .sti-coupon{margin-top:14px;padding:16px 18px;border-radius:16px;background:#F5F5F7;border:1px solid rgba(0,0,0,.07);display:flex;align-items:center;justify-content:space-between;gap:12px;opacity:0;transform:translateY(10px);transition:all .42s ease}
  .sti-coupon.on{opacity:1;transform:none}
  .sti-tcode{font-size:18px;font-weight:800;letter-spacing:.12em;color:#1D1D1F;margin-top:2px;font-variant-numeric:tabular-nums}
  .sti-tbtn{border:0;cursor:pointer;padding:9px 16px;border-radius:999px;background:#1D1D1F;color:#fff;font:600 12px -apple-system,BlinkMacSystemFont,sans-serif;transition:background .18s}
  .sti-tbtn:hover{background:#000}
  .sti-tbtn.copied{background:#047857}
  .sti-perks{margin-top:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  .sti-perk{padding:12px;border-radius:14px;border:1px solid rgba(0,0,0,.07);background:#fff}
  .sti-perk b{display:block;font-size:12.5px;font-weight:650;color:#1D1D1F}
  .sti-perk span{display:block;font-size:11px;color:#6E6E73;margin-top:2px;line-height:1.35}

  /* Flight orb + landing effects */
  .sti-zip{position:fixed;z-index:10000;pointer-events:none;overflow:visible}
  .sti-orb{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;will-change:transform}
  .sti-orb img{width:62%;opacity:0}
  .sti-spark{position:fixed;z-index:10000;pointer-events:none;border-radius:50%;background:radial-gradient(circle,#fff 0%,#CBD5E1 45%,rgba(148,163,184,0) 75%)}
  .sti-landed{animation:stiLand .85s cubic-bezier(.2,1.35,.3,1);position:relative;overflow:hidden}
  .sti-landed:after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:50%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.8),transparent);animation:stiShine .85s ease .1s forwards}
  @keyframes stiShine{to{left:120%}}
  @keyframes stiLand{0%{transform:scale(1)}22%{transform:scale(1.14)}50%{transform:scale(.96)}75%{transform:scale(1.03)}100%{transform:scale(1)}}
  .sti-ring{position:fixed;z-index:10000;pointer-events:none;border-radius:999px;border:2px solid #1D1D1F;animation:stiRing 1s cubic-bezier(.2,.8,.3,1) forwards}
  @keyframes stiRing{from{opacity:.75;transform:scale(1)}to{opacity:0;transform:scale(1.7)}}
  .sti-tip{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;gap:10px;padding:10px 14px 10px 10px;border-radius:14px;background:#1D1D1F;color:#fff;font:600 13px -apple-system,BlinkMacSystemFont,sans-serif;white-space:nowrap;opacity:0;transform:translateY(-8px) scale(.96);transition:all .4s cubic-bezier(.2,1.25,.3,1);box-shadow:0 18px 40px -14px rgba(0,0,0,.45)}
  .sti-tip img{width:22px;height:22px;border-radius:6px}
  .sti-tip.on{opacity:1;transform:none}

  @media (max-width:960px){
    .sti-grid{grid-template-columns:1fr;min-height:auto}
    .sti-l{padding:24px 22px 20px;border-right:0}
    .sti-h{font-size:26px}
    .sti-tab span{display:none}
    .sti-r{display:none}
    .sti-mstrip{display:flex}
  }
  `;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  function injectCss() {
    if (!document.getElementById('sti-css')) {
      const s = document.createElement('style');
      s.id = 'sti-css';
      s.textContent = CSS;
      document.head.appendChild(s);
    }
  }

  function open(opts = {}) {
    const o = Object.assign(
      { target: '#store-sidebar-btn', storeUrl: 'https://store.italostudy.com', onceKey: null, storage: 'local', auto: false },
      opts
    );
    const getStore = () => {
      try {
        return o.storage === 'session' ? window.sessionStorage : window.localStorage;
      } catch {
        return null;
      }
    };
    if (document.querySelector('.sti-wrap')) return;
    if (o.auto && (document.querySelector('.dsi-wrap') || document.querySelector('[role="dialog"]'))) return;
    if (o.onceKey) {
      try {
        const store = getStore();
        if (store && store.getItem(o.onceKey)) return;
      } catch {}
    }
    injectCss();

    const bd = document.createElement('div');
    bd.className = 'sti-bd';
    const wrap = document.createElement('div');
    wrap.className = 'sti-wrap';

    const TABS = [
      [ICON_BOOK, 'CEnT-S 2027 Theory Books', 'All 6 CISIA syllabus textbooks — 707 pages & 465+ solved questions.', 6500],
      [ICON_LAYERS, 'IMAT 2027 Theory Library', '5 subject books covering Biology, Chemistry, Math, Physics & GK.', 6500],
      [ICON_TARGET, '20-Mock Test Series', 'Pulse + International mocks and the progressive Mock Ladder.', 6500],
      [ICON_TAG, 'Bundles & LAUNCH20', 'Save up to 68% with bundles, or unlock all books via Global Plus.', 7000],
    ];

    const mobileThumbs = [
      { title: 'CEnT-S Biology', img: '/images/store-books/cents-biology.webp' },
      { title: 'CEnT-S Physics', img: '/images/store-books/cents-physics.webp' },
      { title: 'CEnT-S Chemistry', img: '/images/store-books/cents-chemistry.webp' },
      { title: '20-Mock Bundle', img: '/images/store-books/cents-mega-mock-20.webp' },
      { title: 'Mock Ladder', img: '/images/store-books/cents-mock-ladder.webp' },
      { title: 'IMAT Biology', img: '/images/store-books/imat-biology.webp' },
    ];

    wrap.innerHTML = `
    <div class="sti" role="dialog" aria-modal="true" aria-labelledby="sti-title">
      <button class="sti-x" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="sti-in"><div class="sti-grid">
        <div class="sti-l">
          <div class="sti-eyebrow"><span class="sti-eyebrow-dot"></span>ItaloStudy Book Store</div>
          <h2 class="sti-h" id="sti-title">Built for the exam.<span>Read on any device.</span></h2>
          <p class="sti-p">Official 2027 CEnT-S & IMAT theory books and mock bundles — delivered instantly to your library.</p>
          <div class="sti-mstrip">
            ${mobileThumbs.map((m) => `<div class="sti-mcard"><img src="${m.img}" alt="${m.title}" loading="lazy"><div>${m.title}</div></div>`).join('')}
          </div>
          <div class="sti-tabs">${TABS.map((t, i) => `<div class="sti-tab" data-i="${i}"><i>${t[0]}</i><div><b>${t[1]}</b><span>${t[2]}</span></div><div class="bar"><u></u></div></div>`).join('')}</div>
          <div class="sti-cta">
            <button class="sti-btn sti-go">Explore Store →</button>
            <button class="sti-btn sti-later">Later</button>
          </div>
        </div>
        <div class="sti-r"><div class="sti-win">
          <div class="sti-chrome"><i></i><i></i><i></i><span class="sti-url">store.italostudy.com</span></div>
          <div class="sti-stage">
            <div class="sti-pane" data-p="0">
              <div class="sti-shdr"><b>CEnT-S 2027 · 6 Theory Books</b><span>707 Pages · 465+ Questions</span></div>
              <div class="sti-cgrid">
                ${CENTS_BOOKS.map((b) => `
                  <div class="sti-bitem">
                    <div class="sti-bthumb"><img src="${b.img}" alt="ItaloStudy CEnT-S 2027 ${b.title}" loading="eager"></div>
                    <div class="sti-bmeta"><strong>${b.title}</strong><small>${b.pages}</small></div>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="sti-pane" data-p="1">
              <div class="sti-shdr"><b>IMAT 2027 · 5-Book Library</b><span>543 Pages · Worked Sets</span></div>
              <div class="sti-igrid">
                ${IMAT_BOOKS.map((b) => `
                  <div class="sti-icard">
                    <div class="sti-icover"><img src="${b.img}" alt="ItaloStudy IMAT 2027 ${b.title}" loading="lazy"></div>
                    <strong>${b.title}</strong>
                    <small>${b.meta}</small>
                  </div>
                `).join('')}
              </div>
              <div class="sti-inote">
                <div>
                  <b>Written in English for the 2027 IMAT</b>
                  <p>13 structured chapters per volume with worked examples, unit tests, and non-calculator methods.</p>
                </div>
                <span class="sti-inote-pill">Complete 5-Book Set</span>
              </div>
            </div>

            <div class="sti-pane" data-p="2">
              <div class="sti-shdr"><b>CEnT-S Mock Test Editions</b><span>QR Step-by-Step Solutions</span></div>
              <div class="sti-mgrid">
                <div class="sti-mockcard">
                  <div class="sti-mockimg"><img src="/images/store-books/cents-mega-mock-20.webp" alt="Pulse and International Mega Mock Bundle" loading="lazy"></div>
                  <div class="sti-mockbody"><strong>Pulse + International Bundle</strong><span>20 full-length mocks · 1,000+ questions</span></div>
                </div>
                <div class="sti-mockcard">
                  <div class="sti-mockimg"><img src="/images/store-books/cents-mock-ladder.webp" alt="The CEnT-S Mock Ladder" loading="lazy"></div>
                  <div class="sti-mockbody"><strong>The CEnT-S Mock Ladder</strong><span>5 progressive full mocks · Foundation to Peak</span></div>
                </div>
              </div>
              <div class="sti-statbar">
                <div><b>20 Mocks</b><span>Full-length exams</span></div>
                <div><b>QR Keys</b><span>Every step explained</span></div>
                <div><b>Instant PDF</b><span>Read in My Orders</span></div>
              </div>
            </div>

            <div class="sti-pane" data-p="3">
              <div class="sti-shdr"><b>All-Access & Launch Offer</b><span>Save on Bundles</span></div>
              <div class="sti-bundle">
                <div class="sti-bcopy">
                  <small>Global Plus or Store Bundle</small>
                  <h3>Unlock Every CEnT-S & IMAT Edition</h3>
                  <p>Get all 6 CEnT-S theory books, 20-Mock Series, and IMAT editions with instant My Orders PDF access.</p>
                </div>
                <div class="sti-bfan">
                  <img src="/images/store-books/cents-biology.webp" alt="Biology Book" loading="lazy">
                  <img src="/images/store-books/cents-mathematics.webp" alt="Mathematics Book" loading="lazy">
                  <img src="/images/store-books/cents-mega-mock-20.webp" alt="20 Mock Bundle" loading="lazy">
                </div>
              </div>
              <div class="sti-coupon">
                <div>
                  <div style="font-size:11px;font-weight:700;color:#6E6E73;text-transform:uppercase;letter-spacing:.06em">20% Off Storewide · Launch Code</div>
                  <div class="sti-tcode">LAUNCH20</div>
                </div>
                <button type="button" class="sti-tbtn" id="sti-copy-code">Copy Code</button>
              </div>
              <div class="sti-perks">
                <div class="sti-perk"><b>Regional Pricing</b><span>INR (Razorpay) & EUR/Global (Dodo).</span></div>
                <div class="sti-perk"><b>Instant Library</b><span>Licensed PDFs appear in My Orders.</span></div>
                <div class="sti-perk"><b>Global Plus Sync</b><span>All store books unlocked automatically.</span></div>
              </div>
            </div>
          </div>
        </div></div>
      </div></div>
    </div>`;

    document.body.appendChild(bd);
    document.body.appendChild(wrap);
    if (o.onceKey) {
      try {
        const store = getStore();
        if (store) store.setItem(o.onceKey, '1');
      } catch {}
    }
    const card = wrap.querySelector('.sti');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bd.classList.add('on');
      card.classList.add('on');
    }));

    let closed = false, run = 0, paused = false, timer = null;
    const tabs = [...wrap.querySelectorAll('.sti-tab')];
    const panes = [...wrap.querySelectorAll('.sti-pane')];

    const visitStore = () => {
      remember();
      if (o.onVisit) o.onVisit();
      else window.open(o.storeUrl, '_blank', 'noopener,noreferrer');
      zipClose(true);
    };

    wrap.querySelectorAll('.sti-bitem, .sti-icard, .sti-mockcard, .sti-bundle').forEach((el) => {
      el.addEventListener('click', visitStore);
    });

    const copyBtn = wrap.querySelector('#sti-copy-code');
    if (copyBtn) {
      copyBtn.onclick = () => {
        try { navigator.clipboard.writeText('LAUNCH20'); } catch {}
        copyBtn.textContent = 'Copied ✓';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = 'Copy Code';
          copyBtn.classList.remove('copied');
        }, 2000);
      };
    }

    async function playCents(id) {
      const items = wrap.querySelectorAll('.sti-bitem');
      items.forEach((b) => b.classList.remove('on'));
      for (const b of items) {
        await sleep(75);
        if (id !== run) return;
        b.classList.add('on');
      }
    }

    async function playImat(id) {
      const cards = wrap.querySelectorAll('.sti-icard');
      cards.forEach((c) => c.classList.remove('on'));
      for (const c of cards) {
        await sleep(85);
        if (id !== run) return;
        c.classList.add('on');
      }
    }

    async function playMocks(id) {
      const mcards = wrap.querySelectorAll('.sti-mockcard');
      mcards.forEach((m) => m.classList.remove('on'));
      for (const m of mcards) {
        await sleep(140);
        if (id !== run) return;
        m.classList.add('on');
      }
    }

    async function playBundle(id) {
      const b = wrap.querySelector('.sti-bundle');
      const t = wrap.querySelector('.sti-coupon');
      if (b) b.classList.remove('on');
      if (t) t.classList.remove('on');
      await sleep(120);
      if (id !== run) return;
      if (b) b.classList.add('on');
      await sleep(220);
      if (id !== run) return;
      if (t) t.classList.add('on');
    }

    function show(i) {
      if (closed) return;
      run++;
      const id = run;
      clearTimeout(timer);
      tabs.forEach((t, j) => {
        t.classList.toggle('on', j === i);
        const u = t.querySelector('u');
        u.style.transition = 'none';
        u.style.width = '0';
      });
      panes.forEach((p, j) => p.classList.toggle('on', j === i));
      const u = tabs[i].querySelector('u');
      void u.offsetWidth;
      u.style.transition = `width ${TABS[i][3]}ms linear`;
      u.style.width = '100%';
      [playCents, playImat, playMocks, playBundle][i](id);
      const adv = () => {
        if (closed || id !== run) return;
        if (paused) {
          timer = setTimeout(adv, 450);
          return;
        }
        show((i + 1) % 4);
      };
      timer = setTimeout(adv, TABS[i][3]);
    }

    tabs.forEach((t, i) => (t.onclick = () => show(i)));
    setTimeout(() => show(0), 260);

    function remember() {
      if (o.onceKey) {
        try {
          const store = getStore();
          if (store) store.setItem(o.onceKey, '1');
        } catch {}
      }
    }

    async function zipClose(skipFlight) {
      if (closed) return;
      closed = true;
      run++;
      clearTimeout(timer);
      remember();
      const r = card.getBoundingClientRect();
      const W = r.width, H = r.height;
      const inner = card.querySelector('.sti-in');
      const xb = card.querySelector('.sti-x');
      xb.style.opacity = '0';
      card.style.transition = 'none';
      inner.style.transform = 'scale(.985)';
      await sleep(80);

      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'sti-zip');
      Object.assign(svg.style, { left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs>
        <linearGradient id="stiMetal" x1="0" x2="1"><stop offset="0" stop-color="#94A3B8"/><stop offset=".5" stop-color="#F8FAFC"/><stop offset="1" stop-color="#475569"/></linearGradient>
        <linearGradient id="stiPull" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#1D1D1F"/><stop offset="1" stop-color="#3F3F46"/></linearGradient>
      </defs>
        <path id="szTapeL" fill="none" stroke="#1D1D1F" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="szTapeR" fill="none" stroke="#1D1D1F" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="szTeethL" fill="none" stroke="url(#stiMetal)" stroke-width="8" stroke-dasharray="5 5"/>
        <path id="szTeethR" fill="none" stroke="url(#stiMetal)" stroke-width="8" stroke-dasharray="5 5" stroke-dashoffset="5"/>
        <g id="szSlider">
          <rect x="-8" y="8" width="16" height="36" rx="8" fill="url(#stiPull)" stroke="#0F172A" stroke-width="2"/>
          <path d="M -16 -16 Q -16 -21 -11 -21 L 11 -21 Q 16 -21 16 -16 L 12 12 Q 11 16 8 16 L -8 16 Q -11 16 -12 12 Z" fill="url(#stiMetal)" stroke="#1D1D1F" stroke-width="2"/>
        </g>`;
      document.body.appendChild(svg);

      const tL = svg.querySelector('#szTapeL'), tR = svg.querySelector('#szTapeR');
      const eL = svg.querySelector('#szTeethL'), eR = svg.querySelector('#szTeethR');
      const slider = svg.querySelector('#szSlider');
      bd.style.transition = 'opacity .75s ease';
      bd.classList.remove('on');

      const S = 14, cx = W / 2, V = Math.min(220, H * 0.4), T = 760, t0 = performance.now();
      await new Promise((res) => {
        (function step(now) {
          const raw = Math.min(1, (now - t0) / T);
          const e = raw < 1 ? ease(raw) : 1;
          const zy = e * H;
          const vy = Math.min(H, zy + V * (0.35 + 0.65 * (1 - e)));
          const L = cx - S / 2, R = cx + S / 2;
          card.style.clipPath = `polygon(${L}px 0, ${R}px 0, ${R}px ${zy}px, ${W}px ${vy}px, ${W}px ${H + 2}px, 0 ${H + 2}px, 0 ${vy}px, ${L}px ${zy}px)`;
          tL.setAttribute('d', `M ${L} -4 L ${L} ${zy} L -2 ${vy}`);
          tR.setAttribute('d', `M ${R} -4 L ${R} ${zy} L ${W + 2} ${vy}`);
          eL.setAttribute('d', `M ${cx - 3} -4 L ${cx - 3} ${zy} L 0 ${vy}`);
          eR.setAttribute('d', `M ${cx + 3} -4 L ${cx + 3} ${zy} L ${W} ${vy}`);
          slider.setAttribute('transform', `translate(${cx} ${zy})`);
          if (raw < 1) requestAnimationFrame(step);
          else res();
        })(t0);
      });

      const sx = r.left + cx, sy = r.top + H / 2;
      svg.remove();
      wrap.remove();

      if (skipFlight) {
        bd.remove();
        return;
      }

      const orb = document.createElement('div');
      orb.className = 'sti-orb';
      orb.innerHTML = `<img src="${STORE_ICON}" alt="">`;
      Object.assign(orb.style, { left: sx - 12 + 'px', top: r.top + 'px', width: '24px', height: H + 'px', borderRadius: '10px', background: '#1D1D1F' });
      document.body.appendChild(orb);
      const img = orb.querySelector('img');
      await orb.animate(
        [
          { left: sx - 12 + 'px', top: r.top + 'px', width: '24px', height: H + 'px', borderRadius: '10px', background: '#1D1D1F' },
          { left: sx - 32 + 'px', top: sy - 32 + 'px', width: '64px', height: '64px', borderRadius: '20px', background: '#1D1D1F', boxShadow: '0 0 44px 8px rgba(0,0,0,.35)' },
        ],
        { duration: 380, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }
      ).finished;
      img.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 200, fill: 'forwards' });
      await sleep(160);

      const tgt = o.target ? (typeof o.target === 'string' ? document.querySelector(o.target) : o.target) : null;
      const tr = tgt && tgt.getBoundingClientRect().width > 0 ? tgt.getBoundingClientRect() : { left: 28, top: 220, width: 44, height: 44 };
      const ex = tr.left + tr.width / 2, ey = tr.top + tr.height / 2, D = Math.max(30, Math.min(44, tr.height));
      const mx = sx + (ex - sx) * 0.35, my = Math.min(sy, ey) - 140;
      const frames = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36, u = 1 - t;
        const x = u * u * sx + 2 * u * t * mx + t * t * ex;
        const y = u * u * sy + 2 * u * t * my + t * t * ey;
        const sz = 64 + (D - 64) * Math.pow(t, 1.3);
        frames.push({ left: x - sz / 2 + 'px', top: y - sz / 2 + 'px', width: sz + 'px', height: sz + 'px', borderRadius: 20 * (sz / 64) + 'px', transform: `rotate(${t * 360}deg)` });
      }
      const FT = 680;
      const fl = orb.animate(frames, { duration: FT, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
      const st = performance.now();
      const trail = setInterval(() => {
        const b = orb.getBoundingClientRect();
        const s = document.createElement('div');
        s.className = 'sti-spark';
        const z = 8 + Math.random() * 12;
        Object.assign(s.style, { left: b.left + b.width / 2 - z / 2 + 'px', top: b.top + b.height / 2 - z / 2 + 'px', width: z + 'px', height: z + 'px' });
        document.body.appendChild(s);
        s.animate([{ opacity: 0.85, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.2) translateY(8px)' }], { duration: 500, fill: 'forwards' }).finished.then(() => s.remove());
        if (performance.now() - st > FT - 50) clearInterval(trail);
      }, 28);

      bd.remove();
      await fl.finished;
      orb.remove();

      if (tgt && tgt.getBoundingClientRect().width > 0) {
        tgt.classList.remove('sti-landed');
        void tgt.offsetWidth;
        tgt.classList.add('sti-landed');
        setTimeout(() => tgt.classList.remove('sti-landed'), 950);
        for (let k = 0; k < 2; k++) {
          setTimeout(() => {
            const ring = document.createElement('div');
            ring.className = 'sti-ring';
            Object.assign(ring.style, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px', borderRadius: getComputedStyle(tgt).borderRadius || '12px' });
            document.body.appendChild(ring);
            setTimeout(() => ring.remove(), 1050);
          }, k * 180);
        }
        const tip = document.createElement('div');
        tip.className = 'sti-tip';
        tip.innerHTML = `<img src="${STORE_ICON}" alt="">ItaloStudy Book Store lives here — tap anytime!`;
        document.body.appendChild(tip);
        const preferredLeft = tr.top > innerHeight - 120 ? ex - tip.offsetWidth / 2 : (tr.right ? tr.right + 12 : ex + 20);
        const lft = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, preferredLeft));
        const preferredTop = tr.top > innerHeight - 120 ? tr.top - tip.offsetHeight - 12 : ey - tip.offsetHeight / 2;
        const tp = Math.max(10, Math.min(innerHeight - tip.offsetHeight - 10, preferredTop));
        Object.assign(tip.style, { left: lft + 'px', top: tp + 'px' });
        setTimeout(() => tip.classList.add('on'), 160);
        setTimeout(() => {
          tip.classList.remove('on');
          setTimeout(() => tip.remove(), 400);
        }, 3000);
      }
    }

    card.addEventListener('mouseenter', () => (paused = true));
    card.addEventListener('mouseleave', () => (paused = false));
    wrap.querySelector('.sti-x').onclick = () => zipClose(false);
    wrap.querySelector('.sti-later').onclick = () => zipClose(false);
    bd.onclick = () => zipClose(false);
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') {
        document.removeEventListener('keydown', esc);
        zipClose(false);
      }
    });
    wrap.querySelector('.sti-go').onclick = visitStore;
  }

  window.StoreIntro = { open };
})();
