// Light script for every page: menus, cart badge and the login state in the header.
(function () {
  var header = document.querySelector('.site-header');
  if (!header) return;
  var nav = document.getElementById('main-nav');
  var btn = header.querySelector('.menu-btn');
  var megas = Array.prototype.slice.call(header.querySelectorAll('.has-mega'));
  var desktop = function () { return window.matchMedia('(min-width: 1081px)').matches; };

  function closeAll(except) {
    megas.forEach(function (m) {
      if (m !== except) { m.classList.remove('open'); m.querySelector('button').setAttribute('aria-expanded', 'false'); }
    });
  }
  megas.forEach(function (m) {
    var b = m.querySelector('button');
    var timer;
    b.addEventListener('click', function () {
      var open = !m.classList.contains('open');
      closeAll(m);
      m.classList.toggle('open', open);
      b.setAttribute('aria-expanded', String(open));
    });
    m.addEventListener('mouseenter', function () { if (!desktop()) return; clearTimeout(timer); closeAll(m); m.classList.add('open'); b.setAttribute('aria-expanded', 'true'); });
    m.addEventListener('mouseleave', function () { if (!desktop()) return; timer = setTimeout(function () { m.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); }, 160); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  document.addEventListener('click', function (e) { if (!header.contains(e.target)) closeAll(); });
  if (btn) btn.addEventListener('click', function () {
    var open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
  });

  // Cart badge
  try {
    var items = JSON.parse(localStorage.getItem('ep_cart_v1') || '[]');
    document.querySelectorAll('[data-cart-count]').forEach(function (el) { el.textContent = items.length; el.classList.toggle('hidden', !items.length); });
  } catch (e) {}

  // Logged in? Supabase keeps the session in localStorage.
  try {
    var a = JSON.parse(localStorage.getItem('ep-auth') || 'null');
    var signedIn = !!(a && a.user && a.user.email && !a.user.is_anonymous);
    var slot = document.querySelector('[data-auth-links]');
    if (signedIn && slot) slot.innerHTML = '<a href="/account/" class="btn secondary small">My account</a><a href="/shop/" class="btn small">Shop</a>';
  } catch (e) {}

  // Current section
  var path = location.pathname;
  document.querySelectorAll('.nav > a[href]').forEach(function (a) { if (path.indexOf(a.getAttribute('href')) === 0 && a.getAttribute('href') !== '/') a.classList.add('active'); });

  // Copy buttons used on freebies
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (!b) return;
    var t = document.getElementById(b.getAttribute('data-copy'));
    if (!t || !navigator.clipboard) return;
    navigator.clipboard.writeText(t.innerText.trim()).then(function () { var o = b.textContent; b.textContent = 'Copied'; setTimeout(function () { b.textContent = o; }, 1500); });
  });
  document.querySelectorAll('[data-print]').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });
})();

// Remember a rep's referral code (?ref=CODE) so the customer is linked when they sign up later
try {
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref && /^[A-Za-z0-9_-]{2,40}$/.test(ref)) localStorage.setItem('ep_ref', JSON.stringify({ code: ref.toUpperCase(), t: Date.now() }));
} catch (e) {}

// Homepage cashback calculator
(function () {
  var range = document.getElementById('cb-range');
  if (!range) return;
  var fmt = function (n) { return '$' + Math.round(n).toLocaleString('en-CA'); };
  var monthOut = document.getElementById('cb-month'), yearOut = document.getElementById('cb-year-out'),
      five = document.getElementById('cb-five'), meter = document.getElementById('cb-meter'), note = document.getElementById('cb-note');
  var chips = Array.prototype.slice.call(document.querySelectorAll('[data-cb]'));
  var shown = 0, raf;
  function animate(target) {
    cancelAnimationFrame(raf);
    var start = shown, t0 = performance.now();
    (function step(t) {
      var k = Math.min(1, (t - t0) / 350); shown = start + (target - start) * (1 - Math.pow(1 - k, 3));
      yearOut.textContent = fmt(shown);
      if (k < 1) raf = requestAnimationFrame(step);
    })(t0);
  }
  function update() {
    var m = Number(range.value), year = m * 12 * 0.02;
    monthOut.textContent = fmt(m);
    animate(year);
    five.textContent = fmt(year * 5);
    var pct = (m - range.min) / (range.max - range.min) * 100;
    range.style.setProperty('--fill', pct + '%');
    meter.style.width = Math.max(4, pct) + '%';
    note.textContent = year < 60 ? 'That covers a box of business cards every year, on us.'
      : year < 200 ? 'That pays for a sidewalk sign or a banner every year, from print you were buying anyway.'
      : year < 600 ? 'That funds a full neighbourhood mailer every year. Free.'
      : 'That is thousands of postcards a year, paid for by your own credit.';
    chips.forEach(function (c) { c.classList.toggle('on', Number(c.getAttribute('data-cb')) === m); });
  }
  range.addEventListener('input', update);
  chips.forEach(function (c) { c.addEventListener('click', function () { range.value = c.getAttribute('data-cb'); update(); }); });
  update();
})();

