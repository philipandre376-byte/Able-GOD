/**
 * NitroSend — deep audit scan endpoint (used only when making an audit PDF)
 * GET /api/deep?url=store.com&best=product-handle   → signed-in users (Bearer token)
 * One call per audit, so it barely touches the Netlify function allowance.
 */
import deep from '../lib/deep.cjs';
import { json, authUser, rateLimit } from '../lib/ns.mjs';

const PER_HOUR = 40;

export default async (req) => {
  const me = await authUser(req);
  if (!me) return json(401, { ok: false, error: 'Please log in again.' });
  const rl = await rateLimit(`deep/${me.id}`, PER_HOUR, 3600);
  if (!rl.ok) return json(429, { ok: false, error: `You've made ${PER_HOUR} audits this hour. Try again in ${Math.ceil(rl.retryIn / 60)} min.` });
  const url = new URL(req.url);
  const r = await deep.handle(url.searchParams.get('url'), { best: url.searchParams.get('best') || null });
  return json(r.statusCode, r.body);
};

export const config = { path: '/api/deep' };
