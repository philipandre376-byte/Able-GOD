/**
 * NitroSend — accounts
 * POST /api/auth  { action, ... }
 *   signup        { email, password, name }        → new users wait for admin approval
 *   login         { email, password }               → { token, user } when approved
 *   me                                              → current user (Bearer token)
 *   update        { name?, lbHidden? }              → change display name / leaderboard visibility
 *   password      { current, next }                 → change own password
 *   admin.list                                      → all users + this month's sends   (admin)
 *   admin.set     { email, status }                 → approve / reject / disable       (admin)
 *   admin.reset   { email, password }               → set a temporary password         (admin)
 *   admin.delete  { email }                         → delete account + data            (admin)
 */
import {
  ADMINS, json, readBody, clientIp, store, listAll, signToken, hashPassword, checkPassword,
  normEmail, getUser, saveUser, publicUser, authUser, rateLimit, userId,
} from '../lib/ns.mjs';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STATUSES = ['pending', 'approved', 'rejected', 'disabled'];

function cleanName(n, email) {
  const s = String(n || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
  return s || email.split('@')[0];
}

async function issue(u) {
  return signToken({ e: u.email, v: u.tokenVersion || 1 });
}

export default async (req, context) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  const body = req.method === 'POST' ? await readBody(req) : {};
  const action = body.action || new URL(req.url).searchParams.get('action') || '';
  const ip = clientIp(req, context);

  try {
    /* ---------- sign up ---------- */
    if (action === 'signup') {
      const rl = await rateLimit(`signup/${ip}`, 8, 3600);
      if (!rl.ok) return json(429, { error: `Too many sign-ups from this network. Try again in ${Math.ceil(rl.retryIn / 60)} min.` });
      const email = normEmail(body.email);
      const password = String(body.password || '');
      if (!EMAIL_RE.test(email)) return json(400, { error: 'Enter a valid email address.' });
      if (password.length < 8) return json(400, { error: 'Password must be at least 8 characters.' });
      if (await getUser(email)) return json(409, { error: 'An account with this email already exists. Log in instead.' });
      const isAdmin = ADMINS.includes(email);
      const { salt, hash } = hashPassword(password);
      const u = {
        id: userId(email),
        email,
        name: cleanName(body.name, email),
        salt,
        hash,
        role: isAdmin ? 'admin' : 'user',
        status: 'approved', // open sign-up: everyone gets in straight away
        createdAt: new Date().toISOString(),
        approvedAt: new Date().toISOString(),
        tokenVersion: 1,
        lbHidden: false,
      };
      await saveUser(u);
      if (u.status === 'approved') return json(200, { status: 'approved', token: await issue(u), user: publicUser(u) });
      return json(200, { status: 'pending', message: 'Thanks for signing up. Your account is waiting for approval.' });
    }

    /* ---------- log in ---------- */
    if (action === 'login') {
      const email = normEmail(body.email);
      const rl = await rateLimit(`login/${ip}/${email}`, 10, 900);
      if (!rl.ok) return json(429, { error: `Too many attempts. Try again in ${Math.ceil(rl.retryIn / 60)} min.` });
      const u = await getUser(email);
      if (!u || !checkPassword(String(body.password || ''), u.salt, u.hash)) return json(401, { error: 'Wrong email or password.' });
      if (ADMINS.includes(u.email) && (u.role !== 'admin' || u.status !== 'approved')) {
        u.role = 'admin'; u.status = 'approved'; u.approvedAt = u.approvedAt || new Date().toISOString();
      }
      // open sign-up: anyone still waiting from before is let in now
      if (u.status === 'pending') { u.status = 'approved'; u.approvedAt = new Date().toISOString(); }
      if (u.status === 'rejected') return json(403, { status: 'rejected', error: 'Your sign-up was not approved.' });
      if (u.status === 'disabled') return json(403, { status: 'disabled', error: 'This account has been turned off. Contact the admin.' });
      u.lastSeen = new Date().toISOString();
      await saveUser(u);
      return json(200, { status: 'approved', token: await issue(u), user: publicUser(u) });
    }

    /* ---------- everything below needs a token ---------- */
    const me = await authUser(req, { allowPending: true });
    if (!me) return json(401, { error: 'Please log in again.' });
    if (me.status !== 'approved') return json(403, { status: me.status, error: 'Your account is not approved yet.' });

    if (action === 'me') {
      const today = new Date().toISOString().slice(0, 10);
      if (!me.lastSeen || me.lastSeen.slice(0, 10) !== today) { me.lastSeen = new Date().toISOString(); await saveUser(me); }
      return json(200, { user: publicUser(me) });
    }

    if (action === 'update') {
      if (typeof body.name === 'string') me.name = cleanName(body.name, me.email);
      if (typeof body.lbHidden === 'boolean') me.lbHidden = body.lbHidden;
      await saveUser(me);
      return json(200, { user: publicUser(me) });
    }

    if (action === 'password') {
      if (!checkPassword(String(body.current || ''), me.salt, me.hash)) return json(401, { error: 'Your current password is wrong.' });
      if (String(body.next || '').length < 8) return json(400, { error: 'New password must be at least 8 characters.' });
      Object.assign(me, hashPassword(String(body.next)));
      me.tokenVersion = (me.tokenVersion || 1) + 1; // signs out other devices
      await saveUser(me);
      return json(200, { ok: true, token: await issue(me) });
    }

    /* ---------- admin ---------- */
    if (action.startsWith('admin.')) {
      if (me.role !== 'admin') return json(403, { error: 'Admins only.' });
      const users = store('ns-users');

      if (action === 'admin.list') {
        const keys = await listAll(users, 'u/');
        const month = new Date().toISOString().slice(0, 7);
        const stats = store('ns-stats');
        const list = await Promise.all(
          keys.map(async (k) => {
            const u = await users.get(k, { type: 'json' });
            if (!u) return null;
            const m = await stats.get(`m/${u.id}/${month}`, { type: 'json' });
            return { ...publicUser(u), sentThisMonth: m?.total || 0 };
          })
        );
        const order = { pending: 0, approved: 1, disabled: 2, rejected: 3 };
        return json(200, {
          users: list.filter(Boolean).sort((a, b) => order[a.status] - order[b.status] || String(b.createdAt).localeCompare(String(a.createdAt))),
        });
      }

      const target = await getUser(body.email);
      if (!target) return json(404, { error: 'User not found.' });
      if (ADMINS.includes(target.email) && action !== 'admin.reset') return json(400, { error: "You can't change the main admin account." });

      if (action === 'admin.set') {
        if (!STATUSES.includes(body.status)) return json(400, { error: 'Bad status.' });
        target.status = body.status;
        if (body.status === 'approved') target.approvedAt = target.approvedAt || new Date().toISOString();
        if (body.status !== 'approved') target.tokenVersion = (target.tokenVersion || 1) + 1; // sign them out
        await saveUser(target);
        return json(200, { user: publicUser(target) });
      }
      if (action === 'admin.reset') {
        if (String(body.password || '').length < 8) return json(400, { error: 'Temporary password must be at least 8 characters.' });
        Object.assign(target, hashPassword(String(body.password)));
        target.tokenVersion = (target.tokenVersion || 1) + 1;
        await saveUser(target);
        return json(200, { ok: true });
      }
      if (action === 'admin.delete') {
        const data = store('ns-data');
        for (const k of await listAll(data, `${target.id}/`)) await data.delete(k);
        await users.delete(`u/${target.email}`);
        return json(200, { ok: true });
      }
    }

    return json(400, { error: 'Unknown action.' });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
};

export const config = { path: '/api/auth' };
