/**
 * NitroSend — store analyzer endpoint
 * GET /api/analyze?url=store.com            → signed-in users (Bearer token)
 * GET /api/analyze?url=store.com&public=1   → free audit page (no login, limited per network)
 */
import analyzer from '../lib/analyzer.cjs';
import { json, authUser, rateLimit, clientIp } from '../lib/ns.mjs';

const PUBLIC_PER_HOUR = 8;

export default async (req, context) => {
  const url = new URL(req.url);
  const target = url.searchParams.get('url');
  const isPublic = url.searchParams.get('public') === '1';

  if (isPublic) {
    const rl = await rateLimit(`audit/${clientIp(req, context)}`, PUBLIC_PER_HOUR, 3600);
    if (!rl.ok) {
      return json(429, { ok: false, error: `You've used the free audit ${PUBLIC_PER_HOUR} times this hour. Try again in ${Math.ceil(rl.retryIn / 60)} min, or sign up for NitroSend to analyze unlimited stores.` });
    }
  } else {
    const me = await authUser(req);
    if (!me) return json(401, { ok: false, error: 'Please log in again.' });
  }

  const r = await analyzer.handle(target);
  return json(r.statusCode, r.body);
};

export const config = { path: '/api/analyze' };
