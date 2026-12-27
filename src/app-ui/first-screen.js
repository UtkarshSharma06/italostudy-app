/* Runs inside the app's index.html, before anything else has loaded. See src/app-ui/first.tsx. */
(function () {
  var first = document.getElementById('app-first');
  var show = '';
  try {
    var saved = Object.keys(localStorage);
    var known = saved.some(function (k) { return /^sb-.+-auth-token$/.test(k); }) || /(^|; )sb-[^=]+-auth-token/.test(document.cookie);
    var plain = /^\/(index\.html)?$/.test(location.pathname) && !location.search && /^#?\/?$/.test(location.hash);
    if (!known && plain) show = localStorage.getItem('italostudy_returning') ? 'login' : 'welcome';
    if (show && localStorage.getItem('theme') !== 'dark') document.documentElement.classList.remove('dark');
    if (show === 'welcome' && JSON.parse(localStorage.getItem('__GUEST_KEY__') || '{}').exam) first.querySelector('.au-wel-b').textContent = 'Carry on';
  } catch (e) { /* storage is blocked: the logo stays up as before */ }
  function start() {
    var css = document.getElementById('main-css');
    css.href = css.dataset.href;
    var s = document.createElement('script');
    s.type = 'module'; s.crossOrigin = ''; s.src = '__MAIN__';
    document.body.appendChild(s);
  }
  if (!show) { first.remove(); start(); return; }
  document.documentElement.classList.add('au-app');
  document.getElementById('app-sk').remove();
  Array.prototype.slice.call(first.children).forEach(function (el) { if (el.dataset.screen !== show) el.remove(); });
  first.hidden = false;
  (show === 'login' ? __LOGIN_FILES__ : __WELCOME_FILES__).forEach(function (href) {
    var l = document.createElement('link'); l.rel = 'modulepreload'; l.crossOrigin = ''; l.href = href; document.head.appendChild(l);
  });
  first.addEventListener('submit', function (e) { e.preventDefault(); });
  first.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button');
    if (!b) return;
    var form = document.getElementById(b.getAttribute('form') || '');
    if (form && !form.reportValidity()) { e.preventDefault(); return; }
    var all = Array.prototype.slice.call(first.querySelectorAll('button'));
    first.dataset.tap = all.indexOf(b);
    all.forEach(function (x) { x.style.opacity = x === b ? '.6' : ''; });
  });
  // The screen is drawn first, and only then does the phone start on the app's code.
  requestAnimationFrame(function () { requestAnimationFrame(function () { setTimeout(start); }); });
})();