// Homepage welcome popup: once every few days, never for signed in customers
(function () {
  if (location.pathname !== '/') return;
  var KEY = 'ep_popup_seen';
  try {
    var au = JSON.parse(localStorage.getItem('ep-auth') || 'null'); if (au && au.user && au.user.email) return;
    var seen = Number(localStorage.getItem(KEY) || 0);
    if (Date.now() - seen < 3 * 864e5) return;
  } catch (e) { return; }
  var opened = false;
  function open() {
    if (opened) return; opened = true;
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    var wrap = document.createElement('div');
    wrap.className = 'rpg-pop';
    wrap.innerHTML =
      '<div class="rpg-pop-card" role="dialog" aria-modal="true" aria-labelledby="rpg-pop-h">' +
        '<button class="rpg-pop-x" type="button" aria-label="Close">&times;</button>' +
        '<div class="rpg-pop-top"><span class="rpg-pop-tag">Free account</span><div class="rpg-pop-two">2%</div><p>back on every order, as credit</p></div>' +
        '<div class="rpg-pop-body">' +
          '<h2 id="rpg-pop-h">Print that pays you back.</h2>' +
          '<p>Order as a guest anytime. With a free account, every order also earns <b>2% back</b> as credit toward the next one, plus free shipping anywhere in Ontario.</p>' +
          '<a class="btn block" href="/register/">Create my free account</a>' +
          '<button class="rpg-pop-later" type="button">Maybe later</button>' +
          '<p class="rpg-pop-fine">Takes 30 seconds. No card needed.</p>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('in'); });
    var close = function () { wrap.classList.remove('in'); setTimeout(function () { wrap.remove(); }, 250); document.removeEventListener('keydown', esc); };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    wrap.querySelector('.rpg-pop-x').addEventListener('click', close);
    wrap.querySelector('.rpg-pop-later').addEventListener('click', close);
    wrap.querySelector('.btn').focus();
  }
  setTimeout(open, 9000);
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY < 8) open(); });
  window.addEventListener('scroll', function onS() { if (window.scrollY > document.body.scrollHeight * 0.45) { window.removeEventListener('scroll', onS); open(); } }, { passive: true });
})();

