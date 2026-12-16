/* NitroSend: external store audit report (PDF)
 * Builds a 3-5 page branded audit from NitroSend's store analysis:
 * cover + external-analysis note + scorecard, the issues (why + fix), roadmap, commission offer.
 * Works without AI. With the user's own AI key, AI rewrites the summary and issues for that store.
 */
(function (global) {
  'use strict';

  const P = () => global.Pitches;
  const pctTxt = (n) => `${Math.round(n)}%`;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|live|aol|icloud|proton(mail)?|ymail|mail)\.[a-z.]+$/i;

  /* ---------------- Issue catalog (client-facing wording) ---------------- */
  // each: area, title(a,c), why(a,c), fix(a,c), phrase (short, for emails)
  const ISSUES = {
    no_video: {
      area: 'media',
      title: (a, c) => `No product video on ${c.hasProduct ? 'the ' + c.product + ' page' : 'your product pages'}`,
      why: () => 'Shoppers can\'t touch the product, so video is the closest thing to holding it. Product pages with short videos usually keep visitors longer and answer questions photos can\'t, like size, texture and how it works.',
      fix: (a, c) => `Add 2-3 short, phone-style videos (15-30 seconds) to ${c.hasProduct ? 'the ' + c.product : 'your bestseller'} first, showing it in use. The same clips can be reused on TikTok, Instagram Reels and ads.`,
      phrase: (a, c) => `there's no product video on ${c.hasProduct ? 'the ' + c.product : 'your bestseller'}`,
    },
    few_photos_bestseller: {
      area: 'media',
      title: (a, c) => `${c.hasProduct ? 'The ' + c.product : 'Your bestseller'} has only ${plural(a.bestseller?.photos ?? 0, 'photo')}`,
      why: () => 'With one or two photos, shoppers have to guess the details, and guessing makes people leave. Most strong product pages show 5 to 8 images: angles, close-ups, scale and the product in use.',
      fix: () => 'Add lifestyle shots, close-ups of materials and details, a size or scale shot, and a photo of the product being used.',
      phrase: (a, c) => `${c.hasProduct ? 'the ' + c.product : 'your bestseller'} has only ${plural(a.bestseller?.photos ?? 0, 'photo')}`,
    },
    few_photos_catalog: {
      area: 'media',
      title: (a) => `${pctTxt(a.catalog?.fewPhotosPct || 0)} of products have fewer than 3 photos`,
      why: () => 'Thin galleries make products look less trustworthy and leave shoppers with unanswered questions.',
      fix: () => 'Bring every product up to at least 4 photos, starting with the best sellers: main shot, angles, detail close-up and a lifestyle image.',
      phrase: () => 'many products have fewer than 3 photos',
    },
    low_res: {
      area: 'media',
      title: (a) => `${pctTxt(a.catalog?.lowResPct || 0)} of product images are low resolution`,
      why: () => 'Small images look blurry on phones and when shoppers zoom in, which makes the store feel less premium.',
      fix: () => 'Replace or enhance images to at least 1600px wide, with consistent lighting and background.',
      phrase: () => 'a lot of product images are low resolution',
    },
    mixed_ratios: {
      area: 'design',
      title: () => 'Product images use mixed shapes and sizes',
      why: () => 'When product photos are different shapes, collection pages look uneven and less professional.',
      fix: () => 'Crop all main product images to one ratio (square or 4:5) with the same background style.',
      phrase: () => 'product images use mixed sizes',
    },
    slow_mobile: {
      area: 'speed',
      title: (a) => `Slow mobile loading (speed score about ${a.speed?.score ?? '?'}/100)`,
      why: () => 'Most shoppers browse on their phones. Every extra second of loading loses visitors before they even see a product.',
      fix: () => 'Compress images, lazy-load media below the fold, remove unused apps and scripts, and defer non-essential code.',
      phrase: () => 'the store loads slowly on phones',
    },
    app_bloat: {
      area: 'speed',
      title: (a) => `${a.speed?.appScripts || 'Many'} app scripts load on the homepage`,
      why: () => 'Each app adds code that every visitor has to download, which slows the store down, especially on mobile data.',
      fix: () => 'Review installed apps, remove the ones not in use, and leftover code from apps that were deleted.',
      phrase: () => 'a lot of app scripts slow the store down',
    },
    thin_desc_bestseller: {
      area: 'product',
      title: (a, c) => `Short description on ${c.hasProduct ? 'the ' + c.product : 'your bestseller'} (${a.bestseller?.descWords ?? 0} words)`,
      why: () => 'The description is where shoppers decide. A short one leaves out benefits, sizing, materials and care, so people leave to look elsewhere.',
      fix: () => 'Rewrite it around benefits first, then the key details in short bullet points: size, materials, what\'s included, shipping and returns.',
      phrase: (a, c) => `the description on ${c.hasProduct ? 'the ' + c.product : 'your bestseller'} is very short`,
    },
    thin_desc_catalog: {
      area: 'product',
      title: (a) => `${pctTxt(a.catalog?.thinDescPct || 0)} of products have short descriptions`,
      why: () => 'Short descriptions don\'t answer shoppers\' questions and give Google little to rank.',
      fix: () => 'Add benefit-led descriptions with clear details to every product, starting with the best sellers.',
      phrase: () => 'most product descriptions are very short',
    },
    no_reviews: {
      area: 'trust',
      title: () => 'No customer reviews showing',
      why: () => 'Reviews are the first thing many shoppers look for. Without them, new visitors have no proof that other people bought and liked the product.',
      fix: () => 'Install a reviews app, import any existing reviews, and set up automatic review requests after delivery, with photo reviews if possible.',
      phrase: () => 'there are no customer reviews showing',
    },
    no_email_capture: {
      area: 'marketing',
      title: () => 'No email signup or email marketing set up',
      why: () => 'Most visitors don\'t buy on their first visit. Without an email signup, they leave and never hear from the store again.',
      fix: () => 'Add a signup pop-up with a small welcome offer, plus a welcome series and an abandoned-cart email.',
      phrase: () => 'there\'s no email signup to bring visitors back',
    },
    no_upsell: {
      area: 'conversion',
      title: () => 'No bundles, upsells or "frequently bought together"',
      why: () => 'Bundles and add-ons are one of the easiest ways to raise the value of each order from people who are already buying.',
      fix: () => 'Add product bundles and a "complete the look" or "frequently bought together" section on product and cart pages.',
      phrase: () => 'there are no bundles or upsells',
    },
    no_christmas: {
      area: 'marketing',
      title: () => 'No seasonal or holiday shopping section',
      why: () => 'Seasonal shoppers look for gift guides and holiday collections. Without them, the store misses its busiest buying periods.',
      fix: () => 'Create a gift or seasonal collection, a homepage banner and a short campaign ahead of the next big holiday.',
      phrase: () => 'there\'s no holiday or gift section',
    },
    no_pixels: {
      area: 'marketing',
      title: () => 'No Meta or TikTok ad tracking pixel',
      why: () => 'Without tracking pixels, the store can\'t retarget visitors or measure which ads and posts actually bring sales.',
      fix: () => 'Install the Meta and TikTok pixels through their official Shopify apps so every visit and sale is tracked.',
      phrase: () => 'there\'s no ad tracking set up',
    },
    old_theme: {
      area: 'design',
      title: (a) => `Older theme${a.design?.theme ? ' (' + a.design.theme + ')' : ''}`,
      why: () => 'Older themes are usually slower, harder to update and miss newer Shopify features shoppers now expect.',
      fix: () => 'Move to a modern Online Store 2.0 theme and rebuild the key pages with the store\'s branding.',
      phrase: () => 'the store runs on an older theme',
    },
    myshopify: {
      area: 'design',
      title: () => 'The store still uses a .myshopify.com address',
      why: () => 'A myshopify address looks unfinished to shoppers and lowers trust at checkout.',
      fix: () => 'Connect a custom domain (about $10-15 a year) and set it as the main address.',
      phrase: () => 'the store still uses its myshopify address',
    },
    sold_out: {
      area: 'conversion',
      title: (a) => `${pctTxt(a.catalog?.soldOutPct || 0)} of products are sold out`,
      why: () => 'Landing on sold-out products is frustrating and makes the store look inactive.',
      fix: () => 'Hide or move sold-out products to the end of collections, and add a "notify me when back" button.',
      phrase: () => 'a lot of products are sold out',
    },
    no_express: {
      area: 'conversion',
      title: () => 'No express checkout buttons on product pages',
      why: () => 'Shop Pay, Apple Pay and Google Pay let shoppers buy in a couple of taps. Without them, more people drop off at checkout.',
      fix: () => 'Turn on dynamic checkout buttons in the theme and enable Shop Pay, Apple Pay and Google Pay.',
      phrase: () => 'there are no express checkout buttons',
    },
    weak_seo: {
      area: 'seo',
      title: () => 'Missing SEO basics',
      why: (a) => `Google relies on page descriptions and image text to understand a store.${!a.design?.metaDescription ? ' The homepage has no meta description.' : ''}${(a.catalog?.noAltPct || 0) >= 60 ? ` ${pctTxt(a.catalog.noAltPct)} of images have no alt text.` : ''}`,
      fix: () => 'Write meta titles and descriptions for the homepage, collections and top products, and add alt text to images.',
      phrase: () => 'some SEO basics are missing',
    },
    weak_titles: {
      area: 'seo',
      title: (a) => `${pctTxt(a.catalog?.shortTitlePct || 0)} of product titles are only one or two words`,
      why: () => 'Very short titles don\'t tell shoppers or Google what the product is, so they show up in fewer searches.',
      fix: () => 'Use clear, descriptive titles: product type, key feature and variant, for example "Linen Throw Pillow Cover, 18x18".',
      phrase: () => 'many product titles are very short',
    },
    // extra trust checks (computed here, not by the pitch engine)
    missing_policies: {
      area: 'trust',
      title: (a) => `Missing store policies: ${missingPolicies(a).join(', ')}`,
      why: () => 'Shoppers check refund and shipping policies before buying from a store they don\'t know. Missing policies are a common reason people don\'t complete a first order.',
      fix: () => 'Add clear refund, shipping, privacy and terms pages in Shopify settings, and link them in the footer.',
      phrase: () => 'some store policies are missing',
    },
    freemail_contact: {
      area: 'trust',
      title: (a) => `Contact email is a personal address (${freeMail(a)})`,
      why: () => 'A personal Gmail or Yahoo address makes the business look less established, especially to first-time buyers.',
      fix: (a) => `Set up a branded email like support@${(a.domain || 'yourstore.com').replace(/^www\./, '')} and use it across the store.`,
      phrase: () => 'the contact email is a personal address',
    },
    dup_products: {
      area: 'product',
      title: (a) => `${plural(a.catalog?.dupTitles || 0, 'product title')} appear more than once`,
      why: () => 'Duplicate listings confuse shoppers, split reviews and sales between copies, and can hurt how the store ranks on Google.',
      fix: () => 'Merge duplicates into one product with variants, and redirect the old links.',
      phrase: () => 'some products are listed more than once',
    },
    no_about: {
      area: 'trust',
      title: () => 'No About page found',
      why: () => 'People like to know who they\'re buying from. An About page with a real story builds trust quickly.',
      fix: () => 'Add a short About page: who runs the store, why it started, and a photo if possible.',
      phrase: () => 'there\'s no About page',
    },
  };

  function missingPolicies(a) {
    const p = a.trust?.policies;
    if (!p) return [];
    return [['refund', 'refund'], ['shipping', 'shipping'], ['privacy', 'privacy'], ['terms', 'terms of service']].filter(([k]) => p[k] === false).map(([, t]) => t);
  }
  function freeMail(a) { return (a.emails || []).find((e) => FREE_MAIL.test(e)) || ''; }
  function ownEmails(a) { return (a.emails || []).filter((e) => !FREE_MAIL.test(e)); }

  /** All issues for the audit: the analyzer's issues plus extra trust checks. */
  function allIssues(a) {
    const list = (a.issues || []).filter((i) => ISSUES[i.key]).map((i) => ({ key: i.key, severity: i.severity }));
    const have = new Set(list.map((i) => i.key));
    const push = (key, severity) => { if (!have.has(key)) { list.push({ key, severity }); have.add(key); } };
    if (missingPolicies(a).length) push('missing_policies', 60 + missingPolicies(a).length * 4);
    if (freeMail(a) && !ownEmails(a).length) push('freemail_contact', 58);
    if ((a.catalog?.dupTitles || 0) >= 2) push('dup_products', 56);
    if (a.trust && a.trust.about === false) push('no_about', 40);
    return list.sort((x, y) => y.severity - x.severity);
  }

  /* ---------------- Scorecard ---------------- */
  const AREAS = [
    ['speed', 'Mobile speed'],
    ['product', 'Product pages'],
    ['media', 'Photos & video'],
    ['trust', 'Trust & reviews'],
    ['seo', 'SEO basics'],
    ['marketing', 'Marketing & tracking'],
    ['conversion', 'Conversion tools'],
    ['design', 'Branding & design'],
  ];
  const clamp = (n) => Math.max(2, Math.min(10, Math.round(n)));
  function scores(a) {
    const bs = a.bestseller || {}, cat = a.catalog || {}, d = a.design || {};
    const s = {};
    s.speed = clamp((a.speed?.score ?? 50) / 10);
    let pr = 8;
    if (bs.descWords != null) pr -= bs.descWords < 30 ? 3 : bs.descWords < 60 ? 2 : 0;
    if (cat.thinDescPct >= 50) pr -= 2;
    if (cat.shortTitlePct >= 50) pr -= 1;
    if ((cat.dupTitles || 0) >= 2) pr -= 1;
    if (bs.metaDescription) pr += 1;
    s.product = clamp(pr);
    let me = 8;
    if (bs.photos != null && bs.photos < 3) me -= 3; else if (cat.fewPhotosPct >= 50) me -= 2;
    if (!((bs.videos || 0) > 0 || (a.apps?.video || []).length || d.heroVideo)) me -= 2;
    if (cat.lowResPct >= 30) me -= 1;
    if (cat.mixedRatiosPct >= 35) me -= 1;
    s.media = clamp(me);
    let tr = 9;
    const hasReviews = (a.apps?.reviews || []).length || (bs.reviewCount || 0) > 0;
    if (!hasReviews) tr -= 3;
    tr -= Math.min(3, missingPolicies(a).length);
    if (freeMail(a) && !ownEmails(a).length) tr -= 1;
    if (a.trust && a.trust.about === false) tr -= 1;
    if (!d.customDomain) tr -= 1;
    s.trust = clamp(tr);
    let se = 9;
    if (!d.metaDescription) se -= 2;
    if (cat.noAltPct >= 60) se -= 2;
    if (!d.h1) se -= 1;
    if (!d.ogImage) se -= 1;
    if (cat.shortTitlePct >= 50) se -= 1;
    s.seo = clamp(se);
    let mk = 9;
    if (!(a.apps?.email || []).length) mk -= 3;
    if (!(a.pixels?.meta || a.pixels?.tiktok)) mk -= 2;
    const soc = Object.keys(a.socials || {}).length;
    if (soc === 0) mk -= 2; else if (soc < 2) mk -= 1;
    if (a.christmas && !a.christmas.ready) mk -= 1;
    s.marketing = clamp(mk);
    let cv = 9;
    if (!(a.apps?.upsell || []).length) cv -= 2;
    if (!a.conversion?.expressCheckout) cv -= 2;
    if (!a.conversion?.freeShipping) cv -= 1;
    if (cat.soldOutPct >= 30) cv -= 2;
    if (!d.announcementBar) cv -= 1;
    s.conversion = clamp(cv);
    s.design = clamp((d.score ?? 60) / 10);
    return AREAS.map(([k, label]) => ({ k, label, score: s[k] }));
  }

  /* ---------------- Build the audit model ---------------- */
  const SEV = (n) => (n >= 68 ? 'High' : n >= 52 ? 'Medium' : 'Low');

  function build(a, lead, settings) {
    const c = P().ctx(a, lead?.email || '', settings);
    const b = { ...(settings.brand || {}) };
    const d = { ...P().Deals.DEFAULTS, ...(settings.deal || {}) };
    const sc = scores(a);
    const overall = Math.round((sc.reduce((x, y) => x + y.score, 0) / sc.length) * 10) / 10;
    const ranked = allIssues(a);
    const pi = ranked.findIndex((i) => i.key === lead?.issueKey);
    if (pi > 0) ranked.unshift(ranked.splice(pi, 1)[0]); // what you pitched comes first
    const issues = ranked.slice(0, 7).map((i) => {
      const t = ISSUES[i.key];
      return { key: i.key, on: true, sev: SEV(i.severity), area: t.area, title: t.title(a, c), why: t.why(a, c), fix: t.fix(a, c) };
    });
    const weakest = [...sc].sort((x, y) => x.score - y.score).slice(0, 2).map((x) => x.label.toLowerCase().replace('seo', 'SEO'));
    const strongest = [...sc].sort((x, y) => y.score - x.score)[0];
    const name = b.name || String(settings.signature || '').split('\n')[0].trim() || 'Your name';
    const video = /ugc|video/i.test(`${lead?.service || ''} ${lead?.issueKey || ''}`);
    const deliver = d.deliverables && d.deliverables.trim()
      ? d.deliverables.trim().replace(/\.$/, '')
      : video ? 'fix the issues in this report and create short videos for your best products' : `fix the issues in this report${lead?.service ? ', starting with ' + lead.service.toLowerCase() : ''}`;
    return {
      v: 1,
      store: c.store,
      url: a.url || `https://${a.domain}`,
      domain: a.domain,
      date: new Date().toISOString().slice(0, 10),
      by: name,
      agency: b.agency || '',
      tagline: b.tagline || '',
      color: b.color || '#2563EB',
      logo: b.logo || '',
      overall,
      scores: sc,
      summary: `${c.store} ${overall >= 6.5 ? 'has a solid base to build on' : 'has real potential'}${strongest ? `, with ${strongest.label.toLowerCase()} as its strongest area` : ''}. This external review found ${plural(issues.length, 'issue')} that are likely holding sales back, mainly in ${weakest.join(' and ')}. Each one is explained below with a clear fix. Most of them can be fixed quickly, and together they make the store faster, more trustworthy and easier to buy from.`,
      note: 'This is an external analysis: everything here is based on what any visitor can see on the live store. An internal analysis, through Shopify\'s collaborator access (no password needed), is the next step to confirm these findings and check sales data, apps and settings before any work starts.',
      issues,
      roadmap: [
        ['Internal analysis', 'Collaborator access to confirm the findings and check sales data, apps and settings.'],
        ['Quick fixes', 'Fix the top issues in this report, starting with the biggest ones.'],
        [video ? 'Videos & content' : 'Growth work', video ? 'Short product videos for the store, TikTok, Reels and ads.' : 'Ongoing improvements to bring in more traffic and sales.'],
        ['Track & grow', 'Monthly results review: tracked sales, what\'s working, what\'s next.'],
      ],
      offer: `Here's my offer: I'll ${deliver}, with no upfront cost. Instead, I earn ${d.pct}% of the sales my work brings in for the first ${d.months} months. If it doesn't bring in sales, you don't pay any commission. It's low risk for you, and it means I only do well when ${c.store} does well.`,
      terms: termRows(d),
      next: `Would you like to go ahead? If this sounds good to you, just reply and let me know. From there, we'll start with the internal analysis and put everything in a simple one-page agreement.`,
      ai: false,
    };
  }
  function termRows(d) {
    const track = { code: 'Tracked link / discount code: only sales from my work count', baseline: 'Growth above your average monthly sales before we start', all: `${d.pct}% of total store sales during the partnership` }[d.tracking] || '';
    return [
      ['Upfront cost', d.feeOn && String(d.fee).trim() ? `${String(d.fee).trim()} one-time setup fee` : 'None'],
      ['Commission', `${d.pct}% of the sales my work brings in`],
      ['Length', `${d.months} months, then we review together`],
      ['How sales are counted', track],
      ['Payment', `${d.schedule === 'biweekly' ? 'Every two weeks' : 'Monthly'} via ${d.methods || 'PayPal, Wise or bank transfer'}`],
      ['Exit', `Either side can stop with ${d.notice} days' notice`],
    ];
  }

  /** Short phrases for emails: the top N issues */
  function phrases(a, lead, settings, n = 2) {
    if (!a || !a.ok) return [];
    const c = P().ctx(a, lead?.email || '', settings);
    const list = allIssues(a);
    const first = list.findIndex((i) => i.key === lead?.issueKey);
    if (first > 0) list.unshift(list.splice(first, 1)[0]);
    const out = list.slice(0, n).map((i) => ISSUES[i.key].phrase(a, c));
    // don't name the same product twice
    const pn = c.hasProduct ? `the ${c.product}` : null;
    if (pn && out[0] && out[0].includes(pn)) for (let k = 1; k < out.length; k++) out[k] = out[k].replace(`on ${pn}`, 'on it').replace(pn, 'it');
    return out;
  }

  /* ---------------- AI rewrite (user's own key) ---------------- */
  async function aiEnhance(model, a, lead, settings, key) {
    const ai = settings.ai || {};
    const provider = ai.provider || 'claude';
    const mdl = ai.model || P().AI.PROVIDERS[provider].defaultModel;
    const data = {
      store: model.store, domain: a.domain, niche: a.niche, theme: a.design?.theme, productCount: a.productCount,
      bestseller: a.bestseller ? { name: a.bestseller.title, photos: a.bestseller.photos, videos: a.bestseller.videos, descWords: a.bestseller.descWords, reviews: a.bestseller.reviewCount } : null,
      homepage: a.pages?.home || null, productPage: a.pages?.product || null,
      scores: model.scores.map((s) => `${s.label}: ${s.score}/10`),
      issues: model.issues.filter((i) => i.on).map((i) => ({ key: i.key, severity: i.sev, finding: i.title, why: i.why, fix: i.fix })),
    };
    const system = [
      'You write the text of an external Shopify store audit that a freelancer sends to the store owner.',
      'Only use the findings and data provided. Never invent numbers, sales figures, results or facts about the store.',
      'Tone: professional, warm, clear, persuasive but honest. Plain English a store owner understands. No jargon, no emojis, no exclamation marks.',
      'For each issue: a clear title (under 12 words), "why" (1-2 sentences on how it costs sales, specific to this store), "fix" (1-2 sentences, concrete).',
      'Summary: 2-3 sentences. Start with something genuinely good about the store, then the main problems, then that they are fixable.',
      'Return ONLY JSON: {"summary": "...", "issues": [{"key": "same key as given", "title": "...", "why": "...", "fix": "..."}]}',
    ].join('\n');
    const raw = await P().AI.call(provider, key, mdl, system, `STORE DATA:\n${JSON.stringify(data)}`);
    const m = String(raw || '').match(/\{[\s\S]*\}/);
    let j = {};
    try { j = JSON.parse(m ? m[0] : '{}'); } catch {}
    if (!j.summary && !Array.isArray(j.issues)) throw new Error('The AI returned an empty audit');
    const out = { ...model, ai: true };
    if (j.summary) out.summary = String(j.summary).trim();
    if (Array.isArray(j.issues)) {
      const byKey = Object.fromEntries(j.issues.filter((x) => x && x.key).map((x) => [x.key, x]));
      out.issues = model.issues.map((i) => (byKey[i.key] ? { ...i, title: String(byKey[i.key].title || i.title).trim(), why: String(byKey[i.key].why || i.why).trim(), fix: String(byKey[i.key].fix || i.fix).trim() } : i));
    }
    return out;
  }

  /* ---------------- PDF ---------------- */
  let jsPdfP = null;
  function loadJsPdf() {
    if (global.jspdf?.jsPDF) return Promise.resolve(global.jspdf.jsPDF);
    if (!jsPdfP) {
      jsPdfP = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
        s.onload = () => (global.jspdf?.jsPDF ? res(global.jspdf.jsPDF) : rej(new Error('PDF tool failed to load')));
        s.onerror = () => { jsPdfP = null; rej(new Error('Could not load the PDF tool. Check your internet connection.')); };
        document.head.appendChild(s);
      });
    }
    return jsPdfP;
  }
  // built-in PDF fonts only cover basic Latin characters
  const T = (s) => String(s ?? '')
    .replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
    .replace(/→/g, '>').replace(/…/g, '...').replace(/ /g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ•]/g, '');
  function hexRgb(h) {
    const m = String(h || '').replace('#', '').match(/^([0-9a-f]{6})$/i);
    const n = m ? parseInt(m[1], 16) : 0x2563eb;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const scoreColor = (s) => (s >= 7 ? [22, 163, 74] : s >= 5 ? [217, 119, 6] : [220, 38, 38]);

  async function pdf(m) {
    const JsPDF = await loadJsPdf();
    const doc = new JsPDF({ unit: 'pt', format: 'a4' });
    const W = 595.28, H = 841.89, M = 48, CW = W - M * 2;
    const acc = hexRgb(m.color);
    const ink = [17, 24, 39], mute = [100, 112, 130], line = [226, 232, 240], soft = [246, 248, 251];
    let y = 0;

    const font = (size, style = 'normal', col = ink) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...col); };
    const lines = (txt, w, size, style) => { if (size) { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(size); } return doc.splitTextToSize(T(txt), w); };
    const ensure = (h) => { if (y + h > H - 60) { doc.addPage(); y = M; } };
    const para = (txt, size = 10.5, col = ink, w = CW, x = M, lh = 1.45) => {
      font(size, 'normal', col);
      for (const ln of lines(txt, w)) { ensure(size * lh); doc.text(ln, x, y); y += size * lh; }
    };
    const heading = (txt) => {
      ensure(60);
      y += 8;
      doc.setFillColor(...acc); doc.rect(M, y - 11, 4, 16, 'F');
      font(15, 'bold'); doc.text(T(txt), M + 12, y + 2);
      y += 22;
    };

    /* ---- cover band ---- */
    doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 190, 'F');
    doc.setFillColor(...acc); doc.rect(0, 190, W, 4, 'F');
    let tx = M;
    if (m.logo) {
      try {
        const props = doc.getImageProperties(m.logo);
        const lh = 46, lw = Math.min(140, (props.width / props.height) * lh);
        doc.addImage(m.logo, M, 34, lw, lh);
        tx = M; // title under the logo
      } catch {}
    }
    font(10, 'bold', [148, 163, 184]); doc.text('STORE AUDIT & GROWTH PROPOSAL', tx, m.logo ? 104 : 62);
    font(26, 'bold', [255, 255, 255]);
    const titleLines = lines(m.store, CW, 26, 'bold').slice(0, 2);
    doc.text(titleLines, tx, m.logo ? 132 : 92);
    font(10.5, 'normal', [203, 213, 225]);
    doc.text(T(`${m.domain}  ·  ${fmtDate(m.date)}`), tx, m.logo ? 132 + titleLines.length * 28 : 92 + titleLines.length * 28);

    y = 222;
    font(10, 'normal', mute); doc.text('Audited by', M, y);
    font(12, 'bold'); doc.text(T(m.by + (m.agency ? '  ·  ' + m.agency : '')), M + 58, y);
    y += 15;
    if (m.tagline) { para(m.tagline, 9.5, mute); }
    y += 10;

    /* ---- external note ---- */
    const noteL = lines(m.note, CW - 28, 9.5);
    const noteH = noteL.length * 14 + 30;
    doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(M, y, CW, noteH, 6, 6, 'FD');
    doc.setFillColor(...acc); doc.rect(M, y, 4, noteH, 'F');
    font(10, 'bold'); doc.text('Please note: this is an external analysis', M + 16, y + 18);
    font(9.5, 'normal', [55, 65, 81]); doc.text(noteL, M + 16, y + 33);
    y += noteH + 22;

    /* ---- at a glance ---- */
    heading('At a glance');
    const gx = M, gy = y;
    doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(gx, gy, 128, 128, 8, 8, 'FD');
    font(9, 'bold', mute); doc.text('OVERALL SCORE', gx + 64, gy + 26, { align: 'center' });
    font(38, 'bold', scoreColor(m.overall)); doc.text(String(m.overall), gx + 64, gy + 74, { align: 'center' });
    font(10, 'normal', mute); doc.text('out of 10', gx + 64, gy + 94, { align: 'center' });
    // bars
    const bx = gx + 150, bw = CW - 150, rowH = 16;
    m.scores.forEach((s, i) => {
      const ry = gy + 6 + i * rowH;
      font(9, 'normal', [55, 65, 81]); doc.text(T(s.label), bx, ry + 8);
      const barX = bx + 112, barW = bw - 112 - 30;
      doc.setFillColor(...line); doc.roundedRect(barX, ry + 1, barW, 9, 4, 4, 'F');
      doc.setFillColor(...scoreColor(s.score)); doc.roundedRect(barX, ry + 1, Math.max(9, (barW * s.score) / 10), 9, 4, 4, 'F');
      font(9, 'bold'); doc.text(`${s.score}/10`, bx + bw, ry + 9, { align: 'right' });
    });
    y = gy + Math.max(128, m.scores.length * rowH + 6) + 24;
    para(m.summary, 10.5, [31, 41, 55]);
    y += 6;

    /* ---- issues ---- */
    const on = m.issues.filter((i) => i.on !== false);
    heading(`What I found (${on.length})`);
    on.forEach((iss, n) => {
      font(11.5, 'bold');
      const tl = lines(`${n + 1}. ${iss.title}`, CW - 80, 11.5, 'bold');
      const wl = lines(iss.why, CW - 24, 10), fl = lines(iss.fix, CW - 24, 10);
      const h = tl.length * 15 + wl.length * 14 + fl.length * 14 + 50;
      ensure(Math.min(h, 220));
      const top = y;
      doc.setDrawColor(...line); doc.setFillColor(255, 255, 255);
      // severity pill
      const sc = iss.sev === 'High' ? [220, 38, 38] : iss.sev === 'Medium' ? [217, 119, 6] : [100, 116, 139];
      doc.setFillColor(...sc); doc.roundedRect(M + CW - 62, top - 10, 62, 16, 8, 8, 'F');
      font(8, 'bold', [255, 255, 255]); doc.text(T(iss.sev.toUpperCase()), M + CW - 31, top + 1, { align: 'center' });
      font(11.5, 'bold'); doc.text(tl, M, top + 1); y = top + tl.length * 15 + 4;
      font(8.5, 'bold', acc); ensure(14); doc.text('WHY IT MATTERS', M + 12, y); y += 12;
      para(iss.why, 10, [55, 65, 81], CW - 24, M + 12, 1.4);
      y += 3;
      font(8.5, 'bold', acc); ensure(14); doc.text('HOW TO FIX IT', M + 12, y); y += 12;
      para(iss.fix, 10, [55, 65, 81], CW - 24, M + 12, 1.4);
      y += 8; doc.setDrawColor(...line); doc.line(M, y, M + CW, y); y += 18;
    });

    /* ---- roadmap ---- */
    heading('The roadmap');
    const n = m.roadmap.length, gap = 14, boxW = (CW - gap * (n - 1)) / n;
    const descL = m.roadmap.map(([, d]) => lines(d, boxW - 18, 8.5).slice(0, 8));
    const boxH = Math.max(...descL.map((l) => l.length)) * 12 + 48;
    ensure(boxH + 10);
    m.roadmap.forEach(([t], i) => {
      const x = M + i * (boxW + gap);
      doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(x, y, boxW, boxH, 6, 6, 'FD');
      doc.setFillColor(...acc); doc.circle(x + 16, y + 17, 9, 'F');
      font(9, 'bold', [255, 255, 255]); doc.text(String(i + 1), x + 16, y + 20.5, { align: 'center' });
      font(9.5, 'bold'); doc.text(lines(t, boxW - 36, 9.5, 'bold').slice(0, 2), x + 30, y + 20);
      font(8.5, 'normal', [75, 85, 99]); doc.text(descL[i], x + 9, y + 42);
      if (i < n - 1) { doc.setFillColor(...acc); const ax = x + boxW + 3, ay = y + boxH / 2; doc.triangle(ax, ay - 5, ax, ay + 5, ax + 8, ay, 'F'); }
    });
    y += boxH + 24;

    /* ---- offer ---- */
    {
      const offerH = 40 + lines(m.offer, CW, 10.5).length * 15.3 + m.terms.reduce((h, [, v]) => h + Math.max(24, lines(v, CW - 150, 9.5).length * 13 + 11), 0) + lines(m.next, CW - 28, 10.5, 'bold').length * 14 + 70;
      if (y + offerH > H - 60 && offerH < H - 120) { doc.addPage(); y = M; }
    }
    heading('Partnership offer');
    para(m.offer, 10.5, [31, 41, 55]);
    y += 8;
    const rows = m.terms;
    ensure(rows.length * 24 + 10);
    rows.forEach(([k, v], i) => {
      const vl = lines(v, CW - 150, 9.5);
      const rh = Math.max(24, vl.length * 13 + 11);
      if (i % 2 === 0) { doc.setFillColor(...soft); doc.rect(M, y, CW, rh, 'F'); }
      font(9.5, 'bold'); doc.text(T(k), M + 10, y + 15);
      font(9.5, 'normal', [55, 65, 81]); doc.text(vl, M + 150, y + 15);
      y += rh;
    });
    y += 16;
    const nl = lines(m.next, CW - 28, 10.5, 'bold');
    ensure(nl.length * 14 + 26);
    doc.setFillColor(...acc); doc.roundedRect(M, y, CW, nl.length * 14 + 20, 6, 6, 'F');
    font(10.5, 'bold', [255, 255, 255]); doc.text(nl, M + 14, y + 17);
    y += nl.length * 14 + 34;
    font(10, 'normal', mute); ensure(30);
    doc.text(T(`${m.by}${m.agency ? ' · ' + m.agency : ''}`), M, y);

    /* ---- footer on every page ---- */
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setDrawColor(...line); doc.line(M, H - 40, W - M, H - 40);
      font(8, 'normal', mute);
      doc.text(T(`${m.store} · External store audit by ${m.by}${m.agency ? ', ' + m.agency : ''}`), M, H - 26);
      doc.text(`Page ${i} of ${pages}`, W - M, H - 26, { align: 'right' });
    }
    return { blob: doc.output('blob'), pages, name: `${slug(m.store)}-store-audit.pdf` };
  }
  const slug = (s) => String(s || 'store').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'store';
  function fmtDate(iso) {
    try { return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; }
  }


  /* ================= Commission agreement (written, confirmed by email) ================= */
  function agreementBuild(lead, settings) {
    const a = lead?.a?.ok ? lead.a : null;
    const c = a ? P().ctx(a, lead.email || '', settings) : { store: lead?.domain || 'the store', fname: null };
    const d = { ...P().Deals.DEFAULTS, ...(settings.deal || {}) };
    const b = settings.brand || {};
    const me = b.name || String(settings.signature || '').split('\n')[0].trim() || 'Your name';
    const video = /ugc|video/i.test(`${lead?.service || ''} ${lead?.issueKey || ''}`);
    const deliver = d.deliverables && d.deliverables.trim()
      ? d.deliverables.trim().replace(/\.$/, '')
      : video ? 'create short product videos and marketing content for the store, and fix the issues found in the store audit'
        : `${lead?.service ? lead.service.toLowerCase() : 'improve the store'}, and fix the issues found in the store audit`;
    const start = new Date().toISOString().slice(0, 10);
    const P1 = 'the Provider', P2 = 'the Store Owner';
    const pay = d.schedule === 'biweekly' ? 'every two weeks' : 'monthly, at the end of each month';
    const track = {
      code: `Only sales made through the tracked links and discount codes created for ${P1}'s work count toward the commission. ${P2} can see these sales in their own Shopify dashboard.`,
      baseline: `Before work starts, both parties agree on the store's average monthly sales over the last three months. The commission applies only to sales above that average.`,
      all: `The commission applies to the store's total sales during the agreement.`,
    }[d.tracking] || '';
    const report = d.tracking === 'code'
      ? `${P2} shares the tracked sales for each payment period, or ${P1} can view them through the access given.`
      : `For each payment period, ${P2} shares a sales report or screenshot from Shopify, or gives ${P1} read-only access to sales reports.`;
    const fee = d.feeOn && String(d.fee).trim();
    return {
      v: 1,
      date: start,
      start,
      me, agency: b.agency || '', color: b.color || '#2563EB', logo: b.logo || '',
      owner: (a?.owner?.full) || c.fname || (P().firstName ? P().firstName(lead?.email || '') : '') || '',
      business: c.store,
      store: a?.url || (lead?.domain ? `https://${lead.domain}` : ''),
      sections: [
        ['Services', `${P1} will ${deliver}. Any extra work is agreed in writing (email is fine) before it starts.`],
        ['Commission', `In return, ${P2} pays ${P1} ${d.pct}% of the sales generated by ${P1}'s work, for ${d.months} months from the start date. ${fee ? `There is a one-time setup fee of ${fee}.` : 'There is no upfront fee.'} If the work brings in no sales, no commission is owed.`],
        ['How sales are counted', track],
        ['Reporting', report],
        ['Payment', `Commission is paid ${pay}, via ${d.methods || 'PayPal, Wise or bank transfer'}.`],
        ['Store access', `${P2} gives ${P1} limited collaborator access in Shopify, so no password is ever shared. ${P1} only uses this access for the agreed work and does not change prices, payments or important settings without ${P2}'s approval. ${P2} can remove the access at any time.`],
        ['Content ownership', `All videos, photos and other content ${P1} creates under this agreement belong to ${P2}, who can keep using them, including after the agreement ends.`],
        ['Results', `${P1} will work in good faith to grow the store's sales, but specific results cannot be guaranteed.`],
        ['Confidentiality', `Both parties keep each other's business information, sales data and customer details private.`],
        ['Ending the agreement', `Either party can end this agreement with ${d.notice} days' notice by email. Commission is still due on sales made before the end date.`],
        ['Review', `At the end of the ${d.months} months, both parties review the results and can agree to continue, change the terms or end the agreement.`],
      ],
      confirm: `This agreement is accepted when ${P2} confirms by email, for example by replying "I agree" to the email it was sent with. No signature is needed.`,
    };
  }

  async function agreementPdf(m) {
    const JsPDF = await loadJsPdf();
    const doc = new JsPDF({ unit: 'pt', format: 'a4' });
    const W = 595.28, H = 841.89, M = 50, CW = W - M * 2;
    const acc = hexRgb(m.color);
    const ink = [17, 24, 39], mute = [100, 112, 130], line = [226, 232, 240], soft = [246, 248, 251];
    let y = 0;
    const font = (size, style = 'normal', col = ink) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...col); };
    const lines = (txt, w, size, style) => { doc.setFont('helvetica', style || 'normal'); doc.setFontSize(size); return doc.splitTextToSize(T(txt), w); };
    const ensure = (h) => { if (y + h > H - 50) { doc.addPage(); y = M; } };

    // header
    doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 92, 'F');
    doc.setFillColor(...acc); doc.rect(0, 92, W, 3, 'F');
    let tx = M;
    if (m.logo) {
      try { const pr = doc.getImageProperties(m.logo); const lh = 34, lw = Math.min(110, (pr.width / pr.height) * lh); doc.addImage(m.logo, W - M - lw, 28, lw, lh); } catch {}
    }
    font(9, 'bold', [148, 163, 184]); doc.text('WRITTEN AGREEMENT', tx, 34);
    font(20, 'bold', [255, 255, 255]); doc.text('Commission Partnership Agreement', tx, 59);
    font(9.5, 'normal', [203, 213, 225]); doc.text(T(`Date: ${fmtDate(m.date)}   ·   Start date: ${fmtDate(m.start)}`), tx, 77);
    y = 114;

    // parties
    const colW = (CW - 14) / 2;
    const party = (x, label, rows) => {
      doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(x, y, colW, 72, 6, 6, 'FD');
      font(8.5, 'bold', acc); doc.text(label, x + 12, y + 16);
      let yy = y + 32;
      rows.filter(Boolean).slice(0, 3).forEach((r, i) => { font(i ? 9.5 : 11, i ? 'normal' : 'bold', i ? [55, 65, 81] : ink); doc.text(lines(r, colW - 24, i ? 9.5 : 11, i ? 'normal' : 'bold')[0], x + 12, yy); yy += i ? 13 : 16; });
    };
    party(M, 'THE PROVIDER', [m.me, m.agency]);
    party(M + colW + 14, 'THE STORE OWNER', [m.owner || 'Store owner', m.business, String(m.store || '').replace(/^https?:\/\//, '')]);
    y += 90;

    font(10, 'normal', [55, 65, 81]);
    for (const ln of lines(`This agreement sets out how ${m.me}${m.agency ? ' (' + m.agency + ')' : ''} and ${m.owner ? m.owner + ' of ' : ''}${m.business} will work together on a commission basis.`, CW, 10)) { doc.text(ln, M, y); y += 14; }
    y += 8;

    const cap = (t) => String(t).replace(/(^|[.!?]\s+)([a-z])/g, (x, p, ch) => p + ch.toUpperCase());
    m.sections.forEach(([h, t], i) => {
      const tl = lines(cap(t), CW - 26, 9.5);
      ensure(tl.length * 12.5 + 22);
      doc.setFillColor(...acc); doc.circle(M + 8, y - 4, 8, 'F');
      font(8.5, 'bold', [255, 255, 255]); doc.text(String(i + 1), M + 8, y - 1, { align: 'center' });
      font(11, 'bold'); doc.text(T(h), M + 26, y);
      y += 13;
      font(9.5, 'normal', [55, 65, 81]);
      tl.forEach((ln) => { ensure(12.5); doc.text(ln, M + 26, y); y += 12.5; });
      y += 6;
    });

    const cl = lines(m.confirm, CW - 28, 10, 'bold');
    const boxH = cl.length * 14 + 34;
    ensure(boxH + 4);
    doc.setFillColor(...acc); doc.roundedRect(M, y, CW, boxH, 6, 6, 'F');
    font(10, 'bold', [255, 255, 255]); doc.text(cl, M + 14, y + 17);
    font(8.5, 'normal', [219, 234, 254]);
    doc.text(T(`Prepared by ${m.me}${m.agency ? ', ' + m.agency : ''} on ${fmtDate(m.date)}.`), M + 14, y + 17 + cl.length * 14 + 3);
    y += boxH + 10;

    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setDrawColor(...line); doc.line(M, H - 38, W - M, H - 38);
      font(8, 'normal', mute);
      doc.text(T(`Commission Partnership Agreement · ${m.business}`), M, H - 24);
      doc.text(`Page ${i} of ${pages}`, W - M, H - 24, { align: 'right' });
    }
    return { blob: doc.output('blob'), pages, name: `${slug(m.business)}-commission-agreement.pdf` };
  }

  global.NSAudit = { ISSUES, AREAS, build, scores, allIssues, phrases, aiEnhance, pdf, loadJsPdf, agreement: { build: agreementBuild, pdf: agreementPdf } };
})(window);
