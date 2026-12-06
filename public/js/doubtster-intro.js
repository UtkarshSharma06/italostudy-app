(function () {
  const ICON = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8DBBFF"/><stop offset="1" stop-color="#2F7BFF"/></linearGradient></defs><rect width="512" height="512" rx="120" fill="url(#g)"/><ellipse cx="256" cy="-40" rx="380" ry="190" fill="#fff" opacity=".22"/><g transform="translate(256 256) scale(1.1) translate(-256 -272)"><path d="M176 206C176 156 214 120 262 120C312 120 344 152 344 196C344 238 316 256 292 274C270 290 256 302 256 334" fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/><path d="M232 384L232 438L282 411Z" fill="#FFF1A6" stroke="#FFF1A6" stroke-width="22" stroke-linejoin="round"/></g></svg>');
  const CSS = `
  .dsi-bd{position:fixed;inset:0;z-index:9998;background:radial-gradient(1200px 800px at 50% 40%,rgba(20,24,60,.38),rgba(10,12,30,.6));backdrop-filter:blur(10px) saturate(1.1);-webkit-backdrop-filter:blur(10px) saturate(1.1);opacity:0;transition:opacity .45s ease}
  .dsi-bd.on{opacity:1}
  .dsi-wrap{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
  .dsi{position:relative;width:min(1080px,100%);border-radius:30px;background:#fff;color:#0E1120;pointer-events:auto;overflow:hidden;
       box-shadow:0 60px 140px -40px rgba(14,18,60,.6),0 0 0 1px rgba(14,18,40,.06);transform:translateY(30px) scale(.95);opacity:0;
       transition:transform .7s cubic-bezier(.16,1.25,.3,1),opacity .35s ease;will-change:transform,clip-path}
  .dsi.on{transform:none;opacity:1}
  .dsi-in{transition:transform .25s ease,filter .25s ease,opacity .25s}
  .dsi-grid{display:grid;grid-template-columns:420px 1fr;min-height:620px}
  .dsi-l{padding:34px 34px 30px;display:flex;flex-direction:column}
  .dsi-badge{align-self:flex-start;display:inline-flex;align-items:center;gap:9px;padding:5px 14px 5px 5px;border-radius:999px;background:linear-gradient(90deg,#F2F6FF,#F5F1FF);border:1px solid #E1E8FF;font-size:11.5px;font-weight:800;letter-spacing:.09em;color:#3A5BD0}
  .dsi-badge img{width:24px;height:24px;border-radius:7px}
  .dsi-badge b{background:linear-gradient(90deg,#2F7BFF,#7C5CFF);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dsi-h{margin:16px 0 0;font-size:36px;line-height:1.04;font-weight:800;letter-spacing:-.04em}
  .dsi-h em{font-style:normal;background:linear-gradient(92deg,#2F7BFF 10%,#7C5CFF 90%);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dsi-p{margin:12px 0 0;font-size:14.5px;line-height:1.55;color:#555B73}
  .dsi-tabs{margin:20px 0 0;display:flex;flex-direction:column;gap:6px}
  .dsi-tab{position:relative;display:flex;gap:13px;align-items:flex-start;padding:11px 12px;border-radius:16px;cursor:pointer;transition:background .3s}
  .dsi-tab:hover{background:#F6F7FB}
  .dsi-tab.on{background:#F3F6FF}
  .dsi-tab i{flex:none;width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:16px;background:#F1F2F7;transition:all .3s}
  .dsi-tab.on i{background:linear-gradient(180deg,#4A8EFF,#2F6BEF);box-shadow:0 8px 18px -8px rgba(47,107,239,.8);filter:saturate(1.2)}
  .dsi-tab b{display:block;font-size:14.5px;font-weight:750;letter-spacing:-.01em;margin-top:1px}
  .dsi-tab span{display:block;font-size:12.8px;line-height:1.45;color:#6B7189;max-height:0;overflow:hidden;opacity:0;transition:max-height .45s ease,opacity .35s ease,margin .35s}
  .dsi-tab.on span{max-height:60px;opacity:1;margin-top:3px}
  .dsi-tab .bar{position:absolute;left:61px;right:14px;bottom:5px;height:3px;border-radius:2px;background:#E4E8F5;overflow:hidden;opacity:0;transition:opacity .3s}
  .dsi-tab.on .bar{opacity:1}
  .dsi-tab .bar u{display:block;height:100%;width:0;background:linear-gradient(90deg,#2F7BFF,#7C5CFF)}
  .dsi-cta{margin-top:auto;padding-top:20px;display:flex;gap:10px}
  .dsi-btn{border:0;cursor:pointer;font:inherit;font-weight:800;font-size:14.5px;border-radius:14px;padding:14px 20px;transition:transform .15s ease,box-shadow .25s ease,background .2s}
  .dsi-btn:active{transform:scale(.97)}
  .dsi-try{flex:1;background:linear-gradient(180deg,#4A8EFF,#2F6BEF);color:#fff;box-shadow:0 14px 28px -12px rgba(47,107,239,.85),inset 0 1px 0 rgba(255,255,255,.3)}
  .dsi-try:hover{box-shadow:0 18px 36px -12px rgba(47,107,239,.95),inset 0 1px 0 rgba(255,255,255,.3)}
  .dsi-later{background:#F3F4F8;color:#3A3F55}.dsi-later:hover{background:#ECEEF4}
  .dsi-x{position:absolute;right:16px;top:16px;z-index:8;width:38px;height:38px;border-radius:50%;border:0;background:rgba(255,255,255,.85);backdrop-filter:blur(8px);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#4A5068;box-shadow:0 4px 14px -6px rgba(0,0,0,.25),0 0 0 1px rgba(14,18,40,.06);transition:transform .2s,background .2s}
  .dsi-x:hover{transform:rotate(90deg);background:#fff}
  .dsi-r{position:relative;background:radial-gradient(700px 500px at 85% 0%,#DCE8FF 0%,transparent 60%),radial-gradient(600px 500px at 0% 100%,#EEE6FF 0%,transparent 60%),#F4F6FC;padding:30px;display:flex;align-items:center;justify-content:center}
  .dsi-win{position:relative;width:100%;height:540px;border-radius:22px;background:#fff;box-shadow:0 40px 80px -40px rgba(20,30,90,.45),0 0 0 1px rgba(20,30,80,.07);overflow:hidden}
  .dsi-chrome{height:44px;display:flex;align-items:center;gap:8px;padding:0 16px;border-bottom:1px solid #EEF0F6;background:#FBFBFD}
  .dsi-chrome i{width:11px;height:11px;border-radius:50%}
  .dsi-chrome span{margin:0 auto;transform:translateX(-24px);display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#5A6078}
  .dsi-chrome img{width:18px;height:18px;border-radius:5px}
  .dsi-stage{position:absolute;left:0;right:0;top:44px;bottom:0}
  .dsi-pane{position:absolute;inset:0;padding:22px;opacity:0;transform:translateY(14px) scale(.985);transition:opacity .5s ease,transform .6s cubic-bezier(.2,1,.3,1);pointer-events:none}
  .dsi-pane.on{opacity:1;transform:none;pointer-events:auto}
  /* chat */
  .dsi-chat{display:flex;flex-direction:column;gap:12px}
  .dsi-bub{max-width:90%;padding:12px 15px;border-radius:18px;font-size:13.5px;line-height:1.5;opacity:0;transform:translateY(10px);transition:all .45s cubic-bezier(.2,1,.3,1)}
  .dsi-bub.on{opacity:1;transform:none}
  .dsi-u{align-self:flex-end;background:#2F7BFF;color:#fff;border-bottom-right-radius:6px}
  .dsi-a{align-self:flex-start;background:#fff;border:1px solid #E6EAF4;border-bottom-left-radius:6px;box-shadow:0 14px 30px -20px rgba(20,30,80,.5)}
  .dsi-who{display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:800;color:#2F5BD6;margin-bottom:6px}.dsi-who img{width:18px;height:18px;border-radius:5px}
  .dsi-steps{margin:8px 0 0;padding:0;list-style:none;display:grid;gap:6px}
  .dsi-steps li{display:flex;gap:9px;opacity:0;transform:translateX(-6px);transition:all .35s}
  .dsi-steps li.on{opacity:1;transform:none}
  .dsi-steps li>b{flex:none;width:20px;height:20px;border-radius:6px;background:#EEF3FF;color:#2F5BD6;font-size:11px;display:flex;align-items:center;justify-content:center}
  .dsi-ans{margin-top:10px;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:10px;background:#E9F8EF;color:#13804A;font-weight:800;font-size:13px;opacity:0;transition:opacity .4s}
  .dsi-ans.on{opacity:1}
  .dsi-mini{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;opacity:0;transition:opacity .4s}.dsi-mini.on{opacity:1}
  .dsi-mini span{padding:6px 11px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid #E3E7F2;color:#3A3F55;background:#fff}
  .dsi-caret{display:inline-block;width:2px;height:14px;background:#fff;vertical-align:-2px;margin-left:1px;animation:dsiBlink .8s infinite}
  @keyframes dsiBlink{50%{opacity:0}}
  .dsi-typing{display:inline-flex;gap:4px}.dsi-typing i{width:6px;height:6px;border-radius:50%;background:#9AA6C8;animation:dsiDot 1s infinite}
  .dsi-typing i:nth-child(2){animation-delay:.15s}.dsi-typing i:nth-child(3){animation-delay:.3s}
  @keyframes dsiDot{0%,80%,100%{transform:translateY(0);opacity:.5}40%{transform:translateY(-4px);opacity:1}}
  /* video */
  .dsi-q{font-size:12.5px;color:#6B7189;display:flex;gap:8px;align-items:center}
  .dsi-q b{color:#0E1120}
  .dsi-player{position:relative;margin-top:12px;border-radius:16px;overflow:hidden;background:#F2F0E8;aspect-ratio:16/9;box-shadow:0 24px 50px -28px rgba(20,30,80,.6),0 0 0 1px rgba(20,30,80,.08)}
  .dsi-player video{width:100%;height:100%;display:block;object-fit:cover}
  .dsi-ctrl{position:absolute;left:12px;right:12px;bottom:10px;display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:12px;background:rgba(14,17,32,.62);backdrop-filter:blur(10px);color:#fff;font-size:11px;font-weight:700}
  .dsi-ctrl .pr{flex:1;height:4px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden}.dsi-ctrl .pr u{display:block;height:100%;width:0;background:#FFE45C}
  .dsi-made{position:absolute;left:12px;top:12px;display:inline-flex;align-items:center;gap:6px;padding:5px 10px 5px 5px;border-radius:999px;background:rgba(255,255,255,.92);font-size:11px;font-weight:800;color:#2F5BD6;box-shadow:0 6px 14px -8px rgba(0,0,0,.35)}
  .dsi-made img{width:18px;height:18px;border-radius:5px}
  .dsi-chips{margin-top:14px;display:flex;gap:8px;flex-wrap:wrap}
  .dsi-chips span{padding:7px 12px;border-radius:999px;background:#F3F5FB;font-size:12px;font-weight:700;color:#3A3F55}
  /* notes */
  .dsi-paper{position:relative;height:100%;border-radius:14px;background:#FFFDF6;overflow:hidden;box-shadow:inset 0 0 0 1px #EFE8D2;
     background-image:linear-gradient(transparent 33px,#DCE7F7 33px,#DCE7F7 34px,transparent 34px);background-size:100% 34px;background-position:0 14px}
  .dsi-paper:before{content:"";position:absolute;left:48px;top:0;bottom:0;width:2px;background:#F2A0A0}
  .dsi-hw{font-family:"DSI Caveat","Caveat","Segoe Print","Bradley Hand",cursive;color:#1F2A5A}
  .dsi-nt{position:absolute;left:64px;right:20px;top:12px;font-size:30px;line-height:34px}
  .dsi-ln{position:relative;font-size:23px;line-height:34px;white-space:nowrap;clip-path:inset(0 100% 0 0);transition:clip-path .9s cubic-bezier(.4,0,.2,1)}
  .dsi-ln.on{clip-path:inset(0 0 0 0)}
  .dsi-mark{background:linear-gradient(transparent 55%,#FFE45C 55%,#FFE45C 90%,transparent 90%);background-size:0 100%;background-repeat:no-repeat;transition:background-size .8s ease .5s}
  .dsi-ln.on .dsi-mark{background-size:100% 100%}
  .dsi-red{color:#D2393F}
  .dsi-stick{position:absolute;right:22px;bottom:22px;width:190px;padding:14px 14px 16px;background:#FFF1A6;transform:rotate(3deg) scale(.6);opacity:0;box-shadow:0 14px 24px -14px rgba(0,0,0,.35);transition:all .6s cubic-bezier(.2,1.4,.3,1)}
  .dsi-stick.on{transform:rotate(3deg);opacity:1}
  .dsi-stick small{display:block;font:800 10.5px Inter,system-ui;letter-spacing:.1em;color:#8A6B00;margin-bottom:4px}
  .dsi-venn{position:absolute;right:40px;top:70px}
  .dsi-venn circle{fill:none;stroke:#2F7BFF;stroke-width:3;stroke-dasharray:240;stroke-dashoffset:240;transition:stroke-dashoffset 1.1s ease}
  .dsi-venn.on circle{stroke-dashoffset:0}
  /* flashcards */
  .dsi-fc{position:relative;height:330px;margin-top:10px;perspective:1400px}
  .dsi-card{position:absolute;left:50%;top:0;width:86%;height:290px;margin-left:-43%;transform-style:preserve-3d;transition:transform .8s cubic-bezier(.3,1.3,.4,1),opacity .5s}
  .dsi-face{position:absolute;inset:0;border-radius:20px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;justify-content:center;padding:26px 28px;box-shadow:0 30px 60px -34px rgba(20,30,80,.6),0 0 0 1px rgba(20,30,80,.08)}
  .dsi-front{background:#fff}
  .dsi-back{background:linear-gradient(160deg,#2F7BFF,#5B5CFF);color:#fff;transform:rotateY(180deg)}
  .dsi-face small{font-size:10.5px;font-weight:800;letter-spacing:.12em;color:#8A90A8;margin-bottom:10px}
  .dsi-back small{color:rgba(255,255,255,.7)}
  .dsi-face b{font-size:21px;line-height:1.3;letter-spacing:-.02em}
  .dsi-face p{margin:10px 0 0;font-size:14px;line-height:1.5;opacity:.92}
  .dsi-rate{display:flex;gap:8px;justify-content:center}
  .dsi-rate span{padding:9px 16px;border-radius:12px;font-size:12.5px;font-weight:800;background:#F3F5FB;color:#3A3F55;transition:all .2s}
  .dsi-rate span.hit{background:#22A35A;color:#fff;transform:scale(1.08)}
  .dsi-count{display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#6B7189;margin-bottom:4px}
  /* zipper + flight */
  .dsi-zip{position:fixed;z-index:10000;pointer-events:none;overflow:visible}
  .dsi-orb{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;will-change:transform}
  .dsi-orb img{width:62%;opacity:0}
  .dsi-spark{position:fixed;z-index:10000;pointer-events:none;border-radius:50%;background:radial-gradient(circle,#fff 0%,#8DBBFF 40%,rgba(47,123,255,0) 70%)}
  .dsi-landed{animation:dsiLand .9s cubic-bezier(.2,1.4,.3,1);position:relative;overflow:hidden}
  .dsi-landed:after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:50%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);animation:dsiShine .9s ease .1s forwards}
  @keyframes dsiShine{to{left:120%}}
  @keyframes dsiLand{0%{transform:scale(1)}22%{transform:scale(1.22)}50%{transform:scale(.94)}75%{transform:scale(1.04)}100%{transform:scale(1)}}
  .dsi-ring{position:fixed;z-index:10000;pointer-events:none;border-radius:999px;border:2.5px solid #2F7BFF;animation:dsiRing 1.1s cubic-bezier(.2,.8,.3,1) forwards}
  @keyframes dsiRing{from{opacity:.9;transform:scale(1)}to{opacity:0;transform:scale(1.8)}}
  .dsi-tip{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;gap:10px;padding:10px 14px 10px 10px;border-radius:14px;background:#0E1120;color:#fff;font:700 13px Inter,system-ui,sans-serif;white-space:nowrap;opacity:0;transform:translateY(-8px) scale(.96);transition:all .45s cubic-bezier(.2,1.3,.3,1);box-shadow:0 18px 40px -14px rgba(0,0,0,.55)}
  .dsi-tip img{width:22px;height:22px;border-radius:6px}
  .dsi-tip:before{content:"";position:absolute;top:-6px;left:var(--ax,50%);margin-left:-6px;border:6px solid transparent;border-top:0;border-bottom-color:#0E1120}
  .dsi-tip.on{opacity:1;transform:none}
  @media (max-width:900px){.dsi-grid{grid-template-columns:1fr}.dsi-r{padding:16px}.dsi-win{height:440px}.dsi-tab span{display:none}.dsi-h{font-size:30px}}
  @media (max-width:600px){.dsi-r{display:none}}
  `;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  function css() { if (!document.getElementById('dsi-css')) { const s = document.createElement('style'); s.id = 'dsi-css'; s.textContent = CSS; document.head.appendChild(s);
    if (!document.getElementById('dsi-font')) { const l = document.createElement('link'); l.id = 'dsi-font'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap'; document.head.appendChild(l); } } }

  function open(opts = {}) {
    const o = Object.assign({ target: null, tryUrl: '#', videoUrl: '', onceKey: null, onTry: null, comingSoon: false }, opts);
    if (document.querySelector('.dsi-wrap')) return;
    if (o.onceKey) { try { if (localStorage.getItem(o.onceKey)) return; } catch (e) {} }
    css();
    const bd = document.createElement('div'); bd.className = 'dsi-bd';
    const wrap = document.createElement('div'); wrap.className = 'dsi-wrap';
    const TABS = [
      ['💬', 'Ask any doubt', 'Type a question from any subject. Get a clear, step-by-step answer.', 6500],
      ['🎬', 'Explainer videos', 'Hard topic? Doubtster turns it into a short narrated video.', 9000],
      ['📝', 'Handwritten notes', 'Every answer becomes clean revision notes, ready to download.', 6500],
      ['🃏', 'Flashcards', 'Auto-made cards from your doubts, so it sticks before the exam.', 7000],
    ];
    wrap.innerHTML = `
    <div class="dsi" role="dialog" aria-modal="true" aria-labelledby="dsi-title">
      <button class="dsi-x" aria-label="Close"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="dsi-in"><div class="dsi-grid">
        <div class="dsi-l">
          <span class="dsi-badge"><img src="${ICON}" alt="">${o.comingSoon ? 'COMING SOON IN ITALOSTUDY' : 'NEW IN ITALOSTUDY'} · <b>DOUBTSTER</b></span>
          <h2 class="dsi-h" id="dsi-title">${o.comingSoon ? 'Your study buddy<br>is moving in soon.<br><em>Meet Doubtster.</em>' : 'Your study buddy<br>just moved in.<br><em>Meet Doubtster.</em>'}</h2>
          <p class="dsi-p">Ask anything from your CEnT-S prep and Doubtster explains it. Answers, videos, notes and flashcards, all inside ItaloStudy.</p>
          <div class="dsi-tabs">${TABS.map((t, i) => `<div class="dsi-tab" data-i="${i}"><i>${t[0]}</i><div><b>${t[1]}</b><span>${t[2]}</span></div><div class="bar"><u></u></div></div>`).join('')}</div>
          <div class="dsi-cta">${o.comingSoon ? '<button class="dsi-btn dsi-try">Coming Soon ✨</button><button class="dsi-btn dsi-later">Got it</button>' : '<button class="dsi-btn dsi-try">Try Doubtster free →</button><button class="dsi-btn dsi-later">Later</button>'}</div>
        </div>
        <div class="dsi-r"><div class="dsi-win">
          <div class="dsi-chrome"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i><span><img src="${ICON}" alt="">Doubtster</span></div>
          <div class="dsi-stage">
            <div class="dsi-pane" data-p="0"><div class="dsi-chat">
              <div class="dsi-bub dsi-u" id="dsi-q"></div>
              <div class="dsi-bub dsi-a" id="dsi-a"><div class="dsi-who"><img src="${ICON}" alt="">Doubtster</div><div id="dsi-ab"></div></div>
            </div></div>
            <div class="dsi-pane" data-p="1">
              <div class="dsi-q">You asked: <b>"How fast does a block slide down a 30° slope with friction?"</b></div>
              <div class="dsi-player">${o.videoUrl ? `<video src="${o.videoUrl}" muted loop playsinline preload="auto"></video>` : ''}
                <span class="dsi-made"><img src="${ICON}" alt="">Made by Doubtster</span>
                <div class="dsi-ctrl"><span>▶</span><div class="pr"><u></u></div><span class="tm">0:00</span></div></div>
              <div class="dsi-chips"><span>🎙 Narrated</span><span>✍️ Step-by-step working</span><span>📐 Diagrams</span><span>⬇️ Save &amp; rewatch</span></div>
            </div>
            <div class="dsi-pane" data-p="2"><div class="dsi-paper">
              <div class="dsi-nt dsi-hw" id="dsi-notes">
                <div class="dsi-ln" style="font-size:31px">De Morgan's laws</div>
                <div class="dsi-ln">¬(p ∧ q) ≡ <span class="dsi-mark">¬p ∨ ¬q</span></div>
                <div class="dsi-ln">¬(p ∨ q) ≡ <span class="dsi-mark">¬p ∧ ¬q</span></div>
                <div class="dsi-ln">→ "not both" = "at least one is false"</div>
                <div class="dsi-ln">→ "neither" = "both are false"</div>
                <div class="dsi-ln dsi-red">⚠ common trap: ¬(p ∧ q) ≠ ¬p ∧ ¬q</div>
                <div class="dsi-ln">CEnT-S tip: flip ∧ ↔ ∨ and negate both</div>
              </div>
              <svg class="dsi-venn" width="150" height="100" viewBox="0 0 150 100"><circle cx="55" cy="50" r="38"/><circle cx="95" cy="50" r="38"/></svg>
              <div class="dsi-stick dsi-hw"><small>KEY IDEA</small><span style="font-size:22px;line-height:1.1">Negate it? Flip the connective!</span></div>
            </div></div>
            <div class="dsi-pane" data-p="3">
              <div class="dsi-count"><span>Logic · CEnT-S</span><span id="dsi-cn">Card 1 of 12</span></div>
              <div class="dsi-fc" id="dsi-fc"></div>
              <div class="dsi-rate"><span>Again</span><span>Hard</span><span id="dsi-good">Good</span><span>Easy</span></div>
            </div>
          </div>
        </div></div>
      </div></div>
    </div>`;
    document.body.appendChild(bd); document.body.appendChild(wrap);
    const card = wrap.querySelector('.dsi');
    requestAnimationFrame(() => requestAnimationFrame(() => { bd.classList.add('on'); card.classList.add('on'); }));
    let closed = false, cur = -1, run = 0, paused = false, timer = null;
    const tabs = [...wrap.querySelectorAll('.dsi-tab')], panes = [...wrap.querySelectorAll('.dsi-pane')];
    const vid = wrap.querySelector('video');

    // ---------- panel scripts
    async function playAsk(id) {
      const q = wrap.querySelector('#dsi-q'), a = wrap.querySelector('#dsi-a'), ab = wrap.querySelector('#dsi-ab');
      q.classList.remove('on'); a.classList.remove('on'); ab.innerHTML = ''; q.textContent = '';
      const Q = 'If 3x − 7 = 11, what is x? Show steps please 🙏';
      await sleep(350); if (id !== run) return; q.classList.add('on');
      for (let i = 1; i <= Q.length; i++) { if (id !== run) return; q.innerHTML = Q.slice(0, i) + '<span class="dsi-caret"></span>'; await sleep(24); }
      q.textContent = Q; await sleep(200); a.classList.add('on'); ab.innerHTML = '<span class="dsi-typing"><i></i><i></i><i></i></span>'; await sleep(900); if (id !== run) return;
      ab.innerHTML = `Let's isolate <b>x</b> one move at a time:<ul class="dsi-steps">
        <li><b>1</b><span>Add 7 to both sides → <b>3x = 18</b></span></li>
        <li><b>2</b><span>Divide both sides by 3 → <b>x = 6</b></span></li>
        <li><b>3</b><span>Check: 3(6) − 7 = 11 ✓</span></li></ul>
        <div class="dsi-ans">✓ Final answer: x = 6</div>
        <div class="dsi-mini"><span>🎬 Make a video</span><span>📝 Save as notes</span><span>🃏 Flashcards</span></div>`;
      const lis = ab.querySelectorAll('li');
      for (const li of lis) { await sleep(420); if (id !== run) return; li.classList.add('on'); }
      await sleep(350); if (id !== run) return; ab.querySelector('.dsi-ans').classList.add('on'); await sleep(300); ab.querySelector('.dsi-mini').classList.add('on');
    }
    let vraf = null;
    function playVideo(id) {
      if (!vid) return; try { vid.currentTime = 0; vid.play().catch(() => {}); } catch (e) {}
      const u = wrap.querySelector('.dsi-ctrl u'), tm = wrap.querySelector('.dsi-ctrl .tm');
      cancelAnimationFrame(vraf);
      (function tick() { if (id !== run || closed) return; const d = vid.duration || 30; u.style.width = (vid.currentTime / d * 100) + '%'; const s = Math.floor(vid.currentTime); tm.textContent = `0:${String(s).padStart(2, '0')}`; vraf = requestAnimationFrame(tick); })();
    }
    async function playNotes(id) {
      const lines = wrap.querySelectorAll('.dsi-ln'), v = wrap.querySelector('.dsi-venn'), st = wrap.querySelector('.dsi-stick');
      lines.forEach(l => l.classList.remove('on')); v.classList.remove('on'); st.classList.remove('on');
      for (const l of lines) { await sleep(560); if (id !== run) return; l.classList.add('on'); if (l === lines[2]) v.classList.add('on'); }
      await sleep(300); if (id !== run) return; st.classList.add('on');
    }
    const CARDS = [
      ['Logic', 'What is the negation of "All students passed"?', 'At least one student did not pass.', '"Not all" ≠ "none". Only one counterexample is needed.'],
      ['Logic', 'p → q is false only when…', 'p is true and q is false.', 'A promise is only broken if the condition happens and the result doesn\'t.'],
      ['Data', 'Mean of 4, 8, 15, 16, 23?', '13.2', 'Sum is 66, divided by 5 values.'],
    ];
    async function playCards(id) {
      const fc = wrap.querySelector('#dsi-fc'), cn = wrap.querySelector('#dsi-cn'), good = wrap.querySelector('#dsi-good');
      fc.innerHTML = CARDS.map((c, i) => `<div class="dsi-card" style="z-index:${10 - i};transform:translateY(${i * 14}px) scale(${1 - i * .05});opacity:${i > 2 ? 0 : 1 - i * .25}">
        <div class="dsi-face dsi-front"><small>${c[0].toUpperCase()} · QUESTION</small><b>${c[1]}</b><p style="color:#8A90A8;font-size:12.5px">Tap to flip</p></div>
        <div class="dsi-face dsi-back"><small>ANSWER</small><b>${c[2]}</b><p>${c[3]}</p></div></div>`).join('');
      const cs = [...fc.querySelectorAll('.dsi-card')];
      for (let n = 0; n < 2; n++) {
        await sleep(1300); if (id !== run) return;
        cs[n].style.transform = 'rotateY(180deg)'; await sleep(1700); if (id !== run) return;
        good.classList.add('hit'); await sleep(260); good.classList.remove('hit');
        cs[n].style.transform = 'translateX(120%) rotate(14deg) rotateY(180deg)'; cs[n].style.opacity = 0;
        cs.slice(n + 1).forEach((c, j) => { c.style.transform = `translateY(${j * 14}px) scale(${1 - j * .05})`; c.style.opacity = 1 - j * .25; });
        cn.textContent = `Card ${n + 2} of 12`;
      }
    }
    function show(i) {
      if (closed) return; cur = i; run++; const id = run; clearTimeout(timer);
      tabs.forEach((t, j) => { t.classList.toggle('on', j === i); const u = t.querySelector('u'); u.style.transition = 'none'; u.style.width = '0'; });
      panes.forEach((p, j) => p.classList.toggle('on', j === i));
      if (vid && i !== 1) vid.pause();
      const u = tabs[i].querySelector('u'); void u.offsetWidth; u.style.transition = `width ${TABS[i][3]}ms linear`; u.style.width = '100%';
      [playAsk, playVideo, playNotes, playCards][i](id);
      const adv = () => { if (closed || id !== run) return; if (paused) { timer = setTimeout(adv, 500); return; } show((i + 1) % 4); };
      timer = setTimeout(adv, TABS[i][3]);
    }
    tabs.forEach((t, i) => t.onclick = () => show(i));
    setTimeout(() => show(0), 450);

    function remember() { if (o.onceKey) { try { localStorage.setItem(o.onceKey, '1'); } catch (e) {} } }

    // ---------- premium zipper close
    async function zipClose() {
      if (closed) return; closed = true; run++; clearTimeout(timer); remember(); if (vid) vid.pause();
      const r = card.getBoundingClientRect(); const W = r.width, H = r.height;
      const inner = card.querySelector('.dsi-in'); const xb = card.querySelector('.dsi-x');
      xb.style.transition = 'opacity .2s'; xb.style.opacity = 0;
      card.style.transition = 'none';
      inner.style.transform = 'scale(.985)'; inner.style.filter = 'saturate(.85) brightness(.98)';
      await sleep(140);
      // zipper overlay (outside the clipped card so the teeth sit on the cut edges)
      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'dsi-zip');
      Object.assign(svg.style, { left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs>
        <linearGradient id="dsiMetal" x1="0" x2="1"><stop offset="0" stop-color="#8E96AE"/><stop offset=".45" stop-color="#F4F6FB"/><stop offset=".55" stop-color="#DDE2EE"/><stop offset="1" stop-color="#7C849C"/></linearGradient>
        <linearGradient id="dsiTab" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5A9BFF"/><stop offset="1" stop-color="#2F6BEF"/></linearGradient>
        <filter id="dsiSh" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#0A0F30" flood-opacity=".35"/></filter></defs>
        <path id="zTapeL" fill="none" stroke="#1E2338" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="zTapeR" fill="none" stroke="#1E2338" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="zTeethL" fill="none" stroke="url(#dsiMetal)" stroke-width="9" stroke-dasharray="5 5"/>
        <path id="zTeethR" fill="none" stroke="url(#dsiMetal)" stroke-width="9" stroke-dasharray="5 5" stroke-dashoffset="5"/>
        <g id="zSlider" filter="url(#dsiSh)">
          <g id="zPull"><rect x="-9" y="10" width="18" height="44" rx="9" fill="url(#dsiTab)" stroke="#16204A" stroke-width="2"/><rect x="-4" y="32" width="8" height="14" rx="4" fill="#fff" opacity=".9"/><circle cx="0" cy="12" r="5" fill="#C9CFDF" stroke="#16204A" stroke-width="2"/></g>
          <path d="M -19 -18 Q -19 -24 -13 -24 L 13 -24 Q 19 -24 19 -18 L 14 14 Q 13 18 9 18 L -9 18 Q -13 18 -14 14 Z" fill="url(#dsiMetal)" stroke="#2A3150" stroke-width="2"/>
          <path d="M -10 -16 L 10 -16" stroke="#fff" stroke-width="2" opacity=".8" stroke-linecap="round"/>
        </g>`;
      document.body.appendChild(svg);
      const tL = svg.querySelector('#zTapeL'), tR = svg.querySelector('#zTapeR'), eL = svg.querySelector('#zTeethL'), eR = svg.querySelector('#zTeethR');
      const slider = svg.querySelector('#zSlider'), pullEl = svg.querySelector('#zPull');
      bd.style.transition = 'opacity 1s ease'; bd.classList.remove('on');
      const S = 16, cx = W / 2, V = Math.min(240, H * .42), T = 1050; const t0 = performance.now();
      let lastZ = 0, swing = 0, sv = 0;
      await new Promise(res => {
        (function step(now) {
          const raw = Math.min(1, (now - t0) / T);
          const e = raw < 1 ? ease(raw) : 1;
          const zy = e * H;                               // slider position
          const open = 1 - e;                             // how open the bottom still is
          const vy = Math.min(H, zy + V * (0.35 + 0.65 * open));
          const L = cx - S / 2, R = cx + S / 2;
          card.style.clipPath = `polygon(${L}px 0, ${R}px 0, ${R}px ${zy}px, ${W}px ${vy}px, ${W}px ${H + 2}px, 0 ${H + 2}px, 0 ${vy}px, ${L}px ${zy}px)`;
          // tapes & teeth: zipped seam + both open edges of the V
          const left = `M ${cx - 4} -4 L ${cx - 4} ${zy} L 0 ${vy}`, right = `M ${cx + 4} -4 L ${cx + 4} ${zy} L ${W} ${vy}`;
          tL.setAttribute('d', `M ${L} -4 L ${L} ${zy} L -2 ${vy}`); tR.setAttribute('d', `M ${R} -4 L ${R} ${zy} L ${W + 2} ${vy}`);
          eL.setAttribute('d', left); eR.setAttribute('d', right);
          // swinging pull tab (spring driven by slider speed)
          const vel = (zy - lastZ); lastZ = zy; sv += (-swing * .12 - sv * .2) + Math.sin(now / 90) * .6 * (1 - e); swing += sv;
          slider.setAttribute('transform', `translate(${cx} ${zy})`);
          pullEl.setAttribute('transform', `rotate(${Math.max(-16, Math.min(16, swing))})`);
          inner.style.filter = `saturate(${.85 - e * .3}) brightness(${.98 - e * .08}) blur(${e * 1.5}px)`;
          if (raw < 1) requestAnimationFrame(step); else res();
        })(t0);
      });
      // settle "click"
      slider.animate([{ transform: `translate(${cx}px,${H}px)` }, { transform: `translate(${cx}px,${H + 6}px)` }, { transform: `translate(${cx}px,${H}px)` }], { duration: 160 });
      await sleep(170);
      // collapse the zipped seam into a glowing orb
      const sx = r.left + cx, sy = r.top + H / 2;
      const orb = document.createElement('div'); orb.className = 'dsi-orb';
      orb.innerHTML = `<img src="${ICON}" alt="">`;
      Object.assign(orb.style, { left: (sx - 12) + 'px', top: r.top + 'px', width: '24px', height: H + 'px', borderRadius: '10px', background: '#1E2338' });
      document.body.appendChild(orb); svg.remove(); wrap.remove();
      const img = orb.querySelector('img');
      await orb.animate([
        { left: (sx - 12) + 'px', top: r.top + 'px', width: '24px', height: H + 'px', borderRadius: '10px', background: '#1E2338', boxShadow: '0 0 0 rgba(47,123,255,0)' },
        { left: (sx - 10) + 'px', top: (sy - 60) + 'px', width: '20px', height: '120px', borderRadius: '10px', background: '#2B3A7A', offset: .45 },
        { left: (sx - 40) + 'px', top: (sy - 34) + 'px', width: '80px', height: '68px', borderRadius: '24px', background: '#2F7BFF', offset: .75 },
        { left: (sx - 34) + 'px', top: (sy - 34) + 'px', width: '68px', height: '68px', borderRadius: '22px', background: '#2F7BFF', boxShadow: '0 0 60px 10px rgba(47,123,255,.55)' }
      ], { duration: 560, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished;
      img.animate([{ opacity: 0, transform: 'scale(.4) rotate(-30deg)' }, { opacity: 1, transform: 'scale(1) rotate(0)' }], { duration: 280, easing: 'cubic-bezier(.2,1.5,.3,1)', fill: 'forwards' });
      await sleep(260);
      // arc flight with a sparkle trail
      const tgt = o.target ? (typeof o.target === 'string' ? document.querySelector(o.target) : o.target) : null;
      const tr = tgt ? tgt.getBoundingClientRect() : { left: innerWidth - 70, top: 14, width: 44, height: 44 };
      const ex = tr.left + tr.width / 2, ey = tr.top + tr.height / 2, D = Math.max(30, Math.min(44, tr.height));
      const mx = sx + (ex - sx) * .35, my = Math.min(sy, ey) - 160;
      const N = 40, frames = [];
      for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t, x = u * u * sx + 2 * u * t * mx + t * t * ex, y = u * u * sy + 2 * u * t * my + t * t * ey, sz = 68 + (D - 68) * Math.pow(t, 1.3);
        frames.push({ left: (x - sz / 2) + 'px', top: (y - sz / 2) + 'px', width: sz + 'px', height: sz + 'px', borderRadius: (22 * (sz / 68)) + 'px', transform: `rotate(${t * 360}deg)` }); }
      const FT = 820, fl = orb.animate(frames, { duration: FT, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
      const st = performance.now();
      const trail = setInterval(() => { const b = orb.getBoundingClientRect(); const s = document.createElement('div'); s.className = 'dsi-spark'; const z = 10 + Math.random() * 18;
        Object.assign(s.style, { left: (b.left + b.width / 2 - z / 2 + (Math.random() - .5) * 10) + 'px', top: (b.top + b.height / 2 - z / 2 + (Math.random() - .5) * 10) + 'px', width: z + 'px', height: z + 'px' });
        document.body.appendChild(s); s.animate([{ opacity: .9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.2) translateY(10px)' }], { duration: 650, easing: 'ease-out', fill: 'forwards' }).finished.then(() => s.remove());
        if (performance.now() - st > FT - 60) clearInterval(trail); }, 28);
      bd.remove();
      await fl.finished; orb.remove();
      if (tgt) {
        tgt.classList.remove('dsi-landed'); void tgt.offsetWidth; tgt.classList.add('dsi-landed'); setTimeout(() => tgt.classList.remove('dsi-landed'), 1100);
        for (let k = 0; k < 2; k++) setTimeout(() => { const ring = document.createElement('div'); ring.className = 'dsi-ring';
          Object.assign(ring.style, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px', borderRadius: getComputedStyle(tgt).borderRadius || '999px' });
          document.body.appendChild(ring); setTimeout(() => ring.remove(), 1200); }, k * 220);
        // burst of sparks
        for (let k = 0; k < 10; k++) { const s = document.createElement('div'); s.className = 'dsi-spark'; const z = 8 + Math.random() * 8, a = k / 10 * Math.PI * 2;
          Object.assign(s.style, { left: (ex - z / 2) + 'px', top: (ey - z / 2) + 'px', width: z + 'px', height: z + 'px' }); document.body.appendChild(s);
          s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 46}px,${Math.sin(a) * 46}px) scale(.3)`, opacity: 0 }], { duration: 600, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).finished.then(() => s.remove()); }
        const tip = document.createElement('div'); tip.className = 'dsi-tip'; tip.innerHTML = `<img src="${ICON}" alt="">${o.comingSoon ? 'Doubtster is coming soon here!' : 'Doubtster lives here now. Tap anytime.'}`;
        document.body.appendChild(tip); const tw = tip.offsetWidth; const lft = Math.max(8, Math.min(innerWidth - tw - 8, ex - tw / 2));
        tip.style.setProperty('--ax', (ex - lft) + 'px'); Object.assign(tip.style, { left: lft + 'px', top: (tr.top + tr.height + 14) + 'px' });
        setTimeout(() => tip.classList.add('on'), 250); setTimeout(() => { tip.classList.remove('on'); setTimeout(() => tip.remove(), 450); }, 3200);
      }
    }
    card.addEventListener('mouseenter', () => paused = true); card.addEventListener('mouseleave', () => paused = false);
    wrap.querySelector('.dsi-x').onclick = zipClose;
    wrap.querySelector('.dsi-later').onclick = zipClose;
    bd.onclick = zipClose;
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { document.removeEventListener('keydown', esc); zipClose(); } });
    wrap.querySelector('.dsi-try').onclick = () => { if (o.comingSoon) { zipClose(); return; } remember(); if (o.onTry) o.onTry(); else location.href = o.tryUrl; };
  }
  window.DoubtsterIntro = { open };
})();