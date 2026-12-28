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

// ---------- Send us a message: a short step by step wizard (modal, or inline on /contact/) ----------
(function () {
  var API = window.EP_API, ANON = window.EP_ANON;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var TOPICS = [
    ['quote', 'Get a quote', 'Custom sizes, big runs or something special'],
    ['order', 'Help with an order', 'An order you already placed'],
    ['file', 'File or design help', 'Setting up artwork, bleed or Canva'],
    ['business', 'Business or team pricing', 'Rates for your company or office'],
    ['choose', 'Help choosing a product', 'Not sure what to print'],
    ['other', 'Something else', 'Anything at all'],
  ];
  function mount(host, opts) {
    opts = opts || {};
    var st = { step: 1, topic: null, d: {} };
    function bar() { return '<div class="mw-bar" aria-hidden="true"><i style="width:' + (st.step / 3 * 100) + '%"></i></div><p class="mw-step">Step ' + Math.min(st.step, 3) + ' of 3</p>'; }
    function draw() {
      var h = '';
      if (st.step === 1) {
        h = bar() + '<h3 class="mw-h" tabindex="-1">What can we help with?</h3><div class="mw-opts">' + TOPICS.map(function (t) { return '<button type="button" data-topic="' + t[0] + '"' + (st.topic === t[0] ? ' aria-pressed="true"' : ' aria-pressed="false"') + '><b>' + esc(t[1]) + '</b><span>' + esc(t[2]) + '</span></button>'; }).join('') + '</div>';
      } else if (st.step === 2) {
        var quote = st.topic === 'quote' || st.topic === 'choose' || st.topic === 'business';
        h = bar() + '<h3 class="mw-h" tabindex="-1">Tell us a little more</h3><div class="mw-fields">' +
          (st.topic === 'order' ? '<label>Order number <input name="product" value="' + esc(st.d.product) + '" placeholder="For example 1042"></label>' : '') +
          (quote ? '<label>What do you need printed? <input name="product" value="' + esc(st.d.product) + '" placeholder="For example 24 x 36 coroplast signs"></label><div class="mw-row"><label>How many? <input name="quantity" value="' + esc(st.d.quantity) + '" inputmode="numeric" placeholder="For example 50"></label><label>Needed by <input name="deadline" type="date" value="' + esc(st.d.deadline) + '"></label></div>' : '') +
          '<label>Your message <textarea name="message" rows="4" required placeholder="Sizes, finishes, questions, anything that helps">' + esc(st.d.message) + '</textarea></label></div>' +
          '<div class="mw-nav"><button type="button" class="btn secondary small" data-back>Back</button><button type="button" class="btn small" data-next>Next</button></div>';
      } else if (st.step === 3) {
        h = bar() + '<h3 class="mw-h" tabindex="-1">How do we reach you?</h3><div class="mw-fields"><p class="hp" aria-hidden="true"><label>Leave this empty <input name="website_url" tabindex="-1" autocomplete="off"></label></p>' +
          '<div class="mw-row"><label>Name <input name="name" autocomplete="name" required value="' + esc(st.d.name) + '"></label><label>Company <span class="muted">(optional)</span> <input name="company_name" autocomplete="organization" value="' + esc(st.d.company_name) + '"></label></div>' +
          '<div class="mw-row"><label>Email <input name="email" type="email" autocomplete="email" required value="' + esc(st.d.email) + '"></label><label>Phone <span class="muted">(optional)</span> <input name="phone" type="tel" autocomplete="tel" value="' + esc(st.d.phone) + '"></label></div>' +
          '<fieldset class="mw-pref"><legend>Best way to reach you</legend>' + ['Email', 'Phone call'].map(function (x) { return '<label><input type="radio" name="contact_pref" value="' + x + '"' + ((st.d.contact_pref || 'Email') === x ? ' checked' : '') + '> ' + x + '</label>'; }).join('') + '</fieldset></div>' +
          '<div class="mw-msg" role="status" aria-live="polite"></div><div class="mw-nav"><button type="button" class="btn secondary small" data-back>Back</button><button type="button" class="btn small" data-send>Send message</button></div>';
      } else {
        h = '<div class="mw-done"><div class="mw-check" aria-hidden="true">&#10003;</div><h3 class="mw-h" tabindex="-1">Thanks, ' + esc((st.d.name || '').split(' ')[0] || 'we have it') + '!</h3><p>We have your message and a real person will reply within one business day, usually much sooner. Need it faster? Call <a href="tel:+15483258998">(548) 325-8998</a>, answered 24/7.</p>' + (opts.onClose ? '<button type="button" class="btn small" data-close>Close</button>' : '') + '</div>';
      }
      host.innerHTML = h;
      var hd = host.querySelector('.mw-h'); if (hd && st.touched) hd.focus();
    }
    function collect() { host.querySelectorAll('input,textarea').forEach(function (el) { if (el.type === 'radio') { if (el.checked) st.d[el.name] = el.value; } else st.d[el.name] = el.value; }); }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; st.touched = true;
      if (b.dataset.topic) { st.topic = b.dataset.topic; st.step = 2; draw(); }
      else if (b.hasAttribute('data-back')) { collect(); st.step--; draw(); }
      else if (b.hasAttribute('data-next')) { collect(); if (!String(st.d.message || '').trim()) { var t = host.querySelector('textarea'); t.focus(); t.setAttribute('aria-invalid', 'true'); return; } st.step = 3; draw(); }
      else if (b.hasAttribute('data-close')) { opts.onClose && opts.onClose(); }
      else if (b.hasAttribute('data-send')) {
        collect();
        var msg = host.querySelector('.mw-msg');
        if (!st.d.name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(st.d.email || '')) { msg.innerHTML = '<div class="notice warn">Please add your name and a valid email.</div>'; return; }
        b.disabled = true; b.textContent = 'Sending…';
        var topic = (TOPICS.filter(function (t) { return t[0] === st.topic; })[0] || [0, 'Message'])[1];
        var payload = Object.assign({ form: opts.form || 'wizard', topic: topic, page: location.pathname }, st.d);
        if (opts.extra) payload.message = (payload.message || '') + opts.extra();
        fetch([API, 'contact'].join('/'), { method: 'POST', headers: { 'content-type': 'application/json', apikey: ANON, authorization: 'Bearer ' + ANON }, body: JSON.stringify(payload) })
          .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'Could not send'); }); })
          .then(function () { if (window.gtag) gtag('event', 'generate_lead', { form_name: payload.form }); st.step = 4; draw(); })
          .catch(function (err) { b.disabled = false; b.textContent = 'Send message'; msg.innerHTML = '<div class="notice bad">' + esc(err.message) + ' You can also email hello@everyprint.ca or call (548) 325-8998.</div>'; });
      }
    });
    draw();
    return { reset: function () { st = { step: 1, topic: null, d: {} }; draw(); } };
  }
  window.epMountMessageWizard = mount;
  // Inline wizard on any page that has a #message-wizard box
  var inline = document.getElementById('message-wizard'); if (inline) mount(inline);
  // Modal wizard for any [data-message-wizard] link or button
  var modal;
  function openModal() {
    if (!modal) {
      modal = document.createElement('div'); modal.className = 'mw-modal'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Send us a message');
      modal.innerHTML = '<div class="mw-card"><button type="button" class="mw-x" aria-label="Close">&times;</button><p class="kicker" style="margin:0 0 4px">Send us a message</p><div class="mw-host"></div></div>';
      document.body.appendChild(modal);
      var api = mount(modal.querySelector('.mw-host'), { onClose: close });
      modal.addEventListener('click', function (e) { if (e.target === modal || e.target.closest('.mw-x')) close(); });
      modal.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
      modal._api = api;
    }
    modal.hidden = false; document.documentElement.classList.add('mw-lock');
    setTimeout(function () { var f = modal.querySelector('button[data-topic], input, textarea'); f && f.focus(); }, 30);
  }
  function close() { if (modal) { modal.hidden = true; document.documentElement.classList.remove('mw-lock'); } }
  window.epOpenMessageWizard = openModal;
  document.addEventListener('click', function (e) { var t = e.target.closest('[data-message-wizard]'); if (t) { e.preventDefault(); openModal(); } });
})();

