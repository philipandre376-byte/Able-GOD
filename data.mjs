/**
 * NitroSend — cloud sync, sent counter and leaderboard
 *
 * GET  /api/data?action=meta                       → { meta }               (sync info)
 * GET  /api/data?action=doc                        → { doc }                (settings, history, send log)
 * GET  /api/data?action=chunk&i=N                  → { leads: [...] }       (stores, in chunks)
 * POST /api/data { action:'putChunk', i, hash, leads }
 * POST /api/data { action:'putMeta', meta:{ chunkCount, hashes, updatedAt, docHash }, doc? }
 * POST /api/data { action:'reset' }                → wipe my cloud data
 * POST /api/data { action:'sent', date, domain }   → +1 first email sent (leaderboard)
 * GET  /api/data?action=board&period=day|week|month&date=YYYY-MM-DD
 */
import {
  json, readBody, store, listAll, authUser, isDate, monthOf, weekDays, prevMonth, addDays,
} from '../lib/ns.mjs';

const MAX_PER_DAY = 3000;

async function monthDoc(stats, uid, ym) {
  return (await stats.get(`m/${uid}/${ym}`, { type: 'json' })) || { days: {}, total: 0 };
}

async function approvedUsers() {
  const users = store('ns-users');
  const keys = await listAll(users, 'u/');
  const all = await Promise.all(keys.map((k) => users.get(k, { type: 'json' })));
  return all.filter((u) => u && u.status === 'approved');
}

async function totalsFor(users, period, date) {
  const stats = store('ns-stats');
  const days = period === 'day' ? [date] : period === 'week' ? weekDays(date) : null;
  const ym = monthOf(date);
  const months = days ? [...new Set(days.map(monthOf))] : [ym];
  return Promise.all(
    users.map(async (u) => {
      const docs = {};
      for (const m of months) docs[m] = await monthDoc(stats, u.id, m);
      const total = days
        ? days.reduce((s, d) => s + (docs[monthOf(d)].days[d] || 0), 0)
        : docs[ym].total || 0;
      return { u, total };
    })
  );
}

async function champion(users, ym, currentYm) {
  // Only finished months get a champion. Cached once decided.
  if (ym >= currentYm) return null;
  const stats = store('ns-stats');
  const cached = await stats.get(`champ/${ym}`, { type: 'json' });
  if (cached) return cached;
  const rows = (await totalsFor(users, 'month', `${ym}-01`)).filter((r) => r.total > 0 && !r.u.lbHidden);
  rows.sort((a, b) => b.total - a.total);
  const c = rows[0] ? { month: ym, name: rows[0].u.name, id: rows[0].u.id, total: rows[0].total } : { month: ym, name: null, total: 0 };
  await stats.setJSON(`champ/${ym}`, c);
  return c;
}

async function shrinkBlocked(data, base, n, allow) {
  if (allow) return null;
  const old = (await data.get(base + 'meta', { type: 'json' })) || { chunkCount: 0 };
  const chunkCount = Math.max(0, parseInt(n, 10) || 0);
  if (old.chunkCount >= 2 && chunkCount < Math.ceil(old.chunkCount * 0.6)) return { error: 'shrink_blocked', cloudChunks: old.chunkCount, deviceChunks: chunkCount };
  return null;
}

