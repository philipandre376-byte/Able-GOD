'use strict';

/**
 * NitroSend — Deep audit scan (shared module)
 * Used by netlify/functions/deep.mjs, only when someone makes an audit PDF.
 *
 * Reads only PUBLIC storefront pages, in parallel, with a hard time budget so it stays
 * inside one short function call. Returns facts with evidence (product names, counts,
 * lengths) that the audit report turns into findings. Anything it could not fetch is
 * listed in `skipped`, so the report never claims something it did not check.
 */

const { _h } = require('./analyzer.cjs');
const { get, safeJson, decode, stripTags, words, pct, median, metaContent, detect, themeInfo, normalizeUrl, extractEmails, APPS, FREE_THEMES, VINTAGE_THEMES } = _h;

const BUDGET_MS = 8500;     // whole scan; Netlify functions stop at 10 seconds
const FETCH_MS = 5000;      // each page

const CHAT_APPS = {
  'Shopify Inbox': ['shopify-chat', 'inbox.shopify', 'shopify_chat'],
  Tidio: ['tidio'],
  Gorgias: ['gorgias'],
  Zendesk: ['zendesk', 'zdassets'],
  Intercom: ['intercom'],
  'Facebook Messenger': ['xfbml.customerchat', 'fb-customerchat'],
  WhatsApp: ['wa.me/', 'api.whatsapp.com', 'whatsapp-button', 'whatsapp_chat'],
  Crisp: ['crisp.chat'],
  'Tawk.to': ['tawk.to'],
  LiveChat: ['livechatinc'],
  Chatra: ['chatra'],
  Re: ['reamaze'],
};
const PAY_ICONS = ['visa', 'master', 'american_express', 'amex', 'paypal', 'apple_pay', 'google_pay', 'shopify_pay', 'shop_pay', 'klarna', 'afterpay', 'discover', 'diners_club', 'jcb', 'maestro', 'venmo', 'affirm', 'sezzle', 'unionpay', 'ideal', 'bancontact'];
const BNPL = /klarna|afterpay|clearpay|affirm|sezzle|shop pay installments|shopify-installments|zip pay|zippay|atome|tabby|tamara/i;
const PLACEHOLDER = /\[(your|store|company|insert)[^\]]*\]|lorem ipsum|your store name|yourstore\.com|\[email\]|add your (policy|text)/i;

const clean = (s) => decode(String(s || '')).replace(/\s+/g, ' ').trim();
const title = (html) => clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
const uniq = (a) => [...new Set(a)];
const topN = (a, n = 6) => a.slice(0, n);

