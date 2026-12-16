/**
 * NitroSend — shared server helpers (Netlify Functions v2)
 * Storage: Netlify Blobs (strong consistency). Auth: scrypt password hashes + HMAC-signed tokens.
 */
import crypto from 'node:crypto';
import { getStore as nfGetStore } from '@netlify/blobs';

/* ---------------- Admins ----------------
 * Set NS_ADMIN_EMAILS in Netlify → Site configuration → Environment variables
 * (comma-separated) to change who is admin. Falls back to the owner's email.
 */
export const ADMINS = (process.env.NS_ADMIN_EMAILS || 'meshcodeshopifyagency@gmail.com')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

/* ---------------- Storage ---------------- */
function memStore(name) {
  globalThis.__NS_MEM__ = globalThis.__NS_MEM__ || {};
  const m = (globalThis.__NS_MEM__[name] = globalThis.__NS_MEM__[name] || new Map());
  return {
    async get(key, opts = {}) {
      if (!m.has(key)) return null;
      const v = m.get(key);
      return opts.type === 'json' ? JSON.parse(v) : v;
    },
    async setJSON(key, val) { m.set(key, JSON.stringify(val)); },
    async set(key, val) { m.set(key, String(val)); },
    async delete(key) { m.delete(key); },
    async list({ prefix = '' } = {}) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}

export function store(name) {
  if (globalThis.__NS_LOCAL__) return memStore(name);
  return nfGetStore({ name, consistency: 'strong' });
}

export async function listAll(st, prefix) {
  const { blobs } = await st.list({ prefix });
  return (blobs || []).map((b) => b.key);
}

/* ---------------- HTTP ---------------- */
export function json(status, body, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra },
  });
}
export async function readBody(req) {
  try { return await req.json(); } catch { return {}; }
}
export function clientIp(req, context) {
  return context?.ip || req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/* ---------------- Secrets & tokens ---------------- */
let cachedSecret = null;
async function secret() {
  if (process.env.NS_SECRET) return process.env.NS_SECRET;
  if (cachedSecret) return cachedSecret;
  const st = store('ns-config');
  let s = await st.get('secret');
  if (!s) {
    s = crypto.randomBytes(48).toString('hex');
    await st.set('secret', s);
    // re-read in case another instance created one at the same moment
    s = (await st.get('secret')) || s;
  }
  cachedSecret = s;
  return s;
}
const b64u = (buf) => Buffer.from(buf).toString('base64url');

export async function signToken(payload, days = 30) {
  const body = b64u(JSON.stringify({ ...payload, exp: Date.now() + days * 864e5 }));
  const sig = crypto.createHmac('sha256', await secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}
export async function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const good = crypto.createHmac('sha256', await secret()).update(body).digest('base64url');
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < Date.now()) return null;
    return p;
  } catch { return null; }
}

/* ---------------- Passwords ---------------- */
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pw, salt, 64).toString('hex');
  return { salt, hash };
}
export function checkPassword(pw, salt, hash) {
  const h = crypto.scryptSync(pw, salt, 64);
  const want = Buffer.from(hash, 'hex');
  return want.length === h.length && crypto.timingSafeEqual(h, want);
}

/* ---------------- Users ---------------- */
export const normEmail = (e) => String(e || '').trim().toLowerCase();
export const userKey = (email) => `u/${normEmail(email)}`;
export const userId = (email) => crypto.createHash('sha256').update(normEmail(email)).digest('hex').slice(0, 24);

export function publicUser(u) {
  if (!u) return null;
  return {
    email: u.email,
    name: u.name,
    role: u.role,
    status: u.status,
    lbHidden: !!u.lbHidden,
    createdAt: u.createdAt,
    approvedAt: u.approvedAt || null,
    lastSeen: u.lastSeen || null,
  };
}

export async function getUser(email) {
  return store('ns-users').get(userKey(email), { type: 'json' });
}
export async function saveUser(u) {
  await store('ns-users').setJSON(userKey(u.email), u);
}

/** Returns the signed-in, approved user — or null. */
export async function authUser(req, { allowPending = false } = {}) {
  const h = req.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  const p = await verifyToken(token);
  if (!p?.e) return null;
  const u = await getUser(p.e);
  if (!u) return null;
  if ((u.tokenVersion || 1) !== (p.v || 1)) return null; // password reset / sign-out-everywhere
  if (u.status !== 'approved' && !allowPending) return null;
  return u;
}

/* ---------------- Rate limiting ---------------- */
export async function rateLimit(key, max, windowSec) {
  const st = store('ns-rl');
  const now = Date.now();
  const k = `rl/${key}`;
  let r = await st.get(k, { type: 'json' });
  if (!r || r.reset < now) r = { count: 0, reset: now + windowSec * 1000 };
  r.count += 1;
  await st.setJSON(k, r);
  return { ok: r.count <= max, retryIn: Math.ceil((r.reset - now) / 1000) };
}

/* ---------------- Dates ---------------- */
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
export function monthOf(dateStr) { return dateStr.slice(0, 7); }
export function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function weekDays(dateStr) {
  // Monday → Sunday of the week containing dateStr
  const d = new Date(dateStr + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Monday
  const monday = addDays(dateStr, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
export function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}