export default async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  const me = await authUser(req);
  if (!me) return json(401, { error: 'Please log in again.' });

  const url = new URL(req.url);
  const body = req.method === 'POST' ? await readBody(req) : {};
  const action = body.action || url.searchParams.get('action') || '';
  const data = store('ns-data');
  const base = `${me.id}/`;

  try {
    /* ---------------- sync ---------------- */
    if (action === 'meta') {
      const meta = (await data.get(base + 'meta', { type: 'json' })) || null;
      return json(200, { meta });
    }
    if (action === 'doc') {
      return json(200, { doc: (await data.get(base + 'doc', { type: 'json' })) || null });
    }
    if (action === 'chunk') {
      const i = parseInt(url.searchParams.get('i'), 10);
      if (!(i >= 0)) return json(400, { error: 'Bad chunk.' });
      return json(200, { leads: (await data.get(`${base}c/${i}`, { type: 'json' })) || [] });
    }
    if (action === 'putChunk') {
      const i = parseInt(body.i, 10);
      if (!(i >= 0 && i < 2000) || !Array.isArray(body.leads)) return json(400, { error: 'Bad chunk.' });
      if (body.n != null) {
        const blocked = await shrinkBlocked(data, base, body.n, body.allowShrink);
        if (blocked) return json(409, blocked);
      }
      await data.setJSON(`${base}c/${i}`, body.leads);
      return json(200, { ok: true });
    }
    if (action === 'putMeta') {
      const m = body.meta || {};
      const chunkCount = Math.max(0, Math.min(2000, parseInt(m.chunkCount, 10) || 0));
      const old = (await data.get(base + 'meta', { type: 'json' })) || { chunkCount: 0 };
      // Safety: never let a device that only has part of the list wipe most of the account.
      // Deliberate removals (Clear all, Remove) send allowShrink.
      if (old.chunkCount >= 2 && chunkCount < Math.ceil(old.chunkCount * 0.6) && !body.allowShrink) {
        return json(409, { error: 'shrink_blocked', cloudChunks: old.chunkCount, deviceChunks: chunkCount });
      }
      if (body.doc && typeof body.doc === 'object') await data.setJSON(base + 'doc', body.doc);
      for (let i = chunkCount; i < (old.chunkCount || 0); i++) await data.delete(`${base}c/${i}`);
      const meta = {
        chunkCount,
        hashes: Array.isArray(m.hashes) ? m.hashes.slice(0, chunkCount).map(String) : [],
        docHash: String(m.docHash || old.docHash || ''),
        updatedAt: new Date().toISOString(),
        device: String(m.device || '').slice(0, 40),
        rev: (old.rev || 0) + 1,
      };
      await data.setJSON(base + 'meta', meta);
      return json(200, { meta });
    }
    if (action === 'reset') {
      for (const k of await listAll(data, base)) await data.delete(k);
      return json(200, { ok: true });
    }

    /* ---------------- sent counter (first emails only) ---------------- */
    if (action === 'sent') {
      const date = String(body.date || '');
      const today = new Date().toISOString().slice(0, 10);
      // accept the user's local date only if it's within a day of server time
      if (!isDate(date) || (date !== today && date !== addDays(today, -1) && date !== addDays(today, 1))) {
        return json(400, { error: 'Bad date.' });
      }
      const stats = store('ns-stats');
      const ym = monthOf(date);
      const doc = await monthDoc(stats, me.id, ym);
      const now = Date.now();
      if (doc.lastAt && now - doc.lastAt < 900) return json(200, { counted: false, today: doc.days[date] || 0 });
      if ((doc.days[date] || 0) >= MAX_PER_DAY) return json(200, { counted: false, today: doc.days[date] });
      doc.days[date] = (doc.days[date] || 0) + 1;
      doc.total = (doc.total || 0) + 1;
      doc.lastAt = now;
      await stats.setJSON(`m/${me.id}/${ym}`, doc);
      return json(200, { counted: true, today: doc.days[date], month: doc.total });
    }

    /* ---------------- leaderboard ---------------- */
    if (action === 'board') {
      const period = ['day', 'week', 'month'].includes(url.searchParams.get('period')) ? url.searchParams.get('period') : 'day';
      let date = url.searchParams.get('date');
      if (!isDate(date)) date = new Date().toISOString().slice(0, 10);
      const stats = store('ns-stats');
      const cacheKey = `lbc/${period}/${date}`;
      let cached = await stats.get(cacheKey, { type: 'json' });
      if (!cached || cached.at < Date.now() - 60000) {
        const users = await approvedUsers();
        const rows = await totalsFor(users, period, date);
        const ranked = rows
          .filter((r) => r.total > 0)
          .sort((a, b) => b.total - a.total || a.u.name.localeCompare(b.u.name));
        const ym = monthOf(date);
        const champ = await champion(users, prevMonth(ym), monthOf(new Date().toISOString().slice(0, 10)));
        cached = {
          at: Date.now(),
          period,
          date,
          days: period === 'week' ? weekDays(date) : null,
          rows: ranked.map((r) => ({ id: r.u.id, name: r.u.name, total: r.total, hidden: !!r.u.lbHidden })),
          champion: champ,
          users: users.length,
        };
        await stats.setJSON(cacheKey, cached);
      }
      // Hide people who opted out, but still tell me my own rank
      const visible = cached.rows.filter((r) => !r.hidden || r.id === me.id);
      const myIdx = cached.rows.findIndex((r) => r.id === me.id);
      return json(200, {
        period: cached.period,
        date: cached.date,
        days: cached.days,
        champion: cached.champion,
        rows: visible.slice(0, 50).map((r, i) => ({ rank: i + 1, name: r.name, total: r.total, me: r.id === me.id, champ: cached.champion?.id === r.id })),
        me: myIdx >= 0 ? { rank: myIdx + 1, total: cached.rows[myIdx].total } : { rank: null, total: 0 },
        players: cached.rows.length,
        updatedAt: new Date(cached.at).toISOString(),
      });
    }

    return json(400, { error: 'Unknown action.' });
  } catch (e) {
    console.error(e);
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
};

export const config = { path: '/api/data' };
