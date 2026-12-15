// Shared browser code: Supabase connection, header state, cart, helpers.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

// Public connection details. The anon key is meant to be public: row level security decides what it can read.
export const SUPABASE_URL = 'https://nhgxheotxqiaolfzxkvz.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5oZ3hoZW90eHFpYW9sZnp4a3Z6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwMDkzOTEsImV4cCI6MjExMTU4NTM5MX0.wNNpNrK9MY0csQJYk2PhP8aX3p2EXdTVnkSCW6KXZwU';
export const API = `${SUPABASE_URL}/functions/v1/api`;
export const CONTACT_EMAIL = 'hello@everyprint.ca';
export const NOT_READY = 'Our online shop is getting ready. In the meantime, email hello@everyprint.ca and we will help you right away.';

export async function config() {
  return { supabaseUrl: SUPABASE_URL, supabaseAnonKey: SUPABASE_ANON_KEY };
}

let client;
export async function sb() {
  if (client) return client;
  client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ep-auth' } });
  return client;
}

// A guest gets a private anonymous session the first time they upload artwork, so their files and
// order stay theirs. If they later create an account, that is a separate, normal signup.
export async function ensureSession() {
  const db = await sb();
  const { data: { session } } = await db.auth.getSession();
  if (session) return session;
  let ref = null; try { const r = JSON.parse(localStorage.getItem('ep_ref') || 'null'); if (r && Date.now() - r.t < 60 * 864e5) ref = r.code; } catch (e) {}
  const { data, error } = await db.auth.signInAnonymously(ref ? { options: { data: { ref } } } : undefined);
  if (error) throw new Error('We could not start your order session. Please refresh the page and try again.');
  profilePromise = null;
  return data.session;
}
export const isGuest = (session) => !session || !!session.user?.is_anonymous || !session.user?.email;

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
  const res = await fetch(`${API}/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: SUPABASE_ANON_KEY, authorization: `Bearer ${session ? session.access_token : SUPABASE_ANON_KEY}` },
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
const CART_KEY = 'ep_cart_v1';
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
  const { profile, session } = await me();
  const slot = $('[data-auth-links]');
  if (!slot) return;
  if (profile && !isGuest(session)) {
    slot.innerHTML = `${profile.is_admin ? '<a href="/admin/" class="btn secondary small">Admin</a>' : ''}${profile.is_rep ? '<a href="/rep/" class="btn secondary small">Rep dashboard</a>' : ''}<a href="/account/" class="btn secondary small">My account</a><a href="/shop/" class="btn small">Shop</a>`;
  } else {
    slot.innerHTML = '<a href="/login/" class="btn secondary small">Log in</a><a href="/shop/" class="btn small">Shop now</a>';
  }
}

export async function requireLogin() {
  const m = await me();
  if (!m.session || isGuest(m.session)) {
    location.href = `/login/?next=${encodeURIComponent(location.pathname + location.search)}`;
    return null;
  }
  return m;
}

export async function signOut() {
  const db = await sb();
  await db.auth.signOut();
    location.href = '/';
}