// ---------- EveryPrint assistant (Zoe) ----------
(function () {
  if (/^\/(everyprint\/)?(admin|rep)\//.test(location.pathname)) return;
  var KEY = 'ep_chat_v2', TTL = 24 * 3600e3;
  var API = window.EP_API, ANON = window.EP_ANON;
  var msgs = [];
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && Date.now() - saved.t < TTL) msgs = saved.m || []; } catch (e) {}
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), m: msgs.slice(-30) })); } catch (e) {} };
  var escH = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function fmt(t) {
    var links = [];
    t = String(t).replace(/\[([^\]]{1,120})\]\((https?:\/\/[^\s)]+)\)/g, function (_, label, url) { links.push([label, url]); return '\u0000' + (links.length - 1) + '\u0000'; });
    var h = escH(t);
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    h = h.replace(/(https?:\/\/[^\s<)\u0000]+[^\s<).,\u0000])/g, function (u) {
      var local = /^https?:\/\/(www\.)?everyprint\.ca/.test(u);
      var href = local && location.hostname.indexOf('github.io') > -1 ? u.replace(/^https?:\/\/(www\.)?everyprint\.ca/, '/everyprint') : u;
      var label = local ? (u.replace(/^https?:\/\/(www\.)?everyprint\.ca/, '') || '/') : u;
      return '<a href="' + href + '"' + (local ? '' : ' target="_blank" rel="noopener"') + '>' + label + '</a>';
    });
    h = h.replace(/(^|\n)[-*] (.+)/g, '$1• $2');
    h = h.replace(/\u0000(\d+)\u0000/g, function (_, i) { var l = links[+i]; return /^https:\/\/(www\.)?everyprint\.ca\//.test(l[1]) ? '<a href="' + escH(l[1]) + '">' + escH(l[0]) + '</a>' : escH(l[0]); });
    return h.replace(/\n/g, '<br>');
  }
  var ICON_CHAT = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var LOGO = '<img src="/assets/ep-mark.svg" alt="" width="26" height="26">';
  var root = document.createElement('div');
  root.className = 'rpg-chat';
  root.innerHTML =
    '<div class="zoe-tease" hidden><button type="button" class="zoe-tease-x" aria-label="Dismiss">&times;</button><button type="button" class="zoe-tease-msg"><span class="zoe-av">' + LOGO + '</span><span><b>Hey, it’s Zoe from EveryPrint 👋</b><span>Need a hand with sizes, prices or your file?</span></span></button></div>' +
    '<button class="rpg-chat-fab" type="button" aria-label="Chat with Zoe, our AI assistant" aria-expanded="false"><span class="zoe-av">' + LOGO + '</span><span class="lbl">Chat with Zoe</span></button>' +
    '<div class="rpg-chat-panel" role="dialog" aria-label="Chat with Zoe, the EveryPrint AI assistant" hidden>' +
      '<div class="rpg-chat-head"><div class="who"><span class="zoe-av big" aria-hidden="true">' + LOGO + '</span><div><b>Zoe</b><span><i class="dot" aria-hidden="true"></i> EveryPrint AI Assistant</span></div></div><div class="acts"><button type="button" class="rpg-chat-reset" aria-label="Start a new conversation" title="New conversation">&#8635;</button><button type="button" class="rpg-chat-close" aria-label="Close chat">&times;</button></div></div>' +
      '<div class="rpg-chat-quick"><a href="tel:+15483258998">Call 24/7</a><button type="button" data-wiz>Message us</button><a href="/help-me-choose/">Help me choose</a></div>' +
      '<div class="rpg-chat-body" aria-live="polite"></div>' +
      '<div class="rpg-chat-wiz" hidden></div>' +
      '<div class="rpg-chat-chips"></div>' +
      '<form class="rpg-chat-form"><label class="sr-only" for="ep-chat-in">Your message</label><textarea id="ep-chat-in" rows="1" maxlength="1500" placeholder="Ask Zoe anything…" autocomplete="off" enterkeyhint="send"></textarea><button type="submit" aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form>' +
      '<p class="rpg-chat-foot"><span>AI can make mistakes. A real person checks every order.</span></p>' +
    '</div>';
  document.body.appendChild(root);
  var fab = root.querySelector('.rpg-chat-fab'), panel = root.querySelector('.rpg-chat-panel'), body = root.querySelector('.rpg-chat-body'),
      form = root.querySelector('form'), input = form.querySelector('textarea'), chips = root.querySelector('.rpg-chat-chips'), wizBox = root.querySelector('.rpg-chat-wiz');
  var START = ['Which business card is best?', 'I need a custom size', 'Can you design it for me?'];
  var AFTER = ['Get a quote', 'Talk to a person', 'Help me choose'];
  function greeting() {
    var p = location.pathname;
    if (/\/shop\/product\//.test(p)) return 'Hey, it’s Zoe from EveryPrint! Questions about this product? I can help with sizes, stocks, quantities, custom sizes and file setup.';
    if (/\/print\//.test(p)) return 'Hey, it’s Zoe from EveryPrint! I can help you pick the right option here, explain stocks and finishes, or set up your file.';
    if (/\/(cart|checkout)\//.test(p)) return 'Hey, it’s Zoe from EveryPrint! Need a hand with checkout, shipping or taxes? Ask away.';
    return 'Hey, it’s Zoe from EveryPrint! 👋 I can help you pick the right print, price a custom size, set up your file or get a free design started. What are you working on?';
  }
  function draw() {
    var html = '<div class="m bot">' + escH(greeting()) + '</div>';
    msgs.forEach(function (m) { html += '<div class="m ' + (m.role === 'user' ? 'me' : 'bot') + (m.err ? ' err' : '') + '">' + (m.role === 'user' ? escH(m.content) : fmt(m.content)) + (m.err ? '<button type="button" class="retry" data-retry>Try again</button>' : '') + '</div>'; });
    if (root.classList.contains('busy')) html += '<div class="m bot typing" aria-label="Zoe is typing"><i></i><i></i><i></i></div>';
    body.innerHTML = html;
    body.scrollTop = body.scrollHeight;
    var list = root.classList.contains('busy') ? [] : (msgs.length ? AFTER : START);
    chips.innerHTML = list.map(function (c) { return '<button type="button">' + escH(c) + '</button>'; }).join('');
  }
  var mq = window.matchMedia('(max-width: 560px)'), fine = window.matchMedia('(pointer: fine)');
  var tease = root.querySelector('.zoe-tease');
  function hideTease(forever) { tease.hidden = true; if (forever) try { sessionStorage.setItem('ep_zoe_tease', '1'); } catch (e) {} }
  // Keep the sheet above the on screen keyboard on phones
  function fitViewport() {
    if (panel.hidden || !mq.matches || !window.visualViewport) { panel.style.height = ''; panel.style.top = ''; return; }
    var vv = window.visualViewport;
    panel.style.top = vv.offsetTop + 'px';
    panel.style.height = vv.height + 'px';
    body.scrollTop = body.scrollHeight;
  }
  if (window.visualViewport) { window.visualViewport.addEventListener('resize', fitViewport); window.visualViewport.addEventListener('scroll', fitViewport); }
  function open() {
    hideTease(true);
    panel.hidden = false; root.classList.add('open'); fab.setAttribute('aria-expanded', 'true');
    if (mq.matches) document.documentElement.classList.add('zoe-lock');
    draw(); fitViewport();
    if (fine.matches) setTimeout(function () { input.focus(); }, 50); // phones: no surprise keyboard
  }
  function close() {
    input.blur(); panel.hidden = true; root.classList.remove('open'); fab.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('zoe-lock'); panel.style.height = ''; panel.style.top = '';
    fab.focus({ preventScroll: true });
  }
  input.addEventListener('focus', function () { setTimeout(fitViewport, 250); });
  tease.querySelector('.zoe-tease-msg').addEventListener('click', function () { open(); });
  tease.querySelector('.zoe-tease-x').addEventListener('click', function () { hideTease(true); });
  try {
    var seen = sessionStorage.getItem('ep_zoe_tease');
    var calm = /\/(cart|checkout|account|login|register|reset|success)\//.test(location.pathname);
    if (!seen && !calm && !msgs.length) setTimeout(function () { if (panel.hidden) { tease.hidden = false; setTimeout(function () { hideTease(false); }, 14000); } }, 3500);
  } catch (e) {}
  function showWizard(on) {
    wizBox.hidden = !on; body.hidden = on; chips.hidden = on; form.hidden = on;
    if (on) {
      wizBox.innerHTML = '<button type="button" class="linkish" data-chatback>&larr; Back to chat</button><div class="mw-host"></div>';
      window.epMountMessageWizard(wizBox.querySelector('.mw-host'), { form: 'chat', onClose: function () { showWizard(false); }, extra: function () {
        var t = msgs.slice(-10).map(function (m) { return (m.role === 'user' ? 'Visitor: ' : 'Assistant: ') + m.content; }).join('\n');
        return t ? '\n\nChat so far:\n' + t : '';
      } });
    }
  }
  fab.addEventListener('click', function () { panel.hidden ? open() : close(); });
  root.querySelector('.rpg-chat-close').addEventListener('click', close);
  root.querySelector('.rpg-chat-reset').addEventListener('click', function () { msgs = []; save(); showWizard(false); draw(); input.focus(); });
  root.querySelector('[data-wiz]').addEventListener('click', function () { showWizard(true); });
  wizBox.addEventListener('click', function (e) { if (e.target.closest('[data-chatback]')) showWizard(false); });
  chips.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var t = b.textContent;
    if (t === 'Talk to a person' || t === 'Get a quote') return showWizard(true);
    if (t === 'Help me choose') { location.href = '/help-me-choose/'; return; }
    send(t);
  });
  body.addEventListener('click', function (e) { if (e.target.closest('[data-retry]')) { var last = msgs.pop(); if (last && last.err) { var u = msgs.pop(); if (u) send(u.content); } } });
  form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value); });
  input.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } });
  input.addEventListener('input', function () { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
  function send(text) {
    text = String(text || '').trim();
    if (!text || root.classList.contains('busy')) return;
    input.value = ''; input.style.height = 'auto';
    msgs.push({ role: 'user', content: text });
    root.classList.add('busy'); save(); draw();
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { ctl && ctl.abort(); }, 30000);
    var history = msgs.filter(function (m) { return !m.err; }).slice(-12).map(function (m) { return { role: m.role, content: m.content }; });
    fetch([API, 'chat'].join('/'), { method: 'POST', signal: ctl ? ctl.signal : undefined, headers: { 'content-type': 'application/json', apikey: ANON, authorization: 'Bearer ' + ANON }, body: JSON.stringify({ messages: history, page: location.pathname }) })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d.reply) msgs.push({ role: 'assistant', content: d.reply }); else throw new Error(d.error || 'no reply'); })
      .catch(function () { msgs.push({ role: 'assistant', err: true, content: navigator.onLine === false ? 'You seem to be offline. Check your connection and try again.' : 'Sorry, I could not answer just now. Try again, call (548) 325-8998 any time, or tap Send us a message.' }); })
      .then(function () { clearTimeout(timer); root.classList.remove('busy'); save(); draw(); });
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  window.rpgOpenChat = open;
  window.epOpenChat = open;
  document.addEventListener('click', function (e) { if (e.target.closest('[data-open-chat]')) { e.preventDefault(); open(); } });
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
        .then(function () { if (window.gtag) gtag('event', data.form === 'tips' ? 'sign_up' : 'generate_lead', { form_name: data.form }); setTimeout(function () { location.href = '/thanks/'; }, 150); })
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

// A partner that sent the visitor (?via=houseola) is remembered for 30 days, so the order can say where it came from
(function () {
  try {
    var q = new URLSearchParams(location.search), v = (q.get('via') || q.get('utm_source') || '').toLowerCase();
    if (v === 'houseola') localStorage.setItem('ep_via', JSON.stringify({ via: v, t: Date.now() }));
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

// Rotating hero headline (pauses for reduced motion, when the tab is hidden, and when the visitor hovers it)
(function () {
  var box = document.querySelector('.rotator'); if (!box) return;
  var items = box.querySelectorAll('.rot'); if (items.length < 2) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var i = 0, paused = false;
  box.parentNode.addEventListener('mouseenter', function () { paused = true; });
  box.parentNode.addEventListener('mouseleave', function () { paused = false; });
  setInterval(function () {
    if (paused || document.hidden || document.documentElement.classList.contains('a11y-motion') || reduce) return;
    var cur = items[i]; i = (i + 1) % items.length; var nxt = items[i];
    cur.classList.remove('on'); cur.classList.add('out');
    nxt.classList.remove('out'); nxt.classList.add('on');
    setTimeout(function () { cur.classList.remove('out'); }, 600);
  }, 2800);
})();
