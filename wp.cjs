'use strict';

/**
 * WooSend — WordPress / WooCommerce helpers for the analyzer
 *  - WooCommerce Store API products  → mapped to the same shape the analyzer already uses
 *  - Store age (New / Old lead) from several public signals
 *  - About page: the text + simple facts (founder, year, place, what makes them special)
 */

/* ------------------------------------------------------------------ */
/* WooCommerce products                                                 */
/* ------------------------------------------------------------------ */
function wooPrice(prices, field) {
  if (!prices || prices[field] == null || prices[field] === '') return null;
  const minor = Number.isFinite(+prices.currency_minor_unit) ? +prices.currency_minor_unit : 2;
  const n = parseInt(prices[field], 10);
  return Number.isFinite(n) ? (n / Math.pow(10, minor)).toFixed(minor) : null;
}

/** Store API product → Shopify-like product the analyzer understands */
function mapWooProduct(p) {
  const price = wooPrice(p.prices, 'price');
  const regular = wooPrice(p.prices, 'regular_price');
  return {
    title: p.name ? String(p.name).replace(/&#8211;/g, '–').replace(/&#038;|&amp;/g, '&').replace(/&#8217;/g, "'") : '',
    handle: p.slug || String(p.id || ''),
    url: p.permalink || null,
    body_html: p.description || p.short_description || '',
    images: (p.images || []).map((i) => ({ src: i.src, alt: i.alt || '' })),
    variants: [{
      price: price || '0',
      compare_at_price: p.on_sale && regular && regular !== price ? regular : null,
      available: p.is_in_stock !== false,
    }],
    tags: (p.tags || []).map((t) => t.name),
    product_type: (p.categories || [])[0]?.name || '',
    categories: (p.categories || []).map((c) => c.name),
    currency: p.prices?.currency_code || null,
    reviewCount: parseInt(p.review_count, 10) || 0,
    rating: parseFloat(p.average_rating) || null,
    woo: true,
  };
}

function parseWooProducts(res, safeJson) {
  if (!res || !res.ok) return null;
  const j = safeJson(res.text);
  if (!Array.isArray(j)) return null;
  return j.filter((p) => p && (p.name || p.slug)).map(mapWooProduct);
}

/* ------------------------------------------------------------------ */
/* Platform                                                             */
/* ------------------------------------------------------------------ */
function platformOf(html, { shopify, wooCount }) {
  const h = String(html || '');
  const woo = wooCount > 0 || /woocommerce|wc-block|wc-cart|\/wc\/store\//i.test(h);
  const wp = woo || /\/wp-content\/|\/wp-includes\/|wp-json|name=["']generator["'][^>]+wordpress/i.test(h);
  if (woo) return 'woocommerce';
  if (wp) return 'wordpress';
  if (shopify) return 'shopify';
  return 'other';
}

function wpTheme(html) {
  const all = [...String(html || '').matchAll(/\/wp-content\/themes\/([a-z0-9_\-]+)\//gi)].map((m) => m[1].toLowerCase());
  if (!all.length) return null;
  const counts = {};
  all.forEach((t) => (counts[t] = (counts[t] || 0) + 1));
  // prefer the parent theme (child themes usually load fewer files)
  const name = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  return name.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/* ------------------------------------------------------------------ */
/* Domain + store age                                                   */
/* ------------------------------------------------------------------ */
const SECOND_LEVEL = /^(co|com|org|net|gov|edu|ac|ltd|plc|me|nom|gen|biz|info)\.[a-z]{2}$/;
function registrable(host) {
  const parts = String(host || '').toLowerCase().replace(/^www\./, '').split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const last2 = parts.slice(-2).join('.');
  return SECOND_LEVEL.test(last2) ? parts.slice(-3).join('.') : last2;
}

function rdapDate(res, safeJson) {
  if (!res || !res.ok) return null;
  const j = safeJson(res.text);
  const ev = (j?.events || []).find((e) => /registration/i.test(e.eventAction || ''));
  return ev?.eventDate ? validDate(ev.eventDate) : null;
}

function firstDate(res, safeJson) {
  if (!res || !res.ok) return null;
  const j = safeJson(res.text);
  const d = Array.isArray(j) && j[0] ? j[0].date_gmt || j[0].date : null;
  return d ? validDate(d) : null;
}

const NOW = () => new Date();
function validDate(d) {
  const t = new Date(d);
  if (isNaN(t)) return null;
  if (t.getUTCFullYear() < 1990 || t > NOW()) return null;
  return t.toISOString().slice(0, 10);
}
const yearDate = (y, m = 1) => `${y}-${String(m).padStart(2, '0')}-01`;

/** Oldest /wp-content/uploads/YYYY/MM/ path on the page (when their first images went up) */
function oldestUpload(html) {
  let best = null;
  for (const m of String(html || '').matchAll(/\/wp-content\/uploads\/((?:19|20)\d\d)\/(0[1-9]|1[0-2])\//g)) {
    const d = yearDate(m[1], +m[2]);
    if (validDate(d) && (!best || d < best)) best = d;
  }
  return best;
}

/** "© 2019 – 2025 Brand" → 2019. A single year counts only if it's not this year (auto-updating footers). */
function footerYear(html) { // returns a year number
  const text = String(html || '').replace(/<[^>]+>/g, ' ').replace(/&copy;|&#169;|&#xa9;/gi, '©');
  const thisYear = NOW().getUTCFullYear();
  const m = text.match(/(?:©|copyright)\s*(?:\(c\)\s*)?((?:19|20)\d\d)(?:\s*[-–—]\s*((?:19|20)\d\d))?/i);
  if (!m) return null;
  const y1 = +m[1];
  return y1 < thisYear ? y1 : null;
}

/** "founded in 2019", "since 2018", "established 2020", "started back in 2017" */
function foundedYear(text) {
  const t = String(text || '');
  const thisYear = NOW().getUTCFullYear();
  const re = /\b(?:founded|established|est\.?|since|started|launched|began|born|opened|created|founded back)\b(?:\s+(?:back|our\s+\w+|the\s+\w+|this\s+\w+|in|on|our|it|the|brand|business|shop|store|company|journey)){0,4}\s+(?:in\s+)?((?:19|20)\d\d)\b/gi;
  let best = null;
  for (const m of t.matchAll(re)) {
    const y = +m[1];
    if (y >= 1900 && y <= thisYear && (!best || y < best)) best = y;
  }
  return best;
}

function monthsSince(iso) {
  const d = new Date(iso);
  const n = NOW();
  return Math.max(0, (n.getUTCFullYear() - d.getUTCFullYear()) * 12 + (n.getUTCMonth() - d.getUTCMonth()));
}

/**
 * Store age → "new" (open less than a year) or "old" (a year or more).
 * Store signals (first product, first upload, first post, footer year, About page year) beat the
 * domain date, because an old domain can carry a brand-new store. If nothing is found: "old".
 */
function storeAge({ domainDate, productDate, mediaDate, postDate, uploadDate, footerYear: fy, aboutYear, shopifyDate }) {
  const sources = [];
  const push = (label, date, store = true) => { if (date) sources.push({ label, date, store }); };
  push('First product', productDate);
  push('First product (Shopify)', shopifyDate);
  push('First image upload', mediaDate);
  push('First image on site', uploadDate);
  push('First blog post', postDate);
  // A bare year ("© 2023", "since 2023") only says "sometime that year": count it as mid-year,
  // and only when it's older than every exact date we found.
  const precise = sources.map((s) => s.date).sort()[0] || null;
  const preciseYear = precise ? +precise.slice(0, 4) : 9999;
  if (fy && fy < preciseYear) push(`Footer © ${fy}`, yearDate(fy, 7));
  if (aboutYear && aboutYear < preciseYear) push(`About page "since ${aboutYear}"`, yearDate(aboutYear, 7));
  push('Domain registered', domainDate, false);

  const storeSigs = sources.filter((s) => s.store);
  let since = null, basis = null, confidence = 'low';
  if (storeSigs.length) {
    const oldest = storeSigs.reduce((a, b) => (a.date < b.date ? a : b));
    since = oldest.date; basis = oldest.label;
    confidence = storeSigs.length >= 2 ? 'high' : 'medium';
  } else if (domainDate) {
    since = domainDate; basis = 'Domain registered'; confidence = 'low';
  }
  if (!since) {
    return { type: 'old', unknown: true, months: null, years: null, since: null, basis: null, confidence: 'none', sources, label: 'Age unknown · treated as Old' };
  }
  const months = monthsSince(since);
  const type = months >= 12 ? 'old' : 'new';
  const years = Math.floor(months / 12);
  const human = months < 12 ? `${Math.max(1, months)} month${months === 1 ? '' : 's'}` : `~${years} year${years === 1 ? '' : 's'}`;
  return {
    type, unknown: false, months, years, since, basis, confidence, sources,
    label: `${type === 'old' ? 'Old' : 'New'} · ${human} (since ${since.slice(0, 7)}, ${/^About/.test(basis) ? basis : basis.charAt(0).toLowerCase() + basis.slice(1)})`,
  };
}

/* ------------------------------------------------------------------ */
/* About page                                                           */
/* ------------------------------------------------------------------ */
/** Find the About link in the menu */
function aboutLinks(html, base) {
  const out = [];
  for (const m of String(html || '').matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    const href = m[1];
    const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!/about|our story|who we are|meet the|founder|our journey/.test(label) && !/\/(about|our-story|who-we-are|meet-|founder|our-journey)/i.test(href)) continue;
    try {
      const u = new URL(href, base);
      if (u.hostname.replace(/^www\./, '') !== new URL(base).hostname.replace(/^www\./, '')) continue;
      if (/\/(blog|blogs|news|products?|product-category|cart|checkout|my-account)\//i.test(u.pathname)) continue;
      const s = u.origin + u.pathname;
      if (!out.includes(s)) out.push(s);
    } catch {}
    if (out.length >= 2) break;
  }
  return out;
}

/** Main text of a page (drops menus, header, footer, forms, scripts) */
function mainText(html, stripTags) {
  if (!html) return '';
  let h = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<form[\s\S]*?<\/form>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');
  const main = h.match(/<main\b[\s\S]*?<\/main>/i) || h.match(/<article\b[\s\S]*?<\/article>/i) || h.match(/<div[^>]+class=["'][^"']*(?:entry-content|page-content|rte|main-content)[^"']*["'][\s\S]*$/i);
  if (main && stripTags(main[0]).length > 200) h = main[0];
  return stripTags(h).replace(/\s+/g, ' ').trim();
}

const TRAITS = [
  [/family[- ](?:owned|run|business)|husband and wife|mother and daughter|father and son|sisters? who|brothers? who/i, 'family-run'],
  [/hand[- ]?made|hand[- ]?crafted|made by hand|handcrafted/i, 'handmade'],
  [/small[- ]batch/i, 'made in small batches'],
  [/(?:woman|women)[- ]owned|female[- ]founded|female[- ]owned/i, 'woman-owned'],
  [/black[- ]owned/i, 'Black-owned'],
  [/veteran[- ]owned/i, 'veteran-owned'],
  [/small business|independent(?:ly owned)? (?:shop|store|brand|business)/i, 'an independent small business'],
  [/sustainab|eco[- ]friendly|planet[- ]friendly|zero[- ]waste|recycled/i, 'focused on sustainability'],
  [/\borganic\b|all[- ]natural|natural ingredients|plant[- ]based/i, 'made with natural ingredients'],
  [/locally (?:made|sourced)|made locally/i, 'locally made'],
  [/cruelty[- ]free|vegan/i, 'cruelty-free'],
];

const AUDIENCE = /\bfor ((?:busy |modern |everyday |new |young |real |curious |active )?(?:women|men|moms|mums|mothers|dads|fathers|parents|families|kids|children|babies|pet (?:owners|parents|lovers)|dog (?:owners|parents|lovers)|cat (?:owners|parents|lovers)|pets|athletes|runners|gamers|artists|creators|crafters|makers|travel(?:l)?ers|brides|couples|students|teachers|nurses|professionals|homeowners|home cooks|chefs|coffee lovers|tea lovers|book lovers|readers|gardeners|plant lovers|outdoor lovers|adventurers|fishermen|hunters|golfers|riders|everyone|anyone|people)\b[^.,;!?]{0,40})/i;

function sentences(text) {
  return String(text || '').split(/(?<=[.!?])\s+(?=[A-Z"“])/).map((s) => s.trim()).filter(Boolean);
}

/** Simple facts from the About text, used by the no-AI writer (the AI reads the full text) */
function aboutFacts(text, owner) {
  const t = String(text || '');
  if (t.length < 80) return null;
  const sents = sentences(t);
  const traits = [];
  TRAITS.forEach(([re, phrase]) => { if (re.test(t) && !traits.includes(phrase)) traits.push(phrase); });
  let location = null;
  const lm = t.match(/\b(?:based in|located in|proudly made in|made in|hand-?made in|crafted in|from (?:sunny |beautiful |little )?|out of)\s+((?:[A-Z][a-zA-Z']+)(?:(?:, | )(?:[A-Z][a-zA-Z']+)){0,2})/);
  if (lm) {
    const loc = lm[1].replace(/[,.\s]+$/, '');
    if (!/^(The|Our|We|I|My|China|Our Story|Love|Day|Scratch|Home)$/i.test(loc) && loc.length <= 40) location = loc;
  }
  const aud = t.match(AUDIENCE);
  const audience = aud ? aud[1].replace(/\s+(who|that|and|to|with)\s*$/i, '').trim() : null;
  // a story / mission sentence worth mentioning
  const STORY = /\b(our mission|we believe|we started|i started|we began|i began|was born|the idea|it all started|it all began|our story|we set out|we wanted|i wanted|dream|passion|journey|inspired by)\b/i;
  const mission = sents.find((s) => STORY.test(s) && s.length >= 40 && s.length <= 200 && !/cookie|newsletter|subscribe|shipping|refund|\bcart\b/i.test(s)) || null;
  return {
    founder: owner?.full || null,
    founderFirst: owner?.first || null,
    founded: foundedYear(t),
    location,
    traits: traits.slice(0, 3),
    audience,
    mission,
  };
}

module.exports = {
  parseWooProducts, mapWooProduct, platformOf, wpTheme,
  registrable, rdapDate, firstDate, oldestUpload, footerYear, foundedYear, storeAge, validDate,
  aboutLinks, mainText, aboutFacts,
};
