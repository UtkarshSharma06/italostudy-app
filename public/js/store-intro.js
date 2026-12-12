(function () {
  const STORE_ICON =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="sg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8B5CF6"/><stop offset="1" stop-color="#4C1D95"/></linearGradient></defs><rect width="512" height="512" rx="124" fill="url(#sg)"/><ellipse cx="256" cy="-30" rx="340" ry="170" fill="#fff" opacity=".16"/><path d="M126 172c0-20 14-34 34-34 40 0 74 16 96 42 22-26 56-42 96-42 20 0 34 14 34 34v186c0 16-14 28-30 26-34-4-68 10-100 34-32-24-66-38-100-34-16 2-30-10-30-26V172z" fill="none" stroke="#fff" stroke-width="34" stroke-linejoin="round"/><path d="M256 180v202" stroke="#FFD24D" stroke-width="26" stroke-linecap="round"/><circle cx="364" cy="148" r="34" fill="#FFD24D"/></svg>'
    );

  const CSS = `
  .sti-bd{position:fixed;inset:0;z-index:9998;background:radial-gradient(1100px 760px at 50% 42%,rgba(42,20,88,.44),rgba(11,8,26,.68));backdrop-filter:blur(10px) saturate(1.15);-webkit-backdrop-filter:blur(10px) saturate(1.15);opacity:0;transition:opacity .42s ease}
  .sti-bd.on{opacity:1}
  .sti-wrap{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
  .sti{position:relative;width:min(1080px,100%);border-radius:30px;background:#fff;color:#0F172A;pointer-events:auto;overflow:hidden;
    box-shadow:0 60px 140px -40px rgba(38,16,96,.62),0 0 0 1px rgba(109,40,217,.1);transform:translateY(28px) scale(.95);opacity:0;
    transition:transform .68s cubic-bezier(.16,1.25,.3,1),opacity .35s ease;will-change:transform,clip-path}
  .sti.on{transform:none;opacity:1}
  .sti-in{transition:transform .25s ease,filter .25s ease,opacity .25s}
  .sti-grid{display:grid;grid-template-columns:420px 1fr;min-height:610px}
  .sti-l{padding:34px 32px 30px;display:flex;flex-direction:column;background:#fff}
  .sti-badge{align-self:flex-start;display:inline-flex;align-items:center;gap:9px;padding:5px 14px 5px 5px;border-radius:999px;background:linear-gradient(90deg,#F5F3FF,#FFFBEB);border:1px solid #DDD6FE;font-size:11px;font-weight:800;letter-spacing:.08em;color:#5B21B6}
  .sti-badge img{width:24px;height:24px;border-radius:7px}
  .sti-badge b{background:linear-gradient(90deg,#6D28D9,#DB2777);-webkit-background-clip:text;background-clip:text;color:transparent}
  .sti-h{margin:16px 0 0;font-size:35px;line-height:1.05;font-weight:800;letter-spacing:-.04em;color:#0F172A}
  .sti-h em{font-style:normal;background:linear-gradient(92deg,#6D28D9 10%,#9333EA 90%);-webkit-background-clip:text;background-clip:text;color:transparent}
  .sti-p{margin:12px 0 0;font-size:14.2px;line-height:1.55;color:#475569}
  .sti-tabs{margin:20px 0 0;display:flex;flex-direction:column;gap:6px}
  .sti-tab{position:relative;display:flex;gap:12px;align-items:flex-start;padding:11px 12px;border-radius:16px;cursor:pointer;transition:background .28s}
  .sti-tab:hover{background:#FAF8FF}
  .sti-tab.on{background:#F4F0FF}
  .sti-tab i{flex:none;width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:16px;background:#F1F5F9;transition:all .3s}
  .sti-tab.on i{background:linear-gradient(160deg,#8B5CF6,#6D28D9);box-shadow:0 8px 18px -8px rgba(109,40,217,.85)}
  .sti-tab b{display:block;font-size:14px;font-weight:750;letter-spacing:-.01em;margin-top:1px;color:#0F172A}
  .sti-tab span{display:block;font-size:12.6px;line-height:1.42;color:#64748B;max-height:0;overflow:hidden;opacity:0;transition:max-height .45s ease,opacity .35s ease,margin .35s}
  .sti-tab.on span{max-height:64px;opacity:1;margin-top:3px}
  .sti-tab .bar{position:absolute;left:60px;right:14px;bottom:5px;height:3px;border-radius:2px;background:#E9E2FE;overflow:hidden;opacity:0;transition:opacity .3s}
  .sti-tab.on .bar{opacity:1}
  .sti-tab .bar u{display:block;height:100%;width:0;background:linear-gradient(90deg,#7C3AED,#EC4899)}
  .sti-cta{margin-top:auto;padding-top:20px;display:flex;gap:10px}
  .sti-btn{border:0;cursor:pointer;font:inherit;font-weight:800;font-size:14px;border-radius:14px;padding:14px 18px;transition:transform .15s ease,box-shadow .25s ease,background .2s}
  .sti-btn:active{transform:scale(.97)}
  .sti-go{flex:1;background:linear-gradient(135deg,#8B5CF6,#6D28D9);color:#fff;box-shadow:0 14px 28px -12px rgba(109,40,217,.85),inset 0 1px 0 rgba(255,255,255,.28)}
  .sti-go:hover{box-shadow:0 18px 36px -12px rgba(109,40,217,.95),inset 0 1px 0 rgba(255,255,255,.32);transform:translateY(-1px)}
  .sti-later{background:#F3F4F6;color:#334155}.sti-later:hover{background:#E5E7EB}
  .sti-x{position:absolute;right:16px;top:16px;z-index:8;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.9);backdrop-filter:blur(8px);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#475569;box-shadow:0 4px 14px -6px rgba(0,0,0,.22),0 0 0 1px rgba(15,23,42,.08);transition:transform .2s,background .2s}
  .sti-x:hover{transform:rotate(90deg);background:#fff}

  .sti-r{position:relative;background:radial-gradient(680px 480px at 88% 0%,#EDE9FE 0%,transparent 62%),radial-gradient(560px 460px at 0% 100%,#FEF3C7 0%,transparent 58%),#F8F7FC;padding:28px;display:flex;align-items:center;justify-content:center}
  .sti-win{position:relative;width:100%;height:536px;border-radius:22px;background:#fff;box-shadow:0 36px 80px -38px rgba(46,16,101,.42),0 0 0 1px rgba(109,40,217,.1);overflow:hidden}
  .sti-chrome{height:44px;display:flex;align-items:center;gap:8px;padding:0 16px;border-bottom:1px solid #F1EEF9;background:#FDFCFF}
  .sti-chrome i{width:10.5px;height:10.5px;border-radius:50%}
  .sti-url{margin:0 auto;transform:translateX(-18px);display:flex;align-items:center;gap:7px;font-size:12px;font-weight:700;color:#4C1D95;background:#F5F3FF;border:1px solid #EDE9FE;padding:5px 14px;border-radius:999px}
  .sti-url img{width:16px;height:16px;border-radius:4px}
  .sti-stage{position:absolute;left:0;right:0;top:44px;bottom:0}
  .sti-pane{position:absolute;inset:0;padding:22px;opacity:0;transform:translateY(14px) scale(.985);transition:opacity .48s ease,transform .58s cubic-bezier(.2,1,.3,1);pointer-events:none;display:flex;flex-direction:column}
  .sti-pane.on{opacity:1;transform:none;pointer-events:auto}

  /* Pane 1: European Bookshelf + Page Flip */
  .sti-shelf-hdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
  .sti-shelf-hdr b{font-size:13.5px;font-weight:800;color:#0F172A}
  .sti-pill-g{font-size:11px;font-weight:800;padding:4px 10px;border-radius:999px;background:#ECFDF5;color:#047857;border:1px solid #A7F3D0}
  .sti-books{display:grid;grid-template-columns:repeat(4,1fr);gap:11px;margin-top:4px}
  .sti-bk{position:relative;border-radius:12px 14px 14px 12px;padding:12px 10px;color:#fff;min-height:164px;display:flex;flex-direction:column;justify-content:space-between;
    box-shadow:-4px 0 0 rgba(0,0,0,.18) inset,0 16px 26px -14px rgba(15,23,42,.45);transform:translateY(26px) rotate(-2deg);opacity:0;transition:all .55s cubic-bezier(.2,1.25,.3,1)}
  .sti-bk.on{transform:translateY(0) rotate(0);opacity:1}
  .sti-bk:hover{transform:translateY(-6px) rotate(-1deg)!important}
  .sti-bk small{font-size:9px;font-weight:800;letter-spacing:.1em;opacity:.85;text-transform:uppercase}
  .sti-bk strong{font-size:13.5px;line-height:1.18;font-weight:900;display:block;margin-top:4px}
  .sti-bk span{font-size:10px;font-weight:700;padding:3px 7px;border-radius:6px;background:rgba(255,255,255,.22);align-self:flex-start}
  .sti-peek{margin-top:16px;flex:1;border-radius:16px;background:linear-gradient(135deg,#FAF8FF,#FFFFFF);border:1px solid #E9E2FE;padding:16px;display:flex;gap:14px;align-items:center;
    opacity:0;transform:translateY(12px);transition:all .5s ease}
  .sti-peek.on{opacity:1;transform:none}
  .sti-page{width:84px;height:108px;flex:none;border-radius:8px;background:#FFFDF7;border:1px solid #E2E8F0;box-shadow:0 10px 22px -12px rgba(15,23,42,.3);padding:9px;display:flex;flex-direction:column;gap:6px}
  .sti-page i{display:block;height:5px;border-radius:3px;background:#DDD6FE}
  .sti-page i.w{background:#E2E8F0}
  .sti-peek-copy b{display:block;font-size:13.5px;font-weight:800;color:#0F172A;margin-bottom:4px}
  .sti-peek-copy p{margin:0;font-size:12px;line-height:1.45;color:#475569}
  .sti-peek-tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
  .sti-peek-tags span{font-size:10.5px;font-weight:700;padding:4px 9px;border-radius:999px;background:#F3EEFF;color:#5B21B6}

  /* Pane 2: Mock Simulator */
  .sti-qcard{background:#FAF8FF;border:1px solid #E9E2FE;border-radius:16px;padding:16px}
  .sti-qmeta{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:800;color:#6D28D9;margin-bottom:8px}
  .sti-qt{font-size:13.5px;font-weight:700;color:#0F172A;line-height:1.45}
  .sti-opts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
  .sti-opt{padding:10px 12px;border-radius:11px;background:#fff;border:1.5px solid #E2E8F0;font-size:12.5px;font-weight:700;color:#334155;transition:all .35s}
  .sti-opt.hit{border-color:#18B26B;background:#ECFDF5;color:#065F46;transform:scale(1.02);box-shadow:0 8px 18px -10px rgba(24,178,107,.55)}
  .sti-sol{margin-top:12px;border-radius:14px;background:#0F172A;color:#fff;padding:14px 16px;opacity:0;transform:translateY(10px);transition:all .45s ease}
  .sti-sol.on{opacity:1;transform:none}
  .sti-sol small{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;color:#FFD24D;margin-bottom:4px}
  .sti-sol p{margin:0;font-size:12.5px;line-height:1.5;color:#E2E8F0}
  .sti-statbar{margin-top:auto;display:flex;gap:8px}
  .sti-statbar div{flex:1;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:10px;text-align:center}
  .sti-statbar b{display:block;font-size:16px;font-weight:900;color:#6D28D9}
  .sti-statbar span{font-size:10.5px;font-weight:700;color:#64748B}

  /* Pane 3: Instant Digital Unlock */
  .sti-flow{display:flex;flex-direction:column;gap:14px;height:100%;justify-content:center}
  .sti-stepcard{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:16px;background:#fff;border:1.5px solid #E2E8F0;
    box-shadow:0 14px 30px -22px rgba(15,23,42,.35);opacity:0;transform:translateX(-14px);transition:all .48s cubic-bezier(.2,1.2,.3,1)}
  .sti-stepcard.on{opacity:1;transform:none;border-color:#DDD6FE}
  .sti-stepico{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:20px;flex:none;background:#F5F3FF}
  .sti-stepcard b{display:block;font-size:13.5px;font-weight:800;color:#0F172A}
  .sti-stepcard span{display:block;font-size:12px;color:#64748B;margin-top:2px}
  .sti-stepcard em{margin-left:auto;font-style:normal;font-size:10.5px;font-weight:800;padding:4px 9px;border-radius:999px;background:#ECFDF5;color:#047857;flex:none}

  /* Pane 4: Bundle + LAUNCH20 Golden Ticket */
  .sti-bcard{border-radius:18px;background:linear-gradient(140deg,#1E1B4B,#4C1D95);color:#fff;padding:18px;box-shadow:0 24px 50px -24px rgba(46,16,101,.7);opacity:0;transform:scale(.96);transition:all .45s ease}
  .sti-bcard.on{opacity:1;transform:none}
  .sti-btop{display:flex;justify-content:space-between;align-items:center}
  .sti-btop span{font-size:10px;font-weight:900;letter-spacing:.1em;padding:4px 9px;border-radius:999px;background:#FFD24D;color:#1E1B4B}
  .sti-btitle{font-size:18px;font-weight:900;margin:10px 0 4px}
  .sti-bsub{font-size:12px;color:#DDD6FE;margin:0}
  .sti-bprices{display:flex;align-items:baseline;gap:10px;margin-top:12px}
  .sti-bprices strong{font-size:24px;font-weight:900;color:#FFD24D}
  .sti-bprices s{font-size:13px;color:#C4B5FD}
  .sti-ticket-box{margin-top:16px;padding:16px;border-radius:16px;background:#FFFDF7;border:2px dashed #A78BFA;display:flex;align-items:center;justify-content:space-between;gap:12px;
    opacity:0;transform:translateY(12px);transition:all .5s ease}
  .sti-ticket-box.on{opacity:1;transform:none}
  .sti-tcode{font-size:20px;font-weight:900;letter-spacing:2.5px;color:#1E1B4B}
  .sti-tbtn{border:0;cursor:pointer;padding:9px 14px;border-radius:10px;background:#6D28D9;color:#fff;font:800 12px Inter,system-ui;transition:background .2s}
  .sti-tbtn.copied{background:#18B26B}

  /* Flight orb + landing effects */
  .sti-zip{position:fixed;z-index:10000;pointer-events:none;overflow:visible}
  .sti-orb{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;will-change:transform}
  .sti-orb img{width:62%;opacity:0}
  .sti-spark{position:fixed;z-index:10000;pointer-events:none;border-radius:50%;background:radial-gradient(circle,#fff 0%,#C4B5FD 45%,rgba(139,92,246,0) 75%)}
  .sti-landed{animation:stiLand .9s cubic-bezier(.2,1.4,.3,1);position:relative;overflow:hidden}
  .sti-landed:after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:50%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);animation:stiShine .9s ease .1s forwards}
  @keyframes stiShine{to{left:120%}}
  @keyframes stiLand{0%{transform:scale(1)}22%{transform:scale(1.18)}50%{transform:scale(.95)}75%{transform:scale(1.04)}100%{transform:scale(1)}}
  .sti-ring{position:fixed;z-index:10000;pointer-events:none;border-radius:999px;border:2.5px solid #8B5CF6;animation:stiRing 1.1s cubic-bezier(.2,.8,.3,1) forwards}
  @keyframes stiRing{from{opacity:.9;transform:scale(1)}to{opacity:0;transform:scale(1.75)}}
  .sti-tip{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;gap:10px;padding:10px 14px 10px 10px;border-radius:14px;background:#1E1B4B;color:#fff;font:700 13px Inter,system-ui,sans-serif;white-space:nowrap;opacity:0;transform:translateY(-8px) scale(.96);transition:all .45s cubic-bezier(.2,1.3,.3,1);box-shadow:0 18px 40px -14px rgba(30,27,75,.6)}
  .sti-tip img{width:22px;height:22px;border-radius:6px}
  .sti-tip.on{opacity:1;transform:none}
  @media (max-width:900px){.sti-grid{grid-template-columns:1fr}.sti-r{padding:16px}.sti-win{height:430px}.sti-tab span{display:none}.sti-h{font-size:29px}}
  @media (max-width:600px){.sti-r{display:none}}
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
    const o = Object.assign({ target: '#store-sidebar-btn', storeUrl: 'https://store.italostudy.com', onceKey: null, storage: 'local', auto: false }, opts);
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
      ['📚', 'Exam-Aligned Editions', 'Subject textbooks written directly around the latest CEnT-S & IMAT syllabi.', 6500],
      ['🎯', '20 Full-Length Mock Packs', 'Exam-faithful papers with worked solutions & speed benchmarks.', 7000],
      ['⚡', 'Instant PDF & Bundle Access', 'Unlock digital downloads in seconds inside My Orders right after checkout.', 6500],
      ['🎟️', 'Launch Offer: Code LAUNCH20', 'Bundle subjects to save up to 74%, plus 20% off storewide.', 7500],
    ];

    wrap.innerHTML = `
    <div class="sti" role="dialog" aria-modal="true" aria-labelledby="sti-title">
      <button class="sti-x" aria-label="Close"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="sti-in"><div class="sti-grid">
        <div class="sti-l">
          <span class="sti-badge"><img src="${STORE_ICON}" alt="">OFFICIAL EDITION SHOP · <b>ITALOSTUDY STORE</b></span>
          <h2 class="sti-h" id="sti-title">Your prep bookshelf,<br>built for top ranks.<br><em>Visit the Book Store.</em></h2>
          <p class="sti-p">Get exam-targeted theory books, 20-paper mock bundles, and instant watermarked PDFs curated for Italian entrance exams.</p>
          <div class="sti-tabs">${TABS.map((t, i) => `<div class="sti-tab" data-i="${i}"><i>${t[0]}</i><div><b>${t[1]}</b><span>${t[2]}</span></div><div class="bar"><u></u></div></div>`).join('')}</div>
          <div class="sti-cta">
            <button class="sti-btn sti-go">Explore Book Store →</button>
            <button class="sti-btn sti-later">Later</button>
          </div>
        </div>
        <div class="sti-r"><div class="sti-win">
          <div class="sti-chrome"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><span class="sti-url"><img src="${STORE_ICON}" alt="">store.italostudy.com</span></div>
          <div class="sti-stage">
            <div class="sti-pane" data-p="0">
              <div class="sti-shelf-hdr"><b>CEnT-S 2027 Subject Editions</b><span class="sti-pill-g">Updated 2027 Syllabus</span></div>
              <div class="sti-books">
                <div class="sti-bk" style="background:linear-gradient(160deg,#4F46E5,#3730A3)"><small>Physics</small><strong>Mechanics, Optics & Circuits</strong><span>16 Chapters</span></div>
                <div class="sti-bk" style="background:linear-gradient(160deg,#EA580C,#C2410C)"><small>Chemistry</small><strong>Stoichiometry & Reactions</strong><span>21 Chapters</span></div>
                <div class="sti-bk" style="background:linear-gradient(160deg,#059669,#047857)"><small>Biology</small><strong>Genetics, Cell & Physiology</strong><span>21 Chapters</span></div>
                <div class="sti-bk" style="background:linear-gradient(160deg,#7C3AED,#5B21B6)"><small>Reasoning</small><strong>Texts, Data & Logic Drills</strong><span>10 Chapters</span></div>
              </div>
              <div class="sti-peek">
                <div class="sti-page"><i></i><i class="w"></i><i></i><i class="w" style="width:75%"></i><i></i><i class="w" style="width:88%"></i></div>
                <div class="sti-peek-copy">
                  <b>Clean European print & crisp PDF layout</b>
                  <p>Worked formula boxes, common exam traps highlighted, and end-of-chapter checkpoints.</p>
                  <div class="sti-peek-tags"><span>📖 Instant Preview</span><span>🇮🇹 CEnT-S & IMAT</span><span>⭐ 4.9 Rated</span></div>
                </div>
              </div>
            </div>

            <div class="sti-pane" data-p="1">
              <div class="sti-qcard">
                <div class="sti-qmeta"><span>MOCK TEST 04 · QUESTION 12</span><span>⏱ 01:18 left</span></div>
                <div class="sti-qt">A projectile is launched at 30° with speed v₀. At maximum height, what is the ratio of its kinetic energy to initial kinetic energy?</div>
                <div class="sti-opts">
                  <div class="sti-opt">A) 1/4</div>
                  <div class="sti-opt">B) 1/2</div>
                  <div class="sti-opt" id="sti-right-opt">C) 3/4</div>
                  <div class="sti-opt">D) √3/2</div>
                </div>
              </div>
              <div class="sti-sol" id="sti-sol">
                <small>✓ WORKED SOLUTION INSIDE PACK</small>
                <p>At max height, vᵧ = 0 and vₓ = v₀ cos(30°) = (√3/2)v₀. Therefore KE = ½m(vₓ)² = ¾ · KE₀.</p>
              </div>
              <div class="sti-statbar">
                <div><b>20</b><span>Full Mock Papers</span></div>
                <div><b>1,100+</b><span>Solved Questions</span></div>
                <div><b>12,000+</b><span>Students</span></div>
              </div>
            </div>

            <div class="sti-pane" data-p="2">
              <div class="sti-flow">
                <div class="sti-stepcard"><div class="sti-stepico">💳</div><div><b>1. Fast Regional Checkout</b><span>Pay securely in INR (Razorpay) or EUR/Global (Dodo Payments).</span></div><em>Verified</em></div>
                <div class="sti-stepcard"><div class="sti-stepico">🛡️</div><div><b>2. Personal Watermarked License</b><span>Each PDF is automatically licensed & stamped to your account.</span></div><em>Protected</em></div>
                <div class="sti-stepcard"><div class="sti-stepico">📚</div><div><b>3. Instant Download in My Orders</b><span>Read immediately on phone, tablet, or desktop — no waiting.</span></div><em>&lt; 3 sec</em></div>
              </div>
            </div>

            <div class="sti-pane" data-p="3">
              <div class="sti-bcard">
                <div class="sti-btop"><span>BEST VALUE BUNDLE</span><strong style="font-size:12px;color:#FDE68A">Save 68% + Coupon</strong></div>
                <div class="sti-btitle">Complete CEnT-S & IMAT Prep Bundle</div>
                <p class="sti-bsub">6 Books · 707 Pages · 465+ Practice Questions + Mock Test Access</p>
                <div class="sti-bprices"><strong>€39.99</strong><s>€125.00</s></div>
              </div>
              <div class="sti-ticket-box">
                <div>
                  <div style="font-size:11px;font-weight:800;color:#6D28D9;text-transform:uppercase;letter-spacing:.08em">Launch Coupon · 20% Off Everything</div>
                  <div class="sti-tcode">LAUNCH20</div>
                </div>
                <button type="button" class="sti-tbtn" id="sti-copy-code">Copy Code</button>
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

    async function playBooks(id) {
      const bks = wrap.querySelectorAll('.sti-bk');
      const peek = wrap.querySelector('.sti-peek');
      bks.forEach((b) => b.classList.remove('on'));
      if (peek) peek.classList.remove('on');
      for (const b of bks) {
        await sleep(130);
        if (id !== run) return;
        b.classList.add('on');
      }
      await sleep(220);
      if (id !== run) return;
      if (peek) peek.classList.add('on');
    }

    async function playMocks(id) {
      const opt = wrap.querySelector('#sti-right-opt');
      const sol = wrap.querySelector('#sti-sol');
      if (opt) opt.classList.remove('hit');
      if (sol) sol.classList.remove('on');
      await sleep(750);
      if (id !== run) return;
      if (opt) opt.classList.add('hit');
      await sleep(450);
      if (id !== run) return;
      if (sol) sol.classList.add('on');
    }

    async function playUnlock(id) {
      const steps = wrap.querySelectorAll('.sti-stepcard');
      steps.forEach((s) => s.classList.remove('on'));
      for (const s of steps) {
        await sleep(320);
        if (id !== run) return;
        s.classList.add('on');
      }
    }

    async function playBundle(id) {
      const b = wrap.querySelector('.sti-bcard');
      const t = wrap.querySelector('.sti-ticket-box');
      if (b) b.classList.remove('on');
      if (t) t.classList.remove('on');
      await sleep(200);
      if (id !== run) return;
      if (b) b.classList.add('on');
      await sleep(400);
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
      [playBooks, playMocks, playUnlock, playBundle][i](id);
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
    setTimeout(() => show(0), 380);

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
      await sleep(90);

      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'sti-zip');
      Object.assign(svg.style, { left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs>
        <linearGradient id="stiMetal" x1="0" x2="1"><stop offset="0" stop-color="#A78BFA"/><stop offset=".5" stop-color="#F5F3FF"/><stop offset="1" stop-color="#6D28D9"/></linearGradient>
        <linearGradient id="stiPull" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FFD24D"/><stop offset="1" stop-color="#F59E0B"/></linearGradient>
      </defs>
        <path id="szTapeL" fill="none" stroke="#1E1B4B" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="szTapeR" fill="none" stroke="#1E1B4B" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="szTeethL" fill="none" stroke="url(#stiMetal)" stroke-width="8" stroke-dasharray="5 5"/>
        <path id="szTeethR" fill="none" stroke="url(#stiMetal)" stroke-width="8" stroke-dasharray="5 5" stroke-dashoffset="5"/>
        <g id="szSlider">
          <rect x="-8" y="8" width="16" height="36" rx="8" fill="url(#stiPull)" stroke="#1E1B4B" stroke-width="2"/>
          <path d="M -16 -16 Q -16 -21 -11 -21 L 11 -21 Q 16 -21 16 -16 L 12 12 Q 11 16 8 16 L -8 16 Q -11 16 -12 12 Z" fill="url(#stiMetal)" stroke="#1E1B4B" stroke-width="2"/>
        </g>`;
      document.body.appendChild(svg);

      const tL = svg.querySelector('#szTapeL'), tR = svg.querySelector('#szTapeR');
      const eL = svg.querySelector('#szTeethL'), eR = svg.querySelector('#szTeethR');
      const slider = svg.querySelector('#szSlider');
      bd.style.transition = 'opacity .8s ease';
      bd.classList.remove('on');

      const S = 14, cx = W / 2, V = Math.min(220, H * 0.4), T = 820, t0 = performance.now();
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
      Object.assign(orb.style, { left: sx - 12 + 'px', top: r.top + 'px', width: '24px', height: H + 'px', borderRadius: '10px', background: '#1E1B4B' });
      document.body.appendChild(orb);
      const img = orb.querySelector('img');
      await orb.animate(
        [
          { left: sx - 12 + 'px', top: r.top + 'px', width: '24px', height: H + 'px', borderRadius: '10px', background: '#1E1B4B' },
          { left: sx - 32 + 'px', top: sy - 32 + 'px', width: '64px', height: '64px', borderRadius: '20px', background: '#6D28D9', boxShadow: '0 0 54px 10px rgba(139,92,246,.55)' },
        ],
        { duration: 420, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }
      ).finished;
      img.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 220, fill: 'forwards' });
      await sleep(180);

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
      const FT = 720;
      const fl = orb.animate(frames, { duration: FT, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
      const st = performance.now();
      const trail = setInterval(() => {
        const b = orb.getBoundingClientRect();
        const s = document.createElement('div');
        s.className = 'sti-spark';
        const z = 9 + Math.random() * 14;
        Object.assign(s.style, { left: b.left + b.width / 2 - z / 2 + 'px', top: b.top + b.height / 2 - z / 2 + 'px', width: z + 'px', height: z + 'px' });
        document.body.appendChild(s);
        s.animate([{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.2) translateY(8px)' }], { duration: 550, fill: 'forwards' }).finished.then(() => s.remove());
        if (performance.now() - st > FT - 50) clearInterval(trail);
      }, 28);

      bd.remove();
      await fl.finished;
      orb.remove();

      if (tgt && tgt.getBoundingClientRect().width > 0) {
        tgt.classList.remove('sti-landed');
        void tgt.offsetWidth;
        tgt.classList.add('sti-landed');
        setTimeout(() => tgt.classList.remove('sti-landed'), 1000);
        for (let k = 0; k < 2; k++) {
          setTimeout(() => {
            const ring = document.createElement('div');
            ring.className = 'sti-ring';
            Object.assign(ring.style, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px', borderRadius: getComputedStyle(tgt).borderRadius || '12px' });
            document.body.appendChild(ring);
            setTimeout(() => ring.remove(), 1100);
          }, k * 200);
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
        setTimeout(() => tip.classList.add('on'), 180);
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
    wrap.querySelector('.sti-go').onclick = () => {
      remember();
      if (o.onVisit) o.onVisit();
      else window.open(o.storeUrl, '_blank', 'noopener,noreferrer');
      zipClose(true);
    };
  }

  window.StoreIntro = { open };
})();