// Floating chat assistant (answers from the Supabase api function)
(function () {
  if (/^\/(admin|rep)\//.test(location.pathname)) return;
  var KEY = 'ep_chat_v1';
  var msgs = [];
  var API = window.EP_API, ANON = window.EP_ANON;
  try { msgs = JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (e) {}
  var save = function () { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-20))); } catch (e) {} };
  var escH = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function fmt(t) {
    var links = [];
    // Markdown links [text](url) become safe placeholders first
    t = String(t).replace(/\[([^\]]{1,120})\]\((https?:\/\/[^\s)]+)\)/g, function (_, label, url) { links.push([label, url]); return '\u0000' + (links.length - 1) + '\u0000'; });
    var h = escH(t);
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    h = h.replace(/(https?:\/\/[^\s<)\u0000]+[^\s<).,\u0000])/g, function (u) { var label = u.replace(/^https?:\/\/(www\.)?everyprint\.ca/, '') || '/'; return '<a href="' + u + '">' + (label.length > 1 ? label : u) + '</a>'; });
    h = h.replace(/(^|\n)[-*] (.+)/g, '$1• $2');
    h = h.replace(/\u0000(\d+)\u0000/g, function (_, i) { var l = links[+i]; return /^https:\/\/(www\.)?everyprint\.ca\//.test(l[1]) ? '<a href="' + escH(l[1]) + '">' + escH(l[0]) + '</a>' : escH(l[0]); });
    return h.replace(/\n/g, '<br>');
  }
  var root = document.createElement('div');
  root.className = 'rpg-chat';
  root.innerHTML =
    '<button class="rpg-chat-fab" type="button" aria-label="Chat with us"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Questions?</span></button>' +
    '<div class="rpg-chat-panel" role="dialog" aria-label="Chat with EveryPrint" hidden>' +
      '<div class="rpg-chat-head"><div><b>EveryPrint</b><span>Ask about products, files or ordering</span></div><button type="button" class="rpg-chat-close" aria-label="Close chat">&times;</button></div>' +
      '<div class="rpg-chat-body" aria-live="polite"></div>' +
      '<div class="rpg-chat-chips"></div>' +
      '<form class="rpg-chat-form"><input type="text" maxlength="1000" placeholder="Type your question…" aria-label="Your message" autocomplete="off"><button type="submit" aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>' +
      '<p class="rpg-chat-foot">AI assistant. For orders and accounts email <a href="mailto:hello@everyprint.ca">hello@everyprint.ca</a></p>' +
    '</div>';
  document.body.appendChild(root);
  var fab = root.querySelector('.rpg-chat-fab'), panel = root.querySelector('.rpg-chat-panel'), body = root.querySelector('.rpg-chat-body'),
      form = root.querySelector('form'), input = form.querySelector('input'), chips = root.querySelector('.rpg-chat-chips');
  var CHIPS = ['What should I order for a trade show?', 'How do I set up my file in Canva?', 'Which business card is best?', 'Do I need an account to order?'];
  function draw() {
    var html = '<div class="m bot">Hi! I can help you pick the right print, set up your files or answer questions about ordering. What are you working on?</div>';
    msgs.forEach(function (m) { html += '<div class="m ' + (m.role === 'user' ? 'me' : 'bot') + '">' + (m.role === 'user' ? escH(m.content) : fmt(m.content)) + '</div>'; });
    if (root.classList.contains('busy')) html += '<div class="m bot typing"><i></i><i></i><i></i></div>';
    body.innerHTML = html;
    body.scrollTop = body.scrollHeight;
    chips.innerHTML = msgs.length ? '' : CHIPS.map(function (c) { return '<button type="button">' + escH(c) + '</button>'; }).join('');
  }
  function open() { panel.hidden = false; root.classList.add('open'); draw(); setTimeout(function () { input.focus(); }, 50); }
  function close() { panel.hidden = true; root.classList.remove('open'); }
  fab.addEventListener('click', function () { panel.hidden ? open() : close(); });
  root.querySelector('.rpg-chat-close').addEventListener('click', close);
  chips.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) send(b.textContent); });
  form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
  function send(text) {
    text = String(text || '').trim();
    if (!text || root.classList.contains('busy')) return;
    input.value = '';
    msgs.push({ role: 'user', content: text });
    root.classList.add('busy'); save(); draw();
    fetch([API, 'chat'].join('/'), { method: 'POST', headers: { 'content-type': 'application/json', apikey: ANON, authorization: 'Bearer ' + ANON }, body: JSON.stringify({ messages: msgs.slice(-12), page: location.pathname }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { msgs.push({ role: 'assistant', content: d.reply || d.error || 'Sorry, something went wrong. Please email hello@everyprint.ca.' }); })
      .catch(function () { msgs.push({ role: 'assistant', content: 'Sorry, I could not connect. Please email hello@everyprint.ca.' }); })
      .then(function () { root.classList.remove('busy'); save(); draw(); });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  window.rpgOpenChat = open;
})();

// Forms (contact, business pricing, newsletter) post to the Supabase api function, then show a thank you page.
(function () {
  var forms = document.querySelectorAll('form[data-form]');
  forms.forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = f.querySelector('button[type="submit"]');
      var data = { form: f.getAttribute('data-form'), page: location.pathname };
      new FormData(f).forEach(function (v, k) { data[k] = String(v); });
      if (btn) { btn.disabled = true; btn.setAttribute('data-label', btn.textContent); btn.textContent = 'Sending…'; }
      fetch([window.EP_API, 'contact'].join('/'), { method: 'POST', headers: { 'content-type': 'application/json', apikey: window.EP_ANON, authorization: 'Bearer ' + window.EP_ANON }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Could not send'); }); })
        .then(function () { location.href = '/thanks/'; })
        .catch(function (err) {
          var m = f.querySelector('.form-msg');
          if (!m) { m = document.createElement('div'); m.className = 'form-msg'; f.appendChild(m); }
          m.innerHTML = '<div class="notice bad" style="margin-top:10px">' + String(err.message).replace(/</g, '&lt;') + ' Or email hello@everyprint.ca.</div>';
          if (btn) { btn.disabled = false; btn.textContent = btn.getAttribute('data-label'); }
        });
    });
  });
})();