function jsonLdTypes(html) {
  const out = new Set();
  const blocks = html.match(/<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi) || [];
  for (const b of blocks) {
    const body = b.replace(/^<script[^>]*>|<\/script>$/gi, '');
    (body.match(/"@type"\s*:\s*"([A-Za-z]+)"/g) || []).forEach((m) => out.add(m.split('"')[3]));
    (body.match(/"@type"\s*:\s*\[([^\]]+)\]/g) || []).forEach((m) => (m.match(/"([A-Za-z]+)"/g) || []).slice(1).forEach((x) => out.add(x.replace(/"/g, ''))));
  }
  return [...out];
}

function sectionTypes(html) {
  // Online Store 2.0 themes: id="shopify-section-template--123__image_banner"
  const out = [];
  (html.match(/id=["']shopify-section-[^"']+["']/gi) || []).forEach((m) => {
    const id = m.split(/["']/)[1].replace(/^shopify-section-/, '');
    if (/header|footer|announcement|cart-drawer|popup|predictive|menu-drawer/i.test(id)) return;
    const t = (id.split('__')[1] || id).replace(/_[a-z0-9]*\d[a-z0-9]{4,}$/i, '').replace(/[-_]\d+$/, '').replace(/[_-]+/g, ' ').trim();
    if (t) out.push(t);
  });
  return out;
}

function navLabels(html) {
  const hdr = (html.match(/<header[\s\S]*?<\/header>/i) || [])[0] || (html.match(/<nav[\s\S]*?<\/nav>/i) || [])[0] || '';
  const labels = [];
  (hdr.match(/<a[^>]+href=["'][^"']+["'][^>]*>([\s\S]*?)<\/a>/gi) || []).forEach((a) => {
    if (/class=["'][^"']*(heading|logo)/i.test(a)) return;
    const t = stripTags(a).trim();
    if (t && t.length <= 30 && !/^(log ?in|account|cart|search|skip to content|\d+)$/i.test(t)) labels.push(t);
  });
  return uniq(labels).slice(0, 14);
}

function phoneNumbers(text) {
  return uniq((text.match(/(?:\+?\d[\d\s().-]{8,16}\d)/g) || []).map((x) => x.trim()).filter((x) => x.replace(/\D/g, '').length >= 9 && x.replace(/\D/g, '').length <= 15 && !/^\d{4}-\d{2}-\d{2}/.test(x))).slice(0, 3);
}

function pdpFacts(html, url) {
  if (!html) return null;
  const low = html.toLowerCase();
  const text = stripTags(html);
  const desc = (html.match(/<div[^>]+class=["'][^"']*(product__description|product-description|product-single__description|rte)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i) || [])[2] || '';
  return {
    url,
    title: title(html),
    titleLen: title(html).length,
    metaDesc: metaContent(html, 'name', 'description') || '',
    reviewsWidget: detect(low, APPS.reviews),
    rating: (html.match(/"ratingValue"\s*:\s*"?([\d.]+)/) || [])[1] || null,
    reviewCount: (html.match(/"reviewCount"\s*:\s*"?(\d+)/) || html.match(/data-number-of-reviews=["'](\d+)/) || [])[1] || null,
    sizeChart: /size (chart|guide)|sizing guide/i.test(text),
    shippingInfo: /(free )?(shipping|delivery)\b.{0,60}(days?|business|working|worldwide|free|over|\$|£|€)/i.test(text),
    returnsInfo: /(\d+[- ]day|easy|free|hassle[- ]free)\s*(returns?|refunds?|money[- ]back)|money[- ]back guarantee|return policy/i.test(text),
    trustBadges: /secure (checkout|payment)|money[- ]back|satisfaction guarantee|guaranteed|ssl|trusted by|\d[\d,]* (happy|satisfied) customers/i.test(text),
    recommendations: /you may also like|related products|frequently bought|complete the look|customers also (bought|viewed)|product-recommendations/i.test(html),
    faq: /frequently asked|faq/i.test(text),
    video: /<video\b|youtube\.com\/embed|player\.vimeo\.com|"media_type"\s*:\s*"(video|external_video)"/i.test(html),
    bnpl: BNPL.test(html),
    expressCheckout: /shopify-payment-button|dynamic-checkout|shop-pay|accelerated-checkout/i.test(html),
    stickyCart: /sticky[-_ ]?(add|atc|cart|buy)/i.test(html),
    quantityBreaks: /buy \d+.{0,20}(save|off|get)|bundle (and|&) save|volume discount/i.test(text),
    urgency: /only \d+ left|low stock|selling fast|hurry|ends in|limited (stock|time)/i.test(text),
    jsonld: jsonLdTypes(html),
    breadcrumbs: /breadcrumb/i.test(html),
    descWords: desc ? words(desc) : null,
    h1: (html.match(/<h1[\s>]/gi) || []).length,
  };
}

async function deepScan(rawUrl, opts = {}) {
  const t0 = Date.now();
  const base = normalizeUrl(rawUrl);
  const host = new URL(base).hostname;
  const skipped = [];
  const deadline = new Promise((res) => setTimeout(() => res({ ok: false, status: 0, text: '', error: 'time budget' }), BUDGET_MS));
  const fetchOne = (path, ms = FETCH_MS) => Promise.race([get(base + path, ms), deadline]);

  // Round 1: everything we can ask for straight away
  const R1 = {
    home: '/', products: '/products.json?limit=250', products2: '/products.json?limit=250&page=2', meta: '/meta.json', colls: '/collections.json?limit=250',
    refund: '/policies/refund-policy', shipping: '/policies/shipping-policy', privacy: '/policies/privacy-policy', terms: '/policies/terms-of-service',
    contactPol: '/policies/contact-information', about: '/pages/about', aboutUs: '/pages/about-us', contact: '/pages/contact', faq: '/pages/faq',
    sitemap: '/sitemap.xml', robots: '/robots.txt', best: '/collections/all?sort_by=best-selling',
  };
  const keys = Object.keys(R1);
  const res1 = Object.fromEntries((await Promise.all(keys.map((k) => fetchOne(R1[k])))).map((r, i) => [keys[i], r]));
  const html = res1.home.text || '';
  if (!res1.home.ok && !html) throw new Error(res1.home.error === 'timeout' ? 'Store timed out' : 'Store unreachable');
  const low = html.toLowerCase();

  // products
  const page1 = safeJson(res1.products.text)?.products || [];
  const page2 = page1.length >= 250 && res1.products2.ok ? safeJson(res1.products2.text)?.products || [] : [];
  const seenH = new Set();
  const plist = [...page1, ...page2].filter((p) => p && p.handle && !seenH.has(p.handle) && seenH.add(p.handle));
  if (!res1.products.ok) skipped.push('full product list');
  const meta = res1.meta.ok ? safeJson(res1.meta.text) : null;
  const colls = (res1.colls.ok && safeJson(res1.colls.text)?.collections) || [];

  // Round 2: product pages (bestseller + 2 more) and the blog feed
  let bestHandle = opts.best || null;
  if (!bestHandle && res1.best.ok) { const m = res1.best.text.match(/\/products\/([a-z0-9][a-z0-9\-_%.]*)/i); if (m) bestHandle = decodeURIComponent(m[1]).replace(/[?#].*$/, ''); }
  const handles = uniq([bestHandle, ...plist.filter((p) => (p.images || []).length).slice(0, 4).map((p) => p.handle)].filter(Boolean)).slice(0, 3);
  const blogHandle = (html.match(/href=["'](?:https?:\/\/[^"']+)?\/blogs\/([a-z0-9-]+)["'\/]/i) || [])[1] || null;
  const r2 = await Promise.all([
    ...handles.map((h) => fetchOne('/products/' + encodeURIComponent(h), 4500)),
    blogHandle ? fetchOne(`/blogs/${blogHandle}.atom`, 4000) : Promise.resolve(null),
    fetchOne('/collections/' + encodeURIComponent((colls.find((c) => c.handle !== 'all' && c.products_count > 0) || colls[0] || {}).handle || 'all'), 4000),
  ]);
  const pdps = handles.map((h, i) => (r2[i] && r2[i].ok ? pdpFacts(r2[i].text, `${base}/products/${h}`) : (skipped.push(`product page ${h}`), null))).filter(Boolean);
  const blogRes = r2[handles.length];
  const collRes = r2[handles.length + 1];

  /* ---------- homepage ---------- */
  const text = stripTags(html);
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  const imgsNoAlt = imgs.filter((t) => !/\salt=["'][^"']+["']/i.test(t)).length;
  const t = title(html);
  const desc = metaContent(html, 'name', 'description') || '';
  const theme = themeInfo(html);
  const themeKey = (theme?.schema || theme?.name || '').toLowerCase();
  const socials = {};
  [['Instagram', /instagram\.com\/([a-z0-9._]+)/i], ['TikTok', /tiktok\.com\/@([a-z0-9._]+)/i], ['Facebook', /facebook\.com\/([a-z0-9.\-]+)/i], ['YouTube', /youtube\.com\/(@?[a-z0-9._\-]+)/i], ['Pinterest', /pinterest\.[a-z.]+\/([a-z0-9_]+)/i], ['X / Twitter', /(?:twitter|x)\.com\/([a-z0-9_]+)/i]]
    .forEach(([k, re]) => { const m = html.match(re); if (m && !/sharer|share|intent|plugins|dialog|home$/.test(m[1])) socials[k] = m[1]; });
  const home = {
    title: t, titleLen: t.length, desc, descLen: desc.length,
    h1s: (html.match(/<h1[^>]*>[\s\S]*?<\/h1>/gi) || []).map((h) => stripTags(h)).filter(Boolean).slice(0, 4),
    ogImage: !!metaContent(html, 'property', 'og:image'),
    favicon: /<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(html) && !/cdn\.shopify\.com\/shopifycloud\/[^"']*favicon/i.test(html),
    logoImage: /<img[^>]+(class|alt)=["'][^"']*logo[^"']*["']/i.test(html) || /header__heading-logo|site-header__logo-image|logo-image/i.test(html),
    lang: (html.match(/<html[^>]+lang=["']([^"']+)/i) || [])[1] || null,
    hreflang: (html.match(/hreflang=/gi) || []).length,
    canonical: /<link[^>]+rel=["']canonical["']/i.test(html),
    jsonld: jsonLdTypes(html),
    sections: sectionTypes(html),
    nav: navLabels(html),
    search: /type=["']search["']|\/search["'?]|predictive-search/i.test(html),
    currencySelector: /localization_form|currency[-_ ]?(selector|switcher|picker)|country[-_ ]?(selector|picker)/i.test(html),
    announcement: clean((html.match(/class=["'][^"']*announcement[^"']*["'][^>]*>([\s\S]{0,400}?)<\/(div|p|span|a)>/i) || [])[1] ? stripTags((html.match(/class=["'][^"']*announcement[^"']*["'][^>]*>([\s\S]{0,400}?)<\/(div|p|span|a)>/i) || [])[1]) : '').slice(0, 120),
    newsletter: /newsletter|subscribe|contact\[email\]|klaviyo-form|signup/i.test(html),
    payIcons: uniq(PAY_ICONS.filter((p) => new RegExp(`(icon[-_]${p}|payment[-_]icon[^"']*${p}|<title[^>]*>${p.replace('_', ' ')})`, 'i').test(html))).map((p) => p.replace(/_/g, ' ')),
    trustText: /secure (checkout|payment)|money[- ]back|satisfaction guarantee|\d[\d,]* (happy|satisfied) customers|free returns|as seen (in|on)/i.test(text),
    testimonials: /testimonial|what (our )?customers (say|are saying)|reviews?\b.{0,20}(from|by) (our )?customers|★★★★/i.test(html),
    chat: detect(low, CHAT_APPS),
    words: (text.match(/\S+/g) || []).length,
    images: imgs.length, imagesNoAlt: imgsNoAlt,
    heroVideo: /<video\b|youtube\.com\/embed|player\.vimeo\.com/i.test(html),
    socials,
    freeShipping: ((text.match(/free (shipping|delivery)[^.!|]{0,40}/i) || [])[0] || '').replace(/\s+[A-Z][\s\S]*$/, '').trim(),
    bnpl: BNPL.test(html),
    cookieBanner: /cookie[- ]?(consent|banner|notice)|we use cookies/i.test(html),
  };

  /* ---------- catalogue ---------- */
  const cleanName = (p) => clean(p.title).slice(0, 60);
  const priceOf = (p) => Math.min(...(p.variants || []).map((v) => parseFloat(v.price)).filter((n) => !isNaN(n) && n > 0));
  const dupMap = {};
  plist.forEach((p) => { const k = clean(p.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (k) (dupMap[k] = dupMap[k] || []).push(cleanName(p)); });
  const prices = plist.map(priceOf).filter((n) => isFinite(n));
  const allVariants = plist.flatMap((p) => p.variants || []);
  const dates = plist.map((p) => Date.parse(p.published_at || p.created_at)).filter((n) => !isNaN(n));
  const products = {
    scanned: plist.length,
    total: meta?.published_products_count ?? null,
    onePhoto: plist.filter((p) => (p.images || []).length === 1).map(cleanName),
    fewPhotos: plist.filter((p) => (p.images || []).length > 0 && (p.images || []).length < 3).map(cleanName),
    noImage: plist.filter((p) => !(p.images || []).length).map(cleanName),
    noDesc: plist.filter((p) => words(p.body_html) < 5).map(cleanName),
    shortDesc: plist.filter((p) => { const w = words(p.body_html); return w >= 5 && w < 50; }).map(cleanName),
    soldOut: plist.filter((p) => (p.variants || []).length && p.variants.every((v) => v.available === false)).map(cleanName),
    dup: Object.values(dupMap).filter((a) => a.length > 1).map((a) => `${a[0]} (×${a.length})`),
    shortTitle: plist.filter((p) => clean(p.title).split(/\s+/).length <= 2).map(cleanName),
    longTitle: plist.filter((p) => clean(p.title).length > 80).map(cleanName),
    noAltPct: pct(plist.flatMap((p) => p.images || []).filter((i) => !i.alt || !String(i.alt).trim()).length, plist.flatMap((p) => p.images || []).length),
    lowResPct: pct(plist.flatMap((p) => p.images || []).filter((i) => i.width && i.width < 800).length, plist.flatMap((p) => p.images || []).length),
    avgPhotos: plist.length ? +(plist.reduce((s, p) => s + (p.images || []).length, 0) / plist.length).toFixed(1) : 0,
    avgDescWords: plist.length ? Math.round(plist.reduce((s, p) => s + words(p.body_html), 0) / plist.length) : 0,
    types: uniq(plist.map((p) => clean(p.product_type)).filter(Boolean)).slice(0, 12),
    vendors: uniq(plist.map((p) => clean(p.vendor)).filter(Boolean)).length,
    priceMin: prices.length ? Math.min(...prices) : null,
    priceMax: prices.length ? Math.max(...prices) : null,
    priceMedian: prices.length ? median(prices) : null,
    endings99Pct: pct(prices.filter((n) => /\.(99|95|97)$/.test(n.toFixed(2))).length, prices.length),
    roundPct: pct(prices.filter((n) => Number.isInteger(n)).length, prices.length),
    onSalePct: pct(plist.filter((p) => (p.variants || []).some((v) => v.compare_at_price && parseFloat(v.compare_at_price) > parseFloat(v.price))).length, plist.length),
    bigDiscountPct: pct(plist.filter((p) => (p.variants || []).some((v) => v.compare_at_price && parseFloat(v.compare_at_price) >= parseFloat(v.price) * 2)).length, plist.length),
    variantsNoImagePct: pct(allVariants.filter((v) => !v.featured_image).length, allVariants.length),
    multiVariant: plist.filter((p) => (p.variants || []).length > 1).length,
    newestAt: dates.length ? new Date(Math.max(...dates)).toISOString() : null,
    oldestAt: dates.length ? new Date(Math.min(...dates)).toISOString() : null,
    top: plist.filter((p) => (p.images || []).length).slice(0, 8).map((p) => ({
      title: cleanName(p), handle: p.handle, photos: (p.images || []).length, descWords: words(p.body_html), price: isFinite(priceOf(p)) ? priceOf(p) : null,
      image: ((p.images || [])[0] || {}).src || null, soldOut: (p.variants || []).length > 0 && p.variants.every((v) => v.available === false),
    })),
  };
  // bestseller first
  if (bestHandle) { const i = products.top.findIndex((x) => x.handle === bestHandle); const bp = plist.find((p) => p.handle === bestHandle); if (i > 0) products.top.unshift(products.top.splice(i, 1)[0]); else if (i < 0 && bp && (bp.images || []).length) products.top.unshift({ title: cleanName(bp), handle: bp.handle, photos: bp.images.length, descWords: words(bp.body_html), price: isFinite(priceOf(bp)) ? priceOf(bp) : null, image: bp.images[0].src, soldOut: false }); }
  products.bestHandle = bestHandle;

  const collections = {
    count: colls.filter((c) => c.handle !== 'all' && c.handle !== 'frontpage').length,
    titles: colls.filter((c) => c.handle !== 'all' && c.handle !== 'frontpage').map((c) => clean(c.title)).slice(0, 20),
    empty: colls.filter((c) => c.products_count === 0 && c.handle !== 'frontpage').map((c) => clean(c.title)).slice(0, 10),
    noImage: colls.filter((c) => !c.image && c.handle !== 'frontpage' && c.handle !== 'all').length,
    noDesc: colls.filter((c) => words(c.body_html) < 5 && c.handle !== 'frontpage' && c.handle !== 'all').length,
    pageOk: !!(collRes && collRes.ok),
    filters: collRes && collRes.ok ? /facet|filter\.v\.|filter-form|sort_by/i.test(collRes.text) : null,
  };

  /* ---------- policies & pages ---------- */
  const pol = (r) => {
    if (!r || r.status === 0) return null;
    const ok = r.ok && /\/policies\//.test(r.url || '');
    if (!ok) return { ok: false };
    const body = stripTags((r.text.match(/<div[^>]+class=["'][^"']*(shopify-policy__body|rte)[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>/i) || [])[2] || r.text);
    return { ok: true, words: (body.match(/\S+/g) || []).length, placeholder: PLACEHOLDER.test(body) };
  };
  const policies = { refund: pol(res1.refund), shipping: pol(res1.shipping), privacy: pol(res1.privacy), terms: pol(res1.terms), contact: pol(res1.contactPol) };
  const aboutR = res1.about.ok ? res1.about : res1.aboutUs.ok ? res1.aboutUs : null;
  const contactText = stripTags((res1.contact.ok ? res1.contact.text : '') + ' ' + (res1.contactPol.ok ? res1.contactPol.text : '') + ' ' + html.slice(-30000));
  const pages = {
    about: aboutR ? { ok: true, words: words(aboutR.text.match(/<main[\s\S]*?<\/main>/i)?.[0] || aboutR.text) } : (res1.about.status === 0 && res1.aboutUs.status === 0 ? null : { ok: false }),
    contact: res1.contact.ok ? { ok: true, form: /<form[^>]+contact|contact\[body\]|form_type=["']?contact/i.test(res1.contact.text) } : (res1.contact.status === 0 ? null : { ok: false }),
    faq: res1.faq.ok ? { ok: true } : (res1.faq.status === 0 ? null : { ok: false }),
  };
  const contact = {
    emails: extractEmails((res1.contact.text || '') + (res1.contactPol.text || '') + html).slice(0, 4),
    phones: phoneNumbers(contactText),
    address: /\b\d{1,5}\s+[A-Z][a-z]+(\s[A-Z][a-z]+)*\s+(Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Way|Court|Ct)\b/.test(contactText),
  };

  /* ---------- blog & SEO files ---------- */
  let blog = { handle: blogHandle, posts: 0, lastAt: null };
  if (blogRes && blogRes.ok) {
    const entries = blogRes.text.match(/<entry>[\s\S]*?<\/entry>/gi) || [];
    const ds = entries.map((e) => Date.parse((e.match(/<published>([^<]+)/) || [])[1])).filter((n) => !isNaN(n));
    blog = { handle: blogHandle, posts: entries.length, lastAt: ds.length ? new Date(Math.max(...ds)).toISOString() : null };
  } else if (blogHandle) skipped.push('blog feed');
  const seo = {
    sitemap: res1.sitemap.status === 0 ? null : !!(res1.sitemap.ok && /<(urlset|sitemapindex)/i.test(res1.sitemap.text)),
    robots: res1.robots.status === 0 ? null : !!res1.robots.ok,
    robotsBlocksAll: res1.robots.ok ? /user-agent:\s*\*\s*[\r\n]+\s*disallow:\s*\/\s*$/im.test(res1.robots.text) : false,
  };

  /* ---------- theme ---------- */
  const themeFacts = {
    name: theme?.name || null, schema: theme?.schema || null,
    free: FREE_THEMES.some((v) => themeKey === v || themeKey.startsWith(v + ' ')),
    vintage: VINTAGE_THEMES.some((v) => themeKey === v || themeKey.startsWith(v + ' ')),
    os2: sectionTypes(html).length > 0 || /shopify-section-template--/i.test(html),
  };

  Object.entries(res1).forEach(([k, r]) => { if (r && r.error === 'time budget') skipped.push(k); });
  return {
    ok: true, v: 1, at: new Date().toISOString(), ms: Date.now() - t0, url: base, domain: host,
    theme: themeFacts, home, products, collections, pdps, policies, pages, contact, blog, seo,
    currency: meta?.currency || null, country: meta?.country || null,
    skipped: uniq(skipped),
  };
}

async function handle(rawUrl, opts) {
  try {
    return { statusCode: 200, body: await deepScan(rawUrl, opts) };
  } catch (e) {
    return { statusCode: 200, body: { ok: false, error: e.message || 'Deep scan failed' } };
  }
}

module.exports = { handle, deepScan };
