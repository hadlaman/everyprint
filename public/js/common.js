// Shared browser code: Supabase connection, header and footer, cart, helpers.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

export const CONTACT_EMAIL = 'hello@realtyprintgroup.com';
export const NOT_READY = 'Our online shop opens very soon. In the meantime, email hello@realtyprintgroup.com and we will help you right away.';

let cfgPromise;
export function config() {
  if (!cfgPromise) {
    cfgPromise = (async () => {
      const cached = sessionStorage.getItem('rpg_cfg');
      if (cached) return JSON.parse(cached);
      const res = await fetch('/api/config');
      if (!res.ok) throw new Error('Site settings could not load');
      const cfg = await res.json();
      if (cfg.supabaseUrl) sessionStorage.setItem('rpg_cfg', JSON.stringify(cfg));
      return cfg;
    })();
  }
  return cfgPromise;
}

let client;
export async function sb() {
  if (client) return client;
  const cfg = await config();
  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) throw new Error(NOT_READY);
  client = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  return client;
}

let profilePromise;
export function me(force = false) {
  if (!profilePromise || force) {
    profilePromise = (async () => {
      try {
        const db = await sb();
        const { data: { session } } = await db.auth.getSession();
        if (!session) return { session: null, profile: null };
        const { data: profile } = await db.from('profiles').select('*').eq('id', session.user.id).single();
        return { session, profile };
      } catch (e) {
        console.error(e);
        return { session: null, profile: null };
      }
    })();
  }
  return profilePromise;
}

export async function apiPost(path, body) {
  const db = await sb();
  const { data: { session } } = await db.auth.getSession();
  const res = await fetch(`/api/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(session ? { authorization: `Bearer ${session.access_token}` } : {}) },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

// ---------- Helpers ----------
const fmt = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });
export const money = (n) => fmt.format(Number(n || 0));
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const qs = (k) => new URLSearchParams(location.search).get(k);
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const optionText = (o) => Object.values(o || {}).filter(Boolean).join(' · ');
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' }) : '');

export function toast(msg, bad = false) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : '');
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3800);
}

export const STATUS = {
  pending_payment: ['Awaiting payment', 'warn'],
  paid: ['Paid, in review', ''],
  sent_to_sinalite: ['In production', ''],
  shipped: ['Shipped', 'ok'],
  cancelled: ['Cancelled', 'bad'],
};
export const statusPill = (s) => `<span class="pill ${STATUS[s]?.[1] || ''}">${esc(STATUS[s]?.[0] || s)}</span>`;

// Sales tax by province (mirror of the server table; the server has the final say)
export const TAX = {
  ON: ['HST 13%', 0.13], NB: ['HST 15%', 0.15], NL: ['HST 15%', 0.15], NS: ['HST 14%', 0.14], PE: ['HST 15%', 0.15],
  AB: ['GST 5%', 0.05], BC: ['GST 5%', 0.05], MB: ['GST 5%', 0.05], QC: ['GST 5%', 0.05], SK: ['GST 5%', 0.05],
  NT: ['GST 5%', 0.05], NU: ['GST 5%', 0.05], YT: ['GST 5%', 0.05],
};
export const PROVINCES = [
  ['ON', 'Ontario'], ['AB', 'Alberta'], ['BC', 'British Columbia'], ['MB', 'Manitoba'], ['NB', 'New Brunswick'],
  ['NL', 'Newfoundland and Labrador'], ['NS', 'Nova Scotia'], ['PE', 'Prince Edward Island'], ['QC', 'Quebec'],
  ['SK', 'Saskatchewan'], ['NT', 'Northwest Territories'], ['NU', 'Nunavut'], ['YT', 'Yukon'],
];

// ---------- Cart (kept in the browser until checkout) ----------
const CART_KEY = 'rpg_cart_v1';
export const cart = {
  get() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; } },
  set(items) { localStorage.setItem(CART_KEY, JSON.stringify(items)); updateCartBadge(); },
  add(item) { const c = cart.get(); c.push({ ...item, key: crypto.randomUUID() }); cart.set(c); },
  remove(key) { cart.set(cart.get().filter((i) => i.key !== key)); },
  clear() { cart.set([]); },
};
function updateCartBadge() {
  const n = cart.get().length;
  $$('[data-cart-count]').forEach((el) => { el.textContent = n; el.classList.toggle('hidden', n === 0); });
}

// ---------- Header state (the header itself is static HTML) ----------
export async function chrome() {
  updateCartBadge();
  const { profile } = await me();
  const slot = $('[data-auth-links]');
  if (!slot) return;
  if (profile) {
    slot.innerHTML = `${profile.is_admin ? '<a href="/admin/" class="btn secondary small">Admin</a>' : ''}${profile.is_rep ? '<a href="/rep/" class="btn secondary small">Rep dashboard</a>' : ''}<a href="/account/" class="btn secondary small">My account</a><a href="/shop/" class="btn small">Order now</a>`;
  } else {
    slot.innerHTML = '<a href="/login/" class="btn secondary small">Log in</a><a href="/register/" class="btn small">Apply for pricing</a>';
  }
}

export async function requireLogin() {
  const m = await me();
  if (!m.session) {
    location.href = `/login/?next=${encodeURIComponent(location.pathname + location.search)}`;
    return null;
  }
  return m;
}

export async function signOut() {
  const db = await sb();
  await db.auth.signOut();
  sessionStorage.removeItem('rpg_cfg');
  location.href = '/';
}