// Rep referral links (?ref=CODE) are remembered so the order is credited to that rep
(function () {
  try {
    var r = new URLSearchParams(location.search).get('ref');
    if (r && /^[A-Za-z0-9_-]{2,32}$/.test(r)) localStorage.setItem('ep_ref', JSON.stringify({ code: r.toUpperCase(), t: Date.now() }));
  } catch (e) {}
})();

// Hero video: plays muted on loop, respects reduced motion, has a pause button
(function () {
  var v = document.querySelector('.vhero video');
  if (!v) return;
  var btn = document.querySelector('.vhero-pause');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-motion');
  var saveData = navigator.connection && navigator.connection.saveData;
  if (reduce || saveData) { v.removeAttribute('autoplay'); v.pause(); if (btn) btn.hidden = true; return; }
  var mobile = window.matchMedia('(max-width: 760px)').matches;
  v.querySelectorAll('source').forEach(function (s) { var src = mobile ? s.dataset.mobile : s.dataset.src; if (src) s.src = src; });
  v.load();
  var p = v.play(); if (p && p.catch) p.catch(function () {});
  if (btn) btn.addEventListener('click', function () {
    if (v.paused) { v.play(); btn.setAttribute('aria-label', 'Pause background video'); btn.innerHTML = '&#10074;&#10074;'; }
    else { v.pause(); btn.setAttribute('aria-label', 'Play background video'); btn.innerHTML = '&#9654;'; }
  });
})();

// Accessibility widget: text size, contrast, link underline, readable font, spacing, motion, cursor
(function () {
  var root = document.documentElement, box = document.querySelector('[data-a11y]');
  var KEY = 'ep_a11y';
  var st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  function apply() {
    ['contrast', 'links', 'readable', 'spacing', 'motion', 'cursor'].forEach(function (k) { root.classList.toggle('a11y-' + k, !!st[k]); });
    var size = st.size || 0;
    root.style.fontSize = size ? (100 + size * 10) + '%' : '';
    document.body && (document.body.style.fontSize = size ? 'calc(16.5px * ' + (1 + size * 0.1) + ')' : '');
    if (box) {
      box.querySelectorAll('[data-a11y-toggle]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!st[b.dataset.a11yToggle])); });
      var out = box.querySelector('[data-a11y-size-out]'); if (out) out.textContent = (100 + size * 10) + '%';
    }
    if (st.motion) document.querySelectorAll('video').forEach(function (v) { v.pause(); });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} apply(); }
  apply();
  if (!box) return;
  var btn = box.querySelector('.a11y-btn'), panel = box.querySelector('.a11y-panel');
  function open(o) { panel.hidden = !o; btn.setAttribute('aria-expanded', String(o)); if (o) { var f = panel.querySelector('button'); f && f.focus(); } else btn.focus(); }
  btn.addEventListener('click', function () { open(panel.hidden); });
  box.querySelector('.a11y-close').addEventListener('click', function () { open(false); });
  panel.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });
  box.querySelectorAll('[data-a11y-toggle]').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.a11yToggle; st[k] = !st[k]; save(); }); });
  box.querySelectorAll('[data-a11y-size]').forEach(function (b) { b.addEventListener('click', function () { st.size = Math.max(-1, Math.min(4, (st.size || 0) + Number(b.dataset.a11ySize))); save(); }); });
  box.querySelector('[data-a11y-reset]').addEventListener('click', function () { st = {}; save(); });
})();
