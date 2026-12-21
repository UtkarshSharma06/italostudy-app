(function () {
  const ICON = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8DBBFF"/><stop offset="1" stop-color="#2F7BFF"/></linearGradient></defs><rect width="512" height="512" rx="120" fill="url(#g)"/><ellipse cx="256" cy="-40" rx="380" ry="190" fill="#fff" opacity=".22"/><g transform="translate(256 256) scale(1.1) translate(-256 -272)"><path d="M176 206C176 156 214 120 262 120C312 120 344 152 344 196C344 238 316 256 292 274C270 290 256 302 256 334" fill="none" stroke="#fff" stroke-width="48" stroke-linecap="round" stroke-linejoin="round"/><path d="M232 384L232 438L282 411Z" fill="#FFF1A6" stroke="#FFF1A6" stroke-width="22" stroke-linejoin="round"/></g></svg>');
  const CSS = `
  .dsi-bd{position:fixed;inset:0;z-index:9998;background:radial-gradient(1200px 800px at 50% 40%,rgba(20,24,60,.38),rgba(10,12,30,.6));backdrop-filter:blur(10px) saturate(1.1);-webkit-backdrop-filter:blur(10px) saturate(1.1);opacity:0;transition:opacity .4s ease}
  .dsi-bd.on{opacity:1}
  .dsi-wrap{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
  .dsi{position:relative;width:min(1080px,100%);max-height:calc(100dvh - 40px);border-radius:30px;background:#fff;color:#0E1120;pointer-events:auto;overflow:hidden;display:flex;flex-direction:column;
       box-shadow:0 60px 140px -40px rgba(14,18,60,.6),0 0 0 1px rgba(14,18,40,.06);transform:translate3d(0,26px,0) scale(.95);opacity:0;
       transition:transform .58s cubic-bezier(.16,1.2,.3,1),opacity .3s ease;will-change:transform,opacity}
  .dsi.on{transform:translate3d(0,0,0) scale(1);opacity:1}
  .dsi-handle{display:none;width:36px;height:4px;border-radius:999px;background:rgba(14,17,32,.16);margin:10px auto 2px;flex:none}
  .dsi-in{display:flex;flex-direction:column;flex:1;min-height:0;transition:transform .22s ease,opacity .22s ease}
  .dsi-grid{display:grid;grid-template-columns:420px 1fr;min-height:620px;flex:1;min-height:0}
  .dsi-l{padding:34px 34px 30px;display:flex;flex-direction:column;min-width:0}
  .dsi-badge{align-self:flex-start;display:inline-flex;align-items:center;gap:9px;padding:5px 14px 5px 5px;border-radius:999px;background:linear-gradient(90deg,#F2F6FF,#F5F1FF);border:1px solid #E1E8FF;font-size:11.5px;font-weight:800;letter-spacing:.09em;color:#3A5BD0}
  .dsi-badge img{width:24px;height:24px;border-radius:7px}
  .dsi-badge b{background:linear-gradient(90deg,#2F7BFF,#7C5CFF);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dsi-h{margin:16px 0 0;font-size:36px;line-height:1.04;font-weight:800;letter-spacing:-.04em}
  .dsi-h em{font-style:normal;background:linear-gradient(92deg,#2F7BFF 10%,#7C5CFF 90%);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dsi-p{margin:12px 0 0;font-size:14.5px;line-height:1.55;color:#555B73}
  .dsi-tabs{margin:20px 0 0;display:flex;flex-direction:column;gap:6px}
  .dsi-tab{position:relative;display:flex;gap:13px;align-items:flex-start;padding:11px 12px;border-radius:16px;cursor:pointer;transition:background .25s;-webkit-tap-highlight-color:transparent}
  .dsi-tab:hover{background:#F6F7FB}
  .dsi-tab.on{background:#F3F6FF}
  .dsi-tab i{flex:none;width:36px;height:36px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:16px;background:#F1F2F7;transition:all .25s}
  .dsi-tab.on i{background:linear-gradient(180deg,#4A8EFF,#2F6BEF);box-shadow:0 8px 18px -8px rgba(47,107,239,.8);filter:saturate(1.2)}
  .dsi-tab b{display:block;font-size:14.5px;font-weight:750;letter-spacing:-.01em;margin-top:1px}
  .dsi-tab b .dsi-short{display:none}
  .dsi-tab span{display:block;font-size:12.8px;line-height:1.45;color:#6B7189;max-height:0;overflow:hidden;opacity:0;transition:max-height .4s ease,opacity .3s ease,margin .3s}
  .dsi-tab.on span{max-height:60px;opacity:1;margin-top:3px}
  .dsi-tab .bar{position:absolute;left:61px;right:14px;bottom:5px;height:3px;border-radius:2px;background:#E4E8F5;overflow:hidden;opacity:0;transition:opacity .25s}
  .dsi-tab.on .bar{opacity:1}
  .dsi-tab .bar u{display:block;height:100%;width:0;background:linear-gradient(90deg,#2F7BFF,#7C5CFF)}
  .dsi-cta{margin-top:auto;padding-top:20px;display:flex;gap:10px}
  .dsi-cta-m{display:none}
  .dsi-btn{border:0;cursor:pointer;font:inherit;font-weight:800;font-size:14.5px;border-radius:14px;padding:14px 20px;transition:transform .15s ease,box-shadow .2s ease,background .2s;-webkit-tap-highlight-color:transparent}
  .dsi-btn:active{transform:scale(.97)}
  .dsi-try{flex:1;background:linear-gradient(180deg,#4A8EFF,#2F6BEF);color:#fff;box-shadow:0 14px 28px -12px rgba(47,107,239,.85),inset 0 1px 0 rgba(255,255,255,.3)}
  .dsi-try:hover{box-shadow:0 18px 36px -12px rgba(47,107,239,.95),inset 0 1px 0 rgba(255,255,255,.3)}
  .dsi-later{background:#F3F4F8;color:#3A3F55}.dsi-later:hover{background:#ECEEF4}
  .dsi-x{position:absolute;right:14px;top:14px;z-index:8;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.9);backdrop-filter:blur(8px);cursor:pointer;display:flex;align-items:center;justify-content:center;color:#4A5068;box-shadow:0 4px 14px -6px rgba(0,0,0,.25),0 0 0 1px rgba(14,18,40,.06);transition:transform .2s,background .2s;-webkit-tap-highlight-color:transparent}
  .dsi-x:hover{transform:rotate(90deg);background:#fff}
  .dsi-r{position:relative;background:radial-gradient(700px 500px at 85% 0%,#DCE8FF 0%,transparent 60%),radial-gradient(600px 500px at 0% 100%,#EEE6FF 0%,transparent 60%),#F4F6FC;padding:30px;display:flex;align-items:center;justify-content:center;min-width:0}
  .dsi-win{position:relative;width:100%;height:540px;border-radius:22px;background:#fff;box-shadow:0 40px 80px -40px rgba(20,30,90,.45),0 0 0 1px rgba(20,30,80,.07);overflow:hidden;display:flex;flex-direction:column}
  .dsi-chrome{height:44px;flex:none;display:flex;align-items:center;gap:8px;padding:0 16px;border-bottom:1px solid #EEF0F6;background:#FBFBFD}
  .dsi-chrome i{width:11px;height:11px;border-radius:50%}
  .dsi-chrome span{margin:0 auto;transform:translateX(-24px);display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#5A6078}
  .dsi-chrome img{width:18px;height:18px;border-radius:5px}
  .dsi-stage{position:relative;flex:1;overflow:hidden;min-height:0}
  .dsi-pane{position:absolute;inset:0;padding:22px;opacity:0;transform:translate3d(0,12px,0) scale(.985);transition:opacity .4s ease,transform .48s cubic-bezier(.2,1,.3,1);pointer-events:none;overflow-y:auto;-webkit-overflow-scrolling:touch}
  .dsi-pane.on{opacity:1;transform:translate3d(0,0,0) scale(1);pointer-events:auto}
  /* chat */
  .dsi-chat{display:flex;flex-direction:column;gap:12px}
  .dsi-bub{max-width:90%;padding:12px 15px;border-radius:18px;font-size:13.5px;line-height:1.5;opacity:0;transform:translate3d(0,10px,0);transition:all .4s cubic-bezier(.2,1,.3,1)}
  .dsi-bub.on{opacity:1;transform:translate3d(0,0,0)}
  .dsi-u{align-self:flex-end;background:#2F7BFF;color:#fff;border-bottom-right-radius:6px}
  .dsi-a{align-self:flex-start;background:#fff;border:1px solid #E6EAF4;border-bottom-left-radius:6px;box-shadow:0 14px 30px -20px rgba(20,30,80,.5)}
  .dsi-who{display:flex;align-items:center;gap:7px;font-size:11.5px;font-weight:800;color:#2F5BD6;margin-bottom:6px}.dsi-who img{width:18px;height:18px;border-radius:5px}
  .dsi-steps{margin:8px 0 0;padding:0;list-style:none;display:grid;gap:6px}
  .dsi-steps li{display:flex;gap:9px;opacity:0;transform:translate3d(-6px,0,0);transition:all .32s}
  .dsi-steps li.on{opacity:1;transform:translate3d(0,0,0)}
  .dsi-steps li>b{flex:none;width:20px;height:20px;border-radius:6px;background:#EEF3FF;color:#2F5BD6;font-size:11px;display:flex;align-items:center;justify-content:center}
  .dsi-ans{margin-top:10px;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:10px;background:#E9F8EF;color:#13804A;font-weight:800;font-size:13px;opacity:0;transition:opacity .35s}
  .dsi-ans.on{opacity:1}
  .dsi-mini{margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;opacity:0;transition:opacity .35s}.dsi-mini.on{opacity:1}
  .dsi-mini span{padding:6px 11px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid #E3E7F2;color:#3A3F55;background:#fff}
  .dsi-caret{display:inline-block;width:2px;height:14px;background:#fff;vertical-align:-2px;margin-left:1px;animation:dsiBlink .8s infinite}
  @keyframes dsiBlink{50%{opacity:0}}
  .dsi-typing{display:inline-flex;gap:4px}.dsi-typing i{width:6px;height:6px;border-radius:50%;background:#9AA6C8;animation:dsiDot 1s infinite}
  .dsi-typing i:nth-child(2){animation-delay:.15s}.dsi-typing i:nth-child(3){animation-delay:.3s}
  @keyframes dsiDot{0%,80%,100%{transform:translateY(0);opacity:.5}40%{transform:translateY(-4px);opacity:1}}
  /* video */
  .dsi-q{font-size:12.5px;color:#6B7189;line-height:1.4}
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
  .dsi-paper{position:relative;height:100%;min-height:280px;border-radius:14px;background:#FFFDF6;overflow:hidden;box-shadow:inset 0 0 0 1px #EFE8D2;
     background-image:linear-gradient(transparent 33px,#DCE7F7 33px,#DCE7F7 34px,transparent 34px);background-size:100% 34px;background-position:0 14px}
  .dsi-paper:before{content:"";position:absolute;left:48px;top:0;bottom:0;width:2px;background:#F2A0A0}
  .dsi-hw{font-family:"DSI Caveat","Caveat","Segoe Print","Bradley Hand",cursive;color:#1F2A5A}
  .dsi-nt{position:relative;padding:12px 20px 16px 64px;font-size:28px;line-height:34px}
  .dsi-ln{position:relative;font-size:23px;line-height:34px;clip-path:inset(0 100% 0 0);transition:clip-path .75s cubic-bezier(.4,0,.2,1)}
  .dsi-ln.on{clip-path:inset(0 0 0 0)}
  .dsi-mark{background:linear-gradient(transparent 55%,#FFE45C 55%,#FFE45C 90%,transparent 90%);background-size:0 100%;background-repeat:no-repeat;transition:background-size .7s ease .4s}
  .dsi-ln.on .dsi-mark{background-size:100% 100%}
  .dsi-red{color:#D2393F}
  .dsi-stick{position:absolute;right:22px;bottom:22px;width:190px;padding:14px 14px 16px;background:#FFF1A6;transform:rotate(3deg) scale(.6);opacity:0;box-shadow:0 14px 24px -14px rgba(0,0,0,.35);transition:all .5s cubic-bezier(.2,1.4,.3,1)}
  .dsi-stick.on{transform:rotate(3deg) scale(1);opacity:1}
  .dsi-stick small{display:block;font:800 10.5px Inter,system-ui;letter-spacing:.1em;color:#8A6B00;margin-bottom:4px}
  .dsi-venn{position:absolute;right:34px;top:66px;pointer-events:none}
  .dsi-venn circle{fill:none;stroke:#2F7BFF;stroke-width:3;stroke-dasharray:240;stroke-dashoffset:240;transition:stroke-dashoffset 1s ease}
  .dsi-venn.on circle{stroke-dashoffset:0}
  /* flashcards */
  .dsi-fc{position:relative;height:330px;margin-top:10px;perspective:1400px}
  .dsi-card{position:absolute;left:50%;top:0;width:86%;height:290px;margin-left:-43%;transform-style:preserve-3d;transition:transform .72s cubic-bezier(.3,1.25,.4,1),opacity .45s}
  .dsi-face{position:absolute;inset:0;border-radius:20px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;justify-content:center;padding:24px 26px;box-shadow:0 30px 60px -34px rgba(20,30,80,.6),0 0 0 1px rgba(20,30,80,.08)}
  .dsi-front{background:#fff}
  .dsi-back{background:linear-gradient(160deg,#2F7BFF,#5B5CFF);color:#fff;transform:rotateY(180deg)}
  .dsi-face small{font-size:10.5px;font-weight:800;letter-spacing:.12em;color:#8A90A8;margin-bottom:10px}
  .dsi-back small{color:rgba(255,255,255,.72)}
  .dsi-face b{font-size:20px;line-height:1.3;letter-spacing:-.02em}
  .dsi-face p{margin:10px 0 0;font-size:13.5px;line-height:1.48;opacity:.92}
  .dsi-rate{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
  .dsi-rate span{padding:9px 16px;border-radius:12px;font-size:12.5px;font-weight:800;background:#F3F5FB;color:#3A3F55;transition:all .2s}
  .dsi-rate span.hit{background:#22A35A;color:#fff;transform:scale(1.06)}
  .dsi-count{display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#6B7189;margin-bottom:4px}
  /* zipper + GPU transform-only flight */
  .dsi-zip{position:fixed;z-index:10000;pointer-events:none;overflow:visible}
  .dsi-orb{position:fixed;left:0;top:0;z-index:10001;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;will-change:transform,opacity;transform-origin:center center}
  .dsi-orb img{width:62%;height:62%;object-fit:contain;opacity:0}
  .dsi-spark{position:fixed;left:0;top:0;z-index:10000;pointer-events:none;border-radius:50%;background:radial-gradient(circle,#fff 0%,#8DBBFF 40%,rgba(47,123,255,0) 70%);will-change:transform,opacity}
  .dsi-landed{animation:dsiLand .8s cubic-bezier(.2,1.35,.3,1);position:relative;overflow:hidden}
  .dsi-landed:after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:50%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.85),transparent);animation:dsiShine .8s ease .08s forwards}
  @keyframes dsiShine{to{left:120%}}
  @keyframes dsiLand{0%{transform:scale(1)}24%{transform:scale(1.2)}52%{transform:scale(.94)}78%{transform:scale(1.04)}100%{transform:scale(1)}}
  .dsi-ring{position:fixed;z-index:10000;pointer-events:none;border-radius:999px;border:2.5px solid #2F7BFF;animation:dsiRing .95s cubic-bezier(.2,.8,.3,1) forwards}
  @keyframes dsiRing{from{opacity:.88;transform:scale(1)}to{opacity:0;transform:scale(1.75)}}
  .dsi-tip{position:fixed;z-index:10001;pointer-events:none;display:flex;align-items:center;gap:10px;padding:10px 14px 10px 10px;border-radius:14px;background:#0E1120;color:#fff;font:700 12.5px/1.3 Inter,system-ui,sans-serif;max-width:calc(100vw - 24px);opacity:0;transform:translate3d(0,-6px,0) scale(.96);transition:transform .38s cubic-bezier(.2,1.3,.3,1),opacity .3s ease;box-shadow:0 18px 40px -14px rgba(0,0,0,.55)}
  .dsi-tip img{width:22px;height:22px;border-radius:6px;flex:none}
  .dsi-tip:before{content:"";position:absolute;top:-6px;left:var(--ax,50%);margin-left:-6px;border:6px solid transparent;border-top:0;border-bottom-color:#0E1120}
  .dsi-tip.on{opacity:1;transform:translate3d(0,0,0) scale(1)}

  /* Tablet + Mobile Responsive (Live Demo stays visible on ALL phones!) */
  @media (max-width:900px){
    .dsi{width:min(680px,100%);max-height:calc(100dvh - 28px);border-radius:24px}
    .dsi-in{overflow-y:auto;-webkit-overflow-scrolling:touch}
    .dsi-grid{display:flex;flex-direction:column;min-height:auto;flex:none}
    .dsi-l{padding:18px 20px 12px}
    .dsi-badge{font-size:10px;padding:4px 11px 4px 4px;gap:7px}
    .dsi-badge img{width:20px;height:20px;border-radius:6px}
    .dsi-h{font-size:24px;margin-top:10px;line-height:1.1}
    .dsi-h br.dsi-br-m{display:none}
    .dsi-p{font-size:12.5px;margin-top:6px;line-height:1.45}
    .dsi-cta-d{display:none}
    .dsi-tabs{flex-direction:row;gap:8px;overflow-x:auto;margin:12px -20px 0;padding:2px 20px 6px;-webkit-overflow-scrolling:touch;scrollbar-width:none}
    .dsi-tabs::-webkit-scrollbar{display:none}
    .dsi-tab{flex:none;align-items:center;gap:7px;padding:8px 12px 10px;border-radius:999px;background:#F3F4F8;border:1px solid rgba(14,18,40,.06)}
    .dsi-tab.on{background:linear-gradient(180deg,#4A8EFF,#2F6BEF);border-color:transparent;color:#fff}
    .dsi-tab i{width:22px;height:22px;border-radius:6px;font-size:14px;background:transparent;box-shadow:none}
    .dsi-tab.on i{background:transparent;box-shadow:none;filter:none}
    .dsi-tab b{font-size:12px;margin-top:0;white-space:nowrap}
    .dsi-tab b .dsi-full{display:none}
    .dsi-tab b .dsi-short{display:inline}
    .dsi-tab.on b{color:#fff}
    .dsi-tab span{display:none !important}
    .dsi-tab .bar{left:12px;right:12px;bottom:4px;height:2px;background:rgba(255,255,255,.3)}
    .dsi-tab .bar u{background:#fff}

    .dsi-r{padding:12px 14px 14px;border-top:1px solid #E8ECF6;display:block}
    .dsi-win{height:auto;border-radius:16px;box-shadow:0 12px 32px -18px rgba(20,30,90,.35),0 0 0 1px rgba(20,30,80,.06)}
    .dsi-chrome{display:none}
    .dsi-stage{position:relative;min-height:270px}
    .dsi-pane{position:relative;display:none;inset:auto;padding:14px;transform:none}
    .dsi-pane.on{display:block;opacity:1;animation:dsiFadeUp .3s cubic-bezier(.2,1,.3,1)}
    @keyframes dsiFadeUp{from{opacity:0;transform:translate3d(0,8px,0)}to{opacity:1;transform:translate3d(0,0,0)}}

    .dsi-bub{max-width:95%;padding:10px 12px;font-size:12.5px;border-radius:15px}
    .dsi-steps{font-size:12px;gap:5px}
    .dsi-ans{font-size:12px;padding:6px 10px}
    .dsi-mini span{font-size:10.5px;padding:5px 9px}

    .dsi-q{font-size:11.5px}
    .dsi-player{margin-top:8px;border-radius:12px}
    .dsi-made{left:8px;top:8px;font-size:10px;padding:4px 8px 4px 4px}
    .dsi-made img{width:15px;height:15px}
    .dsi-ctrl{left:8px;right:8px;bottom:8px;padding:5px 8px;font-size:10px;border-radius:9px}
    .dsi-chips{margin-top:10px;gap:6px}
    .dsi-chips span{font-size:10.5px;padding:5px 9px}

    .dsi-paper{min-height:240px;background-size:100% 28px;background-image:linear-gradient(transparent 27px,#DCE7F7 27px,#DCE7F7 28px,transparent 28px);background-position:0 10px}
    .dsi-paper:before{left:30px}
    .dsi-nt{padding:10px 14px 62px 40px;font-size:20px;line-height:28px}
    .dsi-ln{font-size:17.5px !important;line-height:28px}
    .dsi-venn{display:none}
    .dsi-stick{right:10px;bottom:10px;width:150px;padding:8px 10px;font-size:14px}
    .dsi-stick span{font-size:16px !important}

    .dsi-fc{height:215px;margin-top:8px}
    .dsi-card{width:94%;margin-left:-47%;height:192px}
    .dsi-face{padding:16px 18px;border-radius:16px}
    .dsi-face b{font-size:16px}
    .dsi-face p{font-size:12px;margin-top:6px}
    .dsi-rate span{padding:7px 12px;font-size:11.5px;border-radius:10px}

    .dsi-cta-m{display:flex;gap:10px;padding:12px 16px max(12px,env(safe-area-inset-bottom));background:#fff;border-top:1px solid #EEF0F6;flex:none}
    .dsi-btn{padding:12px 18px;font-size:13.5px}
  }

  /* Native Bottom Sheet feel on Phones */
  @media (max-width:640px){
    .dsi-wrap{align-items:flex-end;padding:0}
    .dsi{width:100%;max-height:92dvh;border-radius:24px 24px 0 0;transform:translate3d(0,100%,0);transition:transform .42s cubic-bezier(.16,1,.3,1),opacity .25s ease}
    .dsi.on{transform:translate3d(0,0,0)}
    .dsi-handle{display:block}
    .dsi-x{right:12px;top:12px;width:34px;height:34px}
    .dsi-l{padding:8px 18px 10px}
    .dsi-h{font-size:21px}
    .dsi-tabs{margin:10px -18px 0;padding:2px 18px 4px}
    .dsi-r{padding:10px 12px 12px}
    .dsi-stage{min-height:250px}
  }

  @media (prefers-reduced-motion:reduce){
    .dsi,.dsi-bd,.dsi-pane,.dsi-bub,.dsi-ln,.dsi-card,.dsi-stick{transition-duration:.01ms !important;animation-duration:.01ms !important}
  }
  `;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  function css() {
    let s = document.getElementById('dsi-css');
    if (!s) {
      s = document.createElement('style');
      s.id = 'dsi-css';
      document.head.appendChild(s);
    }
    s.textContent = CSS;
    if (!document.getElementById('dsi-font')) {
      const l = document.createElement('link');
      l.id = 'dsi-font';
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap';
      document.head.appendChild(l);
    }
  }

  function isTargetVisible(el) {
    if (!el) return false;
    const tr = el.getBoundingClientRect();
    return tr.width > 0 && tr.height > 0 && tr.bottom > 0 && tr.top < window.innerHeight && tr.right > 0 && tr.left < window.innerWidth;
  }

  function open(opts = {}) {
    const o = Object.assign({ target: null, tryUrl: '#', videoUrl: '', onceKey: null, onTry: null, comingSoon: false }, opts);
    if (document.querySelector('.dsi-wrap')) return;
    if (o.onceKey) { try { if (localStorage.getItem(o.onceKey)) return; } catch (e) {} }
    css();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const bd = document.createElement('div'); bd.className = 'dsi-bd';
    const wrap = document.createElement('div'); wrap.className = 'dsi-wrap';
    const TABS = [
      ['💬', 'Ask any doubt', 'Ask Doubt', 'Type a question from any subject. Get a clear, step-by-step answer.', 6500],
      ['🎬', 'Explainer videos', 'Videos', 'Hard topic? Doubtster turns it into a short narrated video.', 9000],
      ['📝', 'Handwritten notes', 'Notes', 'Every answer becomes clean revision notes, ready to download.', 6500],
      ['🃏', 'Flashcards', 'Flashcards', 'Auto-made cards from your doubts, so it sticks before the exam.', 7000],
    ];
    const tryLabel = o.comingSoon ? 'Coming Soon ✨' : 'Try Doubtster free →';
    const laterLabel = o.comingSoon ? 'Got it' : 'Later';

    wrap.innerHTML = `
    <div class="dsi" role="dialog" aria-modal="true" aria-labelledby="dsi-title">
      <div class="dsi-handle" aria-hidden="true"></div>
      <button class="dsi-x" aria-label="Close"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="dsi-in"><div class="dsi-grid">
        <div class="dsi-l">
          <span class="dsi-badge"><img src="${ICON}" alt="">${o.comingSoon ? 'COMING SOON IN ITALOSTUDY' : 'NEW IN ITALOSTUDY'} · <b>DOUBTSTER</b></span>
          <h2 class="dsi-h" id="dsi-title">${o.comingSoon ? 'Your study buddy<br class="dsi-br-m"> is moving in soon.<br><em>Meet Doubtster.</em>' : 'Your study buddy<br class="dsi-br-m"> just moved in.<br><em>Meet Doubtster.</em>'}</h2>
          <p class="dsi-p">Ask anything from your CEnT-S prep and Doubtster explains it. Answers, videos, notes and flashcards, all inside ItaloStudy.</p>
          <div class="dsi-tabs">${TABS.map((t, i) => `<div class="dsi-tab" data-i="${i}"><i>${t[0]}</i><div><b><span class="dsi-full">${t[1]}</span><span class="dsi-short">${t[2]}</span></b><span>${t[3]}</span></div><div class="bar"><u></u></div></div>`).join('')}</div>
          <div class="dsi-cta dsi-cta-d"><button class="dsi-btn dsi-try">${tryLabel}</button><button class="dsi-btn dsi-later">${laterLabel}</button></div>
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
              <div class="dsi-player">${o.videoUrl ? `<video src="${o.videoUrl}" muted loop playsinline preload="metadata"></video>` : ''}
                <span class="dsi-made"><img src="${ICON}" alt="">Made by Doubtster</span>
                <div class="dsi-ctrl"><span>▶</span><div class="pr"><u></u></div><span class="tm">0:00</span></div></div>
              <div class="dsi-chips"><span>🎙 Narrated</span><span>✍️ Step-by-step</span><span>📐 Diagrams</span><span>⬇️ Save &amp; rewatch</span></div>
            </div>
            <div class="dsi-pane" data-p="2"><div class="dsi-paper">
              <div class="dsi-nt dsi-hw" id="dsi-notes">
                <div class="dsi-ln" style="font-size:31px">De Morgan's laws</div>
                <div class="dsi-ln">¬(p ∧ q) ≡ <span class="dsi-mark">¬p ∨ ¬q</span></div>
                <div class="dsi-ln">¬(p ∨ q) ≡ <span class="dsi-mark">¬p ∧ ¬q</span></div>
                <div class="dsi-ln">→ "not both" = "at least one false"</div>
                <div class="dsi-ln">→ "neither" = "both are false"</div>
                <div class="dsi-ln dsi-red">⚠ trap: ¬(p ∧ q) ≠ ¬p ∧ ¬q</div>
                <div class="dsi-ln">Tip: flip ∧ ↔ ∨ &amp; negate both</div>
              </div>
              <svg class="dsi-venn" width="140" height="96" viewBox="0 0 150 100"><circle cx="55" cy="50" r="38"/><circle cx="95" cy="50" r="38"/></svg>
              <div class="dsi-stick dsi-hw"><small>KEY IDEA</small><span style="font-size:21px;line-height:1.1">Negate it? Flip the connective!</span></div>
            </div></div>
            <div class="dsi-pane" data-p="3">
              <div class="dsi-count"><span>Logic · CEnT-S</span><span id="dsi-cn">Card 1 of 12</span></div>
              <div class="dsi-fc" id="dsi-fc"></div>
              <div class="dsi-rate"><span>Again</span><span>Hard</span><span id="dsi-good">Good</span><span>Easy</span></div>
            </div>
          </div>
        </div></div>
      </div></div>
      <div class="dsi-cta-m"><button class="dsi-btn dsi-try">${tryLabel}</button><button class="dsi-btn dsi-later">${laterLabel}</button></div>
    </div>`;

    document.body.appendChild(bd);
    document.body.appendChild(wrap);

    const card = wrap.querySelector('.dsi');
    const isCompact = window.innerWidth <= 900 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canHover = window.matchMedia && window.matchMedia('(hover: hover)').matches;

    requestAnimationFrame(() => requestAnimationFrame(() => { bd.classList.add('on'); card.classList.add('on'); }));

    let closed = false, run = 0, paused = false, timer = null;
    const tabs = [...wrap.querySelectorAll('.dsi-tab')], panes = [...wrap.querySelectorAll('.dsi-pane')];
    const vid = wrap.querySelector('video');

    const onEsc = (e) => {
      if (e.key === 'Escape') zipClose();
    };
    document.addEventListener('keydown', onEsc);

    const cleanupBody = () => {
      document.removeEventListener('keydown', onEsc);
      document.body.style.overflow = prevOverflow;
    };

    // ---------- panel scripts
    async function playAsk(id) {
      const q = wrap.querySelector('#dsi-q'), a = wrap.querySelector('#dsi-a'), ab = wrap.querySelector('#dsi-ab');
      q.classList.remove('on'); a.classList.remove('on'); ab.innerHTML = ''; q.textContent = '';
      const Q = 'If 3x − 7 = 11, what is x? Show steps please 🙏';
      await sleep(isCompact ? 180 : 320); if (id !== run) return; q.classList.add('on');
      const stepDelay = isCompact ? 14 : 24;
      for (let i = 1; i <= Q.length; i++) { if (id !== run) return; q.innerHTML = Q.slice(0, i) + '<span class="dsi-caret"></span>'; await sleep(stepDelay); }
      q.textContent = Q; await sleep(160); a.classList.add('on'); ab.innerHTML = '<span class="dsi-typing"><i></i><i></i><i></i></span>'; await sleep(isCompact ? 550 : 850); if (id !== run) return;
      ab.innerHTML = `Let's isolate <b>x</b> one move at a time:<ul class="dsi-steps">
        <li><b>1</b><span>Add 7 to both sides → <b>3x = 18</b></span></li>
        <li><b>2</b><span>Divide both sides by 3 → <b>x = 6</b></span></li>
        <li><b>3</b><span>Check: 3(6) − 7 = 11 ✓</span></li></ul>
        <div class="dsi-ans">✓ Final answer: x = 6</div>
        <div class="dsi-mini"><span>🎬 Video</span><span>📝 Notes</span><span>🃏 Flashcards</span></div>`;
      const lis = ab.querySelectorAll('li');
      for (const li of lis) { await sleep(isCompact ? 260 : 380); if (id !== run) return; li.classList.add('on'); }
      await sleep(240); if (id !== run) return; ab.querySelector('.dsi-ans').classList.add('on'); await sleep(220); ab.querySelector('.dsi-mini').classList.add('on');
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
      lines.forEach((l) => l.classList.remove('on'));
      if (v) v.classList.remove('on');
      if (st) st.classList.remove('on');
      for (const l of lines) { await sleep(isCompact ? 340 : 500); if (id !== run) return; l.classList.add('on'); if (l === lines[2] && v) v.classList.add('on'); }
      await sleep(240); if (id !== run) return; if (st) st.classList.add('on');
    }
    const CARDS = [
      ['Logic', 'What is the negation of "All students passed"?', 'At least one student did not pass.', '"Not all" ≠ "none". Only one counterexample is needed.'],
      ['Logic', 'p → q is false only when…', 'p is true and q is false.', 'A promise is only broken if the condition happens and the result doesn\'t.'],
      ['Data', 'Mean of 4, 8, 15, 16, 23?', '13.2', 'Sum is 66, divided by 5 values.'],
    ];
    async function playCards(id) {
      const fc = wrap.querySelector('#dsi-fc'), cn = wrap.querySelector('#dsi-cn'), good = wrap.querySelector('#dsi-good');
      fc.innerHTML = CARDS.map((c, i) => `<div class="dsi-card" style="z-index:${10 - i};transform:translateY(${i * (isCompact ? 9 : 14)}px) scale(${1 - i * .05});opacity:${i > 2 ? 0 : 1 - i * .25}">
        <div class="dsi-face dsi-front"><small>${c[0].toUpperCase()} · QUESTION</small><b>${c[1]}</b><p style="color:#8A90A8;font-size:12px">Tap to flip</p></div>
        <div class="dsi-face dsi-back"><small>ANSWER</small><b>${c[2]}</b><p>${c[3]}</p></div></div>`).join('');
      const cs = [...fc.querySelectorAll('.dsi-card')];
      for (let n = 0; n < 2; n++) {
        await sleep(isCompact ? 1100 : 1300); if (id !== run) return;
        cs[n].style.transform = 'rotateY(180deg)'; await sleep(isCompact ? 1400 : 1700); if (id !== run) return;
        good.classList.add('hit'); await sleep(240); good.classList.remove('hit');
        cs[n].style.transform = 'translateX(120%) rotate(14deg) rotateY(180deg)'; cs[n].style.opacity = 0;
        cs.slice(n + 1).forEach((c, j) => { c.style.transform = `translateY(${j * (isCompact ? 9 : 14)}px) scale(${1 - j * .05})`; c.style.opacity = 1 - j * .25; });
        cn.textContent = `Card ${n + 2} of 12`;
      }
    }
    function show(i) {
      if (closed) return; run++; const id = run; clearTimeout(timer);
      tabs.forEach((t, j) => { t.classList.toggle('on', j === i); const u = t.querySelector('u'); u.style.transition = 'none'; u.style.width = '0'; });
      if (isCompact && tabs[i].scrollIntoView) {
        try { tabs[i].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch {}
      }
      panes.forEach((p, j) => p.classList.toggle('on', j === i));
      if (vid && i !== 1) vid.pause();
      const u = tabs[i].querySelector('u'); void u.offsetWidth; u.style.transition = `width ${TABS[i][4]}ms linear`; u.style.width = '100%';
      [playAsk, playVideo, playNotes, playCards][i](id);
      const adv = () => { if (closed || id !== run) return; if (paused) { timer = setTimeout(adv, 500); return; } show((i + 1) % 4); };
      timer = setTimeout(adv, TABS[i][4]);
    }
    tabs.forEach((t, i) => (t.onclick = () => show(i)));
    setTimeout(() => show(0), isCompact ? 220 : 400);

    function remember() { if (o.onceKey) { try { localStorage.setItem(o.onceKey, '1'); } catch (e) {} } }

    // ---------- smooth GPU zipper close (no per-frame blur filter, transform-only orb flight!)
    async function zipClose() {
      if (closed) return;
      closed = true; run++; clearTimeout(timer); cancelAnimationFrame(vraf); remember(); cleanupBody();
      if (vid) vid.pause();

      if (reducedMotion) {
        bd.classList.remove('on');
        card.classList.remove('on');
        await sleep(180);
        wrap.remove(); bd.remove();
        return;
      }

      const r = card.getBoundingClientRect(); const W = r.width, H = r.height;
      const inner = card.querySelector('.dsi-in'); const xb = card.querySelector('.dsi-x');
      if (xb) { xb.style.transition = 'opacity .16s'; xb.style.opacity = '0'; }
      card.style.transition = 'none';
      inner.style.transform = 'scale(.985)';
      await sleep(isCompact ? 50 : 100);

      const NS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'dsi-zip');
      Object.assign(svg.style, { left: r.left + 'px', top: r.top + 'px', width: W + 'px', height: H + 'px' });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = `<defs>
        <linearGradient id="dsiMetal" x1="0" x2="1"><stop offset="0" stop-color="#8E96AE"/><stop offset=".45" stop-color="#F4F6FB"/><stop offset=".55" stop-color="#DDE2EE"/><stop offset="1" stop-color="#7C849C"/></linearGradient>
        <linearGradient id="dsiTab" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5A9BFF"/><stop offset="1" stop-color="#2F6BEF"/></linearGradient>
      </defs>
        <path id="zTapeL" fill="none" stroke="#1E2338" stroke-width="${isCompact ? 12 : 16}" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="zTapeR" fill="none" stroke="#1E2338" stroke-width="${isCompact ? 12 : 16}" stroke-linejoin="round" stroke-linecap="round"/>
        <path id="zTeethL" fill="none" stroke="url(#dsiMetal)" stroke-width="${isCompact ? 7 : 9}" stroke-dasharray="5 5"/>
        <path id="zTeethR" fill="none" stroke="url(#dsiMetal)" stroke-width="${isCompact ? 7 : 9}" stroke-dasharray="5 5" stroke-dashoffset="5"/>
        <g id="zSlider">
          <g id="zPull"><rect x="-8" y="9" width="16" height="38" rx="8" fill="url(#dsiTab)" stroke="#16204A" stroke-width="2"/><rect x="-3" y="29" width="6" height="12" rx="3" fill="#fff" opacity=".9"/><circle cx="0" cy="11" r="4.5" fill="#C9CFDF" stroke="#16204A" stroke-width="2"/></g>
          <path d="M -17 -16 Q -17 -22 -11 -22 L 11 -22 Q 17 -22 17 -16 L 13 12 Q 12 16 8 16 L -8 16 Q -12 16 -13 12 Z" fill="url(#dsiMetal)" stroke="#2A3150" stroke-width="2"/>
          <path d="M -9 -14 L 9 -14" stroke="#fff" stroke-width="2" opacity=".8" stroke-linecap="round"/>
        </g>`;
      document.body.appendChild(svg);
      const tL = svg.querySelector('#zTapeL'), tR = svg.querySelector('#zTapeR'), eL = svg.querySelector('#zTeethL'), eR = svg.querySelector('#zTeethR');
      const slider = svg.querySelector('#zSlider'), pullEl = svg.querySelector('#zPull');
      const T = isCompact ? 600 : 940;
      bd.style.transition = `opacity ${T}ms ease`; bd.classList.remove('on');
      const S = isCompact ? 13 : 16, cx = W / 2, V = Math.min(220, H * .4), t0 = performance.now();
      let swing = 0, sv = 0;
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
          eL.setAttribute('d', `M ${cx - 4} -4 L ${cx - 4} ${zy} L 0 ${vy}`);
          eR.setAttribute('d', `M ${cx + 4} -4 L ${cx + 4} ${zy} L ${W} ${vy}`);
          sv += (-swing * .12 - sv * .2) + Math.sin(now / 90) * .55 * (1 - e); swing += sv;
          slider.setAttribute('transform', `translate(${cx} ${zy})`);
          pullEl.setAttribute('transform', `rotate(${Math.max(-14, Math.min(14, swing))})`);
          inner.style.opacity = String(Math.max(0.25, 1 - e * 0.65));
          if (raw < 1) requestAnimationFrame(step); else res();
        })(t0);
      });

      const sx = r.left + cx, sy = r.top + H / 2;
      svg.remove(); wrap.remove();

      const tgt = o.target ? (typeof o.target === 'string' ? document.querySelector(o.target) : o.target) : null;
      if (!isTargetVisible(tgt)) {
        bd.remove();
        return;
      }

      const tr = tgt.getBoundingClientRect();
      const ex = tr.left + tr.width / 2, ey = tr.top + tr.height / 2;
      const ORB = 60;
      const endScale = Math.max(0.45, Math.min(0.75, Math.min(tr.width, tr.height) / ORB));

      const orb = document.createElement('div'); orb.className = 'dsi-orb';
      orb.innerHTML = `<img src="${ICON}" alt="">`;
      Object.assign(orb.style, {
        width: ORB + 'px',
        height: ORB + 'px',
        borderRadius: '18px',
        background: '#2F7BFF',
        boxShadow: '0 0 42px 6px rgba(47,123,255,.45)',
        transform: `translate3d(${sx - ORB / 2}px, ${sy - ORB / 2}px, 0) scale(0.4, ${Math.min(6, H / ORB)})`,
      });
      document.body.appendChild(orb);
      const img = orb.querySelector('img');
      await orb.animate([
        { transform: `translate3d(${sx - ORB / 2}px, ${sy - ORB / 2}px, 0) scale(0.4, ${Math.min(6, H / ORB)})` },
        { transform: `translate3d(${sx - ORB / 2}px, ${sy - ORB / 2}px, 0) scale(1, 1)` },
      ], { duration: isCompact ? 300 : 420, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished;
      img.animate([{ opacity: 0, transform: 'scale(.4) rotate(-25deg)' }, { opacity: 1, transform: 'scale(1) rotate(0)' }], { duration: 220, easing: 'cubic-bezier(.2,1.4,.3,1)', fill: 'forwards' });
      await sleep(isCompact ? 110 : 200);

      const mx = sx + (ex - sx) * .35, my = Math.min(sy, ey) - (isCompact ? 80 : 150);
      const N = isCompact ? 22 : 34, frames = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, u = 1 - t;
        const x = u * u * sx + 2 * u * t * mx + t * t * ex;
        const y = u * u * sy + 2 * u * t * my + t * t * ey;
        const sc = 1 + (endScale - 1) * Math.pow(t, 1.25);
        frames.push({ transform: `translate3d(${x - ORB / 2}px, ${y - ORB / 2}px, 0) scale(${sc}) rotate(${t * 360}deg)` });
      }
      const FT = isCompact ? 540 : 740;
      const fl = orb.animate(frames, { duration: FT, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' });
      const st = performance.now();
      const trail = setInterval(() => {
        const b = orb.getBoundingClientRect();
        const s = document.createElement('div'); s.className = 'dsi-spark';
        const z = (isCompact ? 7 : 10) + Math.random() * (isCompact ? 8 : 14);
        const px = b.left + b.width / 2 - z / 2, py = b.top + b.height / 2 - z / 2;
        Object.assign(s.style, { width: z + 'px', height: z + 'px', transform: `translate3d(${px}px, ${py}px, 0)` });
        document.body.appendChild(s);
        s.animate([
          { opacity: .88, transform: `translate3d(${px}px, ${py}px, 0) scale(1)` },
          { opacity: 0, transform: `translate3d(${px}px, ${py + 10}px, 0) scale(.2)` },
        ], { duration: 480, easing: 'ease-out', fill: 'forwards' }).finished.then(() => s.remove());
        if (performance.now() - st > FT - 50) clearInterval(trail);
      }, isCompact ? 72 : 34);

      bd.remove();
      await fl.finished;
      clearInterval(trail);
      orb.remove();

      if (isTargetVisible(tgt)) {
        tgt.classList.remove('dsi-landed'); void tgt.offsetWidth; tgt.classList.add('dsi-landed'); setTimeout(() => tgt.classList.remove('dsi-landed'), 950);
        for (let k = 0; k < 2; k++) setTimeout(() => {
          const ring = document.createElement('div'); ring.className = 'dsi-ring';
          Object.assign(ring.style, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px', borderRadius: getComputedStyle(tgt).borderRadius || '999px' });
          document.body.appendChild(ring); setTimeout(() => ring.remove(), 1000);
        }, k * 190);
        const burstCount = isCompact ? 6 : 10;
        for (let k = 0; k < burstCount; k++) {
          const s = document.createElement('div'); s.className = 'dsi-spark';
          const z = 7 + Math.random() * 6, a = (k / burstCount) * Math.PI * 2;
          const bx = ex - z / 2, by = ey - z / 2;
          Object.assign(s.style, { width: z + 'px', height: z + 'px', transform: `translate3d(${bx}px, ${by}px, 0)` });
          document.body.appendChild(s);
          s.animate([
            { transform: `translate3d(${bx}px, ${by}px, 0) scale(1)`, opacity: 1 },
            { transform: `translate3d(${bx + Math.cos(a) * 40}px, ${by + Math.sin(a) * 40}px, 0) scale(.3)`, opacity: 0 },
          ], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).finished.then(() => s.remove());
        }
        const tip = document.createElement('div'); tip.className = 'dsi-tip';
        tip.innerHTML = `<img src="${ICON}" alt=""><span>${o.comingSoon ? 'Doubtster is coming soon here!' : 'Doubtster lives here now. Tap anytime.'}</span>`;
        document.body.appendChild(tip);
        const tw = tip.offsetWidth, th = tip.offsetHeight;
        const lft = Math.max(12, Math.min(window.innerWidth - tw - 12, ex - tw / 2));
        const tp = Math.max(12, Math.min(window.innerHeight - th - 12, tr.top + tr.height + 12));
        tip.style.setProperty('--ax', Math.max(16, Math.min(tw - 16, ex - lft)) + 'px');
        Object.assign(tip.style, { left: lft + 'px', top: tp + 'px' });
        setTimeout(() => tip.classList.add('on'), 180);
        setTimeout(() => { tip.classList.remove('on'); setTimeout(() => tip.remove(), 380); }, 2900);
      }
    }

    if (canHover) {
      card.addEventListener('mouseenter', () => (paused = true));
      card.addEventListener('mouseleave', () => (paused = false));
    }
    wrap.querySelector('.dsi-x').onclick = zipClose;
    wrap.querySelectorAll('.dsi-later').forEach((btn) => (btn.onclick = zipClose));
    wrap.querySelectorAll('.dsi-try').forEach((btn) => {
      btn.onclick = () => {
        if (o.comingSoon) { zipClose(); return; }
        remember();
        if (o.onTry) o.onTry(); else location.href = o.tryUrl;
      };
    });
    bd.onclick = zipClose;
  }
  window.DoubtsterIntro = { open };
})();
