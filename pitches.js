/* NitroSend — pitch engine
 *
 * Every email is short (about 35–55 words) and reads like a personal note:
 *   greeting → HOOK (something real from their store) → what I noticed (plain words)
 *   → soft question → optional easy-out → first-name sign-off
 *
 * Spam-safe: no sales words, no numbers or durations, no exclamation marks, no ALL CAPS,
 * no fake "Re:" subjects. Layout, sentences and subject rotate per store.
 */
(function (global) {
  'use strict';

  /* ---------------- Seasons (optional) ---------------- */
  function nthWeekday(year, month, weekday, n) {
    const first = new Date(year, month, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    return new Date(year, month, 1 + offset + (n - 1) * 7);
  }
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31) - 1, day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month, day);
  }

  const SEASONS = {
    none: { label: 'None (no season)' },
    christmas: { label: 'Christmas', name: 'Christmas', rush: 'the Christmas rush', gift: 'Christmas gift', date: (y) => new Date(y, 11, 25) },
    bfcm: { label: 'Black Friday / Cyber Monday', name: 'Black Friday', rush: 'Black Friday', gift: 'Black Friday', date: (y) => { const t = nthWeekday(y, 10, 4, 4); return new Date(y, 10, t.getDate() + 1); } },
    newyear: { label: 'New Year', name: 'New Year', rush: 'the New Year rush', gift: 'New Year', date: (y) => new Date(y + 1, 0, 1) },
    valentines: { label: "Valentine's Day", name: "Valentine's Day", rush: "Valentine's Day", gift: "Valentine's gift", date: (y) => new Date(y, 1, 14) },
    easter: { label: 'Easter', name: 'Easter', rush: 'Easter', gift: 'Easter gift', date: (y) => easter(y) },
    mothers: { label: "Mother's Day", name: "Mother's Day", rush: "Mother's Day", gift: "Mother's Day gift", date: (y) => nthWeekday(y, 4, 0, 2) },
    fathers: { label: "Father's Day", name: "Father's Day", rush: "Father's Day", gift: "Father's Day gift", date: (y) => nthWeekday(y, 5, 0, 3) },
    backtoschool: { label: 'Back to School', name: 'back-to-school', rush: 'back-to-school season', gift: 'back-to-school', date: (y) => new Date(y, 7, 15) },
    halloween: { label: 'Halloween', name: 'Halloween', rush: 'Halloween', gift: 'Halloween', date: (y) => new Date(y, 9, 31) },
    summer: { label: 'Summer', name: 'summer', rush: 'the summer rush', gift: 'summer', date: (y) => new Date(y, 5, 21) },
    thanksgiving: { label: 'Thanksgiving', name: 'Thanksgiving', rush: 'Thanksgiving', gift: 'Thanksgiving', date: (y) => nthWeekday(y, 10, 4, 4) },
    ramadan: { label: 'Ramadan / Eid', name: 'Ramadan and Eid', rush: 'Ramadan and Eid', gift: 'Eid gift' },
  };

  function daysTo(seasonKey, now = new Date()) {
    const s = SEASONS[seasonKey];
    if (!s || !s.date) return null;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let d = s.date(now.getFullYear());
    if (seasonKey === 'newyear') d = new Date(now.getFullYear() + 1, 0, 1);
    if (d < today) d = s.date(now.getFullYear() + 1);
    return Math.round((d - today) / 864e5);
  }

  /** Seasons the user ticked, nearest upcoming first (works with the old single "season" setting too) */
  function selectedSeasons(settings = {}) {
    const keys = Array.isArray(settings.seasons) ? settings.seasons : settings.season && settings.season !== 'none' ? [settings.season] : [];
    return [...new Set(keys)].filter((k) => k !== 'none' && SEASONS[k]).sort((a, b) => (daysTo(a) ?? 999) - (daysTo(b) ?? 999));
  }
  /** One "season" for the email: the nearest one, or the nearest two named together */
  function seasonFor(settings) {
    const keys = selectedSeasons(settings).slice(0, 2);
    if (!keys.length) return null;
    const a = SEASONS[keys[0]];
    if (keys.length === 1) return a;
    const b = SEASONS[keys[1]];
    return { label: `${a.label} & ${b.label}`, name: `${a.name} and ${b.name}`, rush: a.rush, gift: a.gift };
  }

  /* ---------------- Helpers ---------------- */
  const VIDEO_IDEAS = {
    'Pet supplies': 'a dog or cat actually using it',
    'Beauty & skincare': 'a real customer applying it',
    'Hair care': 'a quick before-and-after',
    'Fashion & apparel': 'a try-on clip',
    'Jewelry & accessories': 'a gift-unboxing reaction',
    'Home & decor': 'a cozy room reveal',
    Kitchen: 'a quick recipe using it',
    'Tech & gadgets': 'a quick unboxing and demo',
    Fitness: 'a real workout using it',
    'Supplements & wellness': 'a morning-routine clip',
    'Baby & kids': 'a parent showing it in action',
    'Outdoor & travel': 'it being used outdoors',
    Automotive: 'a quick install in a real car',
  };

  const GENERIC_LOCALS = /^(info|hello|hi|hey|support|contact|sales|admin|team|shop|store|orders?|help|care|customercare|customerservice|service|office|mail|marketing|partnerships?|press|wholesale|enquiries|inquiries|billing|general|returns|accounts?|business|ecom|online|web|webmaster)$/;

  const SPAM_SWAPS = [
    [/\bfor free\b/gi, ''],
    [/\bfree\b/gi, ''],
    [/\bsales\b/gi, 'orders'],
    [/\bguarantee(d)?\b/gi, 'make sure'],
    [/\bdeal(s)?\b/gi, 'idea$1'],
    [/\boffer(s)?\b/gi, 'option$1'],
    [/\bdiscount(s)?\b/gi, 'option$1'],
    [/\bcheap(est)?\b/gi, 'simple'],
    [/\burgent\b/gi, 'timely'],
    [/\bact now\b/gi, ''],
    [/\bclick here\b/gi, ''],
    [/\blimited time\b/gi, ''],
    [/\bboost\b/gi, 'improve'],
    [/!+/g, '.'],
  ];
  function cleanSpam(s) {
    let out = s;
    SPAM_SWAPS.forEach(([re, rep]) => (out = out.replace(re, rep)));
    return out.replace(/[ \t]{2,}/g, ' ').replace(/ \./g, '.').replace(/ \?/g, '?').replace(/ ,/g, ',');
  }

  /* ---------------- Store name safety net ---------------- */
  const CLOSED_NAME = /this store is unavailable|store unavailable|shop is (currently )?unavailable|store (is )?closed|temporarily closed|opening soon|coming soon|password/i;
  const JUNK_NAME = /unavailable|^home( page)?$|^homepage$|^welcome\b|online store|^shop$|^store$|^my store$|^the store$|coming soon|opening soon|password|^index$|\b404\b|not found|^untitled|^shopify\b|^official (site|website|store)$|^collections?$|^products?$|^all products$|^catalog$|^frontpage$/i;
  function prettyDomain(host) {
    const label = String(host || '').toLowerCase().replace(/^www\./, '').replace(/\.myshopify\.com$/, '').split('.')[0] || String(host || '');
    return label.split(/[-_]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  function cleanStoreName(name, domain) {
    const s = String(name || '').replace(/\s+/g, ' ').trim();
    if (!s || s.length < 2 || s.length > 50 || JUNK_NAME.test(s) || !/[a-z]/i.test(s)) return prettyDomain(domain);
    return s;
  }
  const looksClosed = (name) => CLOSED_NAME.test(String(name || ''));

  function firstName(email) {
    if (!email) return null;
    const local = email.split('@')[0].toLowerCase();
    const first = local.split(/[._-]/)[0];
    if (GENERIC_LOCALS.test(first) || GENERIC_LOCALS.test(local)) return null;
    if (!/^[a-z]{3,12}$/.test(first)) return null;
    return first[0].toUpperCase() + first.slice(1);
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  const pick = (arr, seed) => arr[hashStr(seed) % arr.length];
  const plural = (n, one, many) => (n === 1 ? one : many || one + 's');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function share(n) {
    if (n >= 95) return 'almost all';
    if (n >= 70) return 'most';
    if (n >= 50) return 'more than half';
    if (n >= 30) return 'about a third';
    return 'a lot';
  }

  /* ================================================================
   * EMAIL WRITER — short, personal, plain-word emails
   *   HOOK (something real from THEIR store) → what I noticed (plain words)
   *   → soft question → optional easy-out line → first-name sign-off
   * No sales words, no numbers/durations, no service names in the first email.
   * Several layouts + rotating sentences so no two emails share a shape.
   * ================================================================ */

  const lc = (s) => String(s || '').toLowerCase();
  const shortSubject = (s) => lc(s).split(/\s+/).slice(0, 3).join(' ').replace(/[^\w\s'&-]/g, '').trim();
  const numWord = (n) => ['no', 'one', 'two', 'three'][n] || 'a few';
  const reviewWords = (n) => (n >= 300 ? 'hundreds of' : n >= 100 ? 'well over a hundred' : 'a lot of');

  /* ---- Attention hooks: every one points at something real on their store ---- */
  function hooks(a, c) {
    const bs = a.bestseller || {};
    const list = [];
    if (bs.short) {
      list.push(
        `Your ${c.product} caught my eye.`,
        `I was looking at your ${c.product} earlier, really nice piece.`,
        `Came across ${c.store} today and the ${c.product} stood out straight away.`,
        `The ${c.product} on ${c.store} looks great, I can see why it's a favourite.`,
        `Just spent a few minutes on ${c.store}. The ${c.product} is a lovely product.`
      );
    }
    if (bs.reviewCount >= 20 && bs.short) {
      list.push(
        `${c.product} has ${reviewWords(bs.reviewCount)} reviews, that's really impressive.`,
        `Saw the reviews on your ${c.product}. People clearly love it.`
      );
    }
    if (a.christmas?.collections?.length) {
      const col = a.christmas.collections[0];
      list.push(`Saw your "${col}" collection on ${c.store}, nice touch.`);
    }
    if ((a.productCount || 0) >= 40) list.push(`You've got a really nice range on ${c.store}.`);
    if (a.niche && a.niche !== 'General store') list.push(`${c.store} has a really clear style, it's obvious who it's for.`);
    if (!list.length) list.push(`Came across ${c.store} today and liked it straight away.`, `Had a look around ${c.store} today, really like what you've built.`);
    return list;
  }

  /* ---- What I noticed: plain words, no numbers, no jargon ---- */
  const NOTICE = {
    no_video: (c) => `${c.page} doesn't have a video yet, and that's usually what helps people decide`,
    few_photos_bestseller: (c) => `${c.page} only has ${numWord(c.photos)} ${plural(c.photos, 'photo')}, which might make people hesitate`,
    few_photos_catalog: () => `quite a few of your products only have one or two photos`,
    low_res: () => `some of the product photos look a little blurry on my phone`,
    mixed_ratios: () => `the product photos are different sizes, so the pages look a bit uneven on mobile`,
    slow_mobile: () => `the site took a while to load on my phone`,
    app_bloat: () => `the site felt a bit slow on my phone, probably from everything loading in the background`,
    thin_desc_bestseller: (c) => `${c.desc} is quite short, so people might not get the full picture`,
    thin_desc_catalog: () => `a lot of the product descriptions are quite short`,
    no_reviews: (c) => `I couldn't see any reviews on ${c.page}`,
    no_email_capture: () => `there's no way for visitors to sign up and hear from you again`,
    no_upsell: () => `there's no easy way for people to grab a second item with their first`,
    no_christmas: (c) => (c.season ? `I couldn't find a ${c.season.gift} page anywhere` : `I couldn't find a gift section anywhere`),
    no_pixels: () => `there's no way to reach people again after they visit and leave`,
    old_theme: () => `the theme looks a little dated next to how good the products are`,
    myshopify: () => `the store is still on the myshopify web address`,
    sold_out: () => `a lot of products are showing sold out at the moment`,
    no_express: (c) => `there's no quick checkout button on ${c.page}`,
    weak_seo: () => `the store is quite hard to find on Google right now`,
    weak_titles: () => `some of the product names are really short, so they're hard to find on Google`,
    fallback: (c) => (c.used ? `it would really shine in a short video` : `the ${c.product} would really shine in a short video`),
  };

  /* ---- Who you are, in plain words (used in some layouts only) ---- */
  const WHO = {
    no_video: 'I make short product videos for online stores',
    fallback: 'I make short product videos for online stores',
    few_photos_bestseller: 'I do product photos for online stores',
    few_photos_catalog: 'I do product photos for online stores',
    low_res: 'I touch up product photos for online stores',
    mixed_ratios: 'I touch up product photos for online stores',
  };
  const WHO_DEFAULT = 'I help Shopify stores with this kind of thing';

  /* ---- Topic words for follow-ups ---- */
  const TOPIC = {
    no_video: (c) => `a video for the ${c.product}`,
    fallback: (c) => `a video for the ${c.product}`,
    few_photos_bestseller: (c) => `the photos on the ${c.product}`,
    few_photos_catalog: () => `your product photos`,
    low_res: () => `your product photos`,
    mixed_ratios: () => `your product photos`,
    slow_mobile: () => `how the site loads on phones`,
    app_bloat: () => `how the site loads on phones`,
    thin_desc_bestseller: (c) => `the ${c.product} description`,
    thin_desc_catalog: () => `your product descriptions`,
    no_reviews: (c) => `reviews on the ${c.product}`,
    no_email_capture: () => `an email signup`,
    no_upsell: () => `pairing products together`,
    no_christmas: (c) => (c.season ? `a ${c.season.gift} page` : `a gift section`),
    no_pixels: () => `bringing visitors back`,
    old_theme: () => `the store design`,
    myshopify: () => `your store address`,
    sold_out: () => `the sold out items`,
    no_express: () => `quick checkout`,
    weak_seo: () => `showing up on Google`,
    weak_titles: () => `your product names`,
  };

  const LEADINS = [
    (o) => `Only thing I noticed is ${o}.`,
    (o) => `One small thing though, ${o}.`,
    (o) => `Noticed that ${o}.`,
    (o) => `Quick thing I spotted: ${o}.`,
    (o) => `The only thing that stood out is ${o}.`,
  ];
  const ASKS = [
    'Want me to send over a couple of ideas?',
    "Happy to share what I'd change, if you're open to it.",
    'Want me to show you what I mean?',
    'Would it help if I sent a quick idea or two?',
    "Can I send you what I'd do?",
    'Open to a couple of quick suggestions?',
  ];
  const EASY_OUTS = [
    'No worries if not.',
    "Totally fine if now's not a good time.",
    "Might not be a priority right now, and that's fine.",
    'Either way, really nice work on the store.',
    '',
  ];
  // When you choose a season, every email mentions it (worded a few different ways)
  const SEASON_BITS = [(s) => `, especially with ${s.name} coming up`, (s) => ` with ${s.name} so close`, (s) => `, right before ${s.name}`, (s) => `, just ahead of ${s.name}`];
  const GREETS_NAMED = ['Hi', 'Hey', 'Hello'];
  const GREETS_ANON = ['Hi there,', 'Hey,', 'Hello,', 'Hi {store} team,'];

  /* ---- Subject lines: curiosity + something real from THEIR store, never clickbait or spammy ---- */
  const capFirst = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const SUBJECTS = (c, key, season) => {
    const S = c.store, P = c.hasProduct ? c.product : null, N = c.fname;
    const nm = (t) => (N ? `${N}, ${/^I\b/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1)}` : capFirst(t));
    const onP = P ? `your ${P}` : S;
    const specific = {
      no_video: [`${capFirst(onP)} deserves a video`, `A video idea for ${onP}`, nm(`picture this for ${onP}`)],
      few_photos_bestseller: [`Shoppers can't see enough of ${onP}`, `Quick idea for ${onP} photos`, nm(`noticed this on ${onP} page`)],
      few_photos_catalog: [`Shoppers can't see enough on ${S}`, `Quick idea for your ${S} photos`],
      low_res: [`How your photos look on a phone`, `Your ${S} photos on mobile`, nm(`noticed this about your photos`)],
      mixed_ratios: [`How ${S} looks on a phone`, nm(`your product grid on mobile`)],
      slow_mobile: [`How ${S} loads on a phone`, `${S} on mobile: one quick fix`, nm(`how fast ${S} loads on phones`)],
      app_bloat: [`What's slowing ${S} down`, `${S} on mobile: one quick fix`],
      thin_desc_bestseller: [`${capFirst(onP)} page is missing this`, nm(`one question about ${onP}`), `What shoppers wonder about ${onP}`],
      thin_desc_catalog: [`What your product pages leave out`, nm(`one gap on your product pages`)],
      no_reviews: [`Where are the ${P || S} reviews?`, nm(`${onP} needs this one thing`)],
      no_email_capture: [`${S} visitors leave without a trace`, nm(`where your ${S} visitors go`)],
      no_upsell: [`One easy win for ${S}`, nm(`an easy win on ${onP}`)],
      no_christmas: [season ? `Is ${S} ready for ${season.name}?` : `Gift shoppers and ${S}`, nm(`one thing missing before ${season ? season.name : 'the holidays'}`)],
      no_pixels: [`${S} visitors you can't reach again`, nm(`a missed chance on ${S}`)],
      old_theme: [`${S} deserves a fresher look`, nm(`one idea for the ${S} design`)],
      myshopify: [`One trust fix for ${S}`, nm(`your ${S} web address`)],
      sold_out: [`So many sold-out items on ${S}`, nm(`noticed this on ${S}`)],
      no_express: [`Checkout on ${onP}`, nm(`one tap could change ${onP}`)],
      weak_seo: [`Why ${S} is hard to find on Google`, nm(`${S} and Google`)],
      weak_titles: [`Your product names and Google`, nm(`one fix for your product names`)],
    }[key];
    const general = [
      nm(`noticed something on ${S}`),
      `Something I spotted on ${S}`,
      `The one thing I'd change on ${S}`,
      `What shoppers see on ${S}`,
      P ? `${P}: shoppers might be missing this` : `Quick idea for ${S}`,
      P ? nm(`noticed this on your ${P} page`) : nm(`quick idea for ${S}`),
    ];
    // store-specific subjects come first and are used twice as often
    const list = specific ? [...specific, ...specific, ...general] : general;
    return list.map((t) => (t.length > 70 ? `Something I spotted on ${S}`.slice(0, 70) : t));
  };

  const SERVICE_OF = {
    no_video: 'UGC videos',
    few_photos_bestseller: 'Product photography',
    few_photos_catalog: 'Product photography',
    low_res: 'Product photo enhancement',
    mixed_ratios: 'Product photo enhancement',
    slow_mobile: 'Mobile speed optimization',
    app_bloat: 'Mobile speed optimization',
    thin_desc_bestseller: 'Product page optimization',
    thin_desc_catalog: 'Product page optimization',
    no_reviews: 'Reviews setup',
    no_email_capture: 'Email marketing',
    no_upsell: 'Upsells & bundles',
    no_christmas: 'Seasonal / gift page setup',
    no_pixels: 'Ads pixel setup',
    old_theme: 'Store redesign',
    myshopify: 'Store setup',
    sold_out: 'Product optimization',
    no_express: 'Checkout optimization',
    weak_seo: 'SEO optimization',
    weak_titles: 'Product optimization',
    fallback: 'UGC videos',
  };

  const VARIANTS = 6; // "Rewrite" cycles through these

  function buildCtx(a, email, settings) {
    const bs = a.bestseller || {};
    const store = cleanStoreName(a.storeName, a.domain);
    const season = seasonFor(settings);
    return {
      fname: firstName(email) || (a.owner && a.owner.first) || null,
      store,
      domain: a.domain,
      product: bs.short || 'bestseller',
      hasProduct: !!bs.short,
      photos: bs.photos ?? 0,
      season,
      sig: settings.signature || 'Meshach',
      link: settings.includeLink && settings.portfolio ? settings.portfolio : '',
    };
  }

  /* ---------------- Choosing what to pitch ---------------- */
  const CAT = () => (global.NS_SERVICES || { SERVICES: [], BY_ID: {}, servicesForIssue: () => [] });
  function offeredSet(settings) {
    const all = CAT().SERVICES.map((s) => s.id);
    const list = Array.isArray(settings.offered) && settings.offered.length ? settings.offered : all;
    return new Set(list);
  }
  function serviceFor(issueKey, offered) {
    const cands = CAT().servicesForIssue(issueKey);
    return cands.find((s) => offered.has(s.id)) || null;
  }
  const detected = (a) => (a.issues || []).filter((i) => NOTICE[i.key]);

  /**
   * Decide what this email pitches.
   * override: an issue key (e.g. "no_video") or "svc:<serviceId>" picked on the card
   * Returns { key: detected-issue-or-null, svc: service-or-null }
   */
  function choosePitch(a, settings, override) {
    const offered = offeredSet(settings);
    const by = CAT().BY_ID;
    const issues = detected(a);
    const issueIn = (svc) => issues.find((i) => svc.issues.includes(i.key));

    if (override && override.startsWith('svc:')) {
      const svc = by[override.slice(4)];
      if (svc) { const hit = issueIn(svc); return { key: hit ? hit.key : null, svc }; }
    }
    if (override && NOTICE[override] && override !== 'fallback') {
      return { key: override, svc: serviceFor(override, offered) || CAT().servicesForIssue(override)[0] || null };
    }
    if (settings.pitchMode === 'single' && by[settings.pitchService]) {
      const svc = by[settings.pitchService];
      const hit = issueIn(svc);
      return { key: hit ? hit.key : null, svc };
    }
    // Auto: biggest detected problem you can fix
    for (const i of issues) {
      const svc = serviceFor(i.key, offered);
      if (svc) return { key: i.key, svc };
    }
    // Nothing specific found: rotate through broad services you offer
    const general = CAT().SERVICES.filter((s) => s.general && offered.has(s.id));
    const pool = general.length ? general : CAT().SERVICES.filter((s) => offered.has(s.id));
    if (pool.length) return { key: null, svc: pick(pool, `${a.domain}|svc`) };
    return { key: 'fallback', svc: null };
  }

  /** Options for the "what to pitch" menu on each store card */
  function pitchOptions(a, settings) {
    const offered = offeredSet(settings);
    const seen = new Set();
    const found = [];
    for (const i of detected(a)) {
      const svc = serviceFor(i.key, offered) || CAT().servicesForIssue(i.key)[0];
      if (!svc || seen.has(i.key)) continue;
      seen.add(i.key);
      found.push({ value: i.key, label: `${svc.name} · ${ISSUE_LABEL[i.key] || 'found on store'}` });
    }
    const others = CAT().SERVICES.filter((s) => offered.has(s.id)).map((s) => ({ value: `svc:${s.id}`, label: s.name }));
    return { found, others };
  }

  const ISSUE_LABEL = {
    no_video: 'no video', few_photos_bestseller: 'few photos', few_photos_catalog: 'few photos', low_res: 'blurry photos',
    mixed_ratios: 'uneven photos', slow_mobile: 'slow on mobile', app_bloat: 'too many apps', thin_desc_bestseller: 'short description',
    thin_desc_catalog: 'short descriptions', no_reviews: 'no reviews', no_email_capture: 'no email signup', no_upsell: 'no bundles',
    no_christmas: 'no gift/season page', no_pixels: 'no tracking', old_theme: 'old theme', myshopify: 'myshopify address',
    sold_out: 'lots sold out', no_express: 'no quick checkout', weak_seo: 'weak Google setup', weak_titles: 'short product names',
  };

  /* ---- Lines for services NitroSend can't detect automatically ---- */
  const GEN = [
    (p, s) => `I had a couple of ideas around ${p} that could suit ${s} really well.`,
    (p, s) => `I've been helping Shopify stores with ${p}, and I think ${s} could get a lot out of it.`,
    (p, s) => `Was thinking ${p} could work really nicely for ${s}.`,
  ];

  function greeting(c, seed) {
    if (c.fname) return `${pick(GREETS_NAMED, seed('g'))} ${c.fname},`;
    return pick(GREETS_ANON, seed('g')).replace('{store}', c.store);
  }

  /* ---------- About-page hooks: open the email with their story ---------- */
  const joinAnd = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} and ${arr[arr.length - 1]}`);
  function aboutHooks(a, c) {
    const f = a?.about?.facts;
    const out = [];
    if (!f) return out;
    const S = c.store;
    const loc = f.location ? ` in ${f.location}` : '';
    // talk to the founder as "you" when we're already greeting them by name
    const you = f.founderFirst && c.fname && f.founderFirst.toLowerCase() === c.fname.toLowerCase();
    const who = you ? 'you' : f.founder;
    const Y = f.founded;
    const thisYear = new Date().getFullYear();
    if (who && Y) out.push(Y >= thisYear ? `I read that ${who} only started ${S} this year${loc}, and it's already looking great.` : `I read that ${who} started ${S} back in ${Y}${loc}, and that story really stood out to me.`);
    else if (who) out.push(`I read the story of how ${who} started ${S}${loc}, and it really stood out to me.`);
    if (f.mission) {
      const m = String(f.mission).trim().replace(/^["“]|["”]$/g, '').replace(/([^.!?])$/, '$1.');
      if (m.length <= 170) out.push(`This line from your About page stuck with me: "${m}"`);
    }
    if (f.traits && f.traits.length) out.push(`I love that ${S} is ${joinAnd(f.traits)}${f.location ? `, based in ${f.location}` : ''}.`);
    if (f.audience) out.push(`I like how clearly you're building ${S} for ${String(f.audience).replace(/[.\s]+$/, '')}.`);
    if (!who && Y) out.push(`I read that ${S} has been going since ${Y}${loc}, which is really impressive.`);
    if (!out.length && f.location) out.push(`I love that ${S} is based in ${f.location}.`);
    return out;
  }

  function compose(a, opts, settings) {
    const { key, svc } = choosePitch(a, settings, opts.issueKey);
    const c = buildCtx(a, opts.email, settings);
    const v = Number.isInteger(opts.variant) ? ((opts.variant % VARIANTS) + VARIANTS) % VARIANTS : hashStr(a.domain) % VARIANTS;
    const seed = (part) => `${a.domain}|${v}|${part}`;

    const hi = greeting(c, seed);
    // About page found → open with their story (best 2 lines rotate); otherwise the usual store hook
    const aHooks = aboutHooks(a, c);
    const hook = aHooks.length ? pick(aHooks.slice(0, 2), seed('h')) : pick(hooks(a, c), seed('h'));
    // Don't repeat the product name if the hook already used it
    const used = c.hasProduct && hook.includes(c.product);
    Object.assign(c, { used, page: used ? 'the page' : `the ${c.product} page`, desc: used ? 'the description' : `the ${c.product} description` });
    const seasonBit = c.season ? pick(SEASON_BITS, seed('s'))(c.season) : '';
    const noticed = key
      ? pick(LEADINS, seed('l'))(NOTICE[key](c) + seasonBit)
      : pick(GEN, seed('l'))(svc.phrase, c.store).replace(/\.$/, seasonBit + '.');
    const ask = pick(ASKS, seed('a'));
    const out = pick(EASY_OUTS, seed('x'));
    const who = (key && WHO[key]) || WHO_DEFAULT;

    // Different layouts so the emails don't share one shape
    const layout = hashStr(seed('layout')) % 4;
    let paras;
    if (layout === 0) paras = [hi, hook, noticed, [ask, out].filter(Boolean).join(' ')];
    else if (layout === 1 && key) paras = [hi, `${hook} ${noticed}`, [`${who}.`, ask].join(' '), out];
    else if (layout === 2 || layout === 1) paras = [hi, hook, `${noticed} ${ask}`, out];
    else paras = [hi, `${hook} ${noticed}`, `${ask} ${out}`.trim()];

    let body = cleanSpam(paras.filter(Boolean).join('\n\n'));
    if (c.link) body += `\n\n${c.link}`;
    body += `\n\n${c.sig}`;
    const subject = cleanSpam(pick(SUBJECTS(c, key || '', c.season), seed('subj')));
    const outKey = key || (svc ? `svc:${svc.id}` : 'fallback');
    return { key: outKey, service: svc ? svc.name : SERVICE_OF[key] || 'UGC videos', variant: v, variants: VARIANTS, subject, body };
  }

  /* ---------------- Follow-ups (new email, no fake "Re:") ---------------- */
  const FU1 = [
    (t) => `Just making sure my note about ${t} didn't get buried.`,
    (t) => `Following up on my message about ${t}.`,
    (t) => `Wanted to check you saw my note about ${t}.`,
  ];
  const FU1_ASK = [
    'Happy to send a couple of ideas if you want them. If not, no worries.',
    'Still glad to share a quick idea or two. Just say the word.',
    `If it's not a priority, a quick "not now" is totally fine.`,
  ];
  const FU2 = [
    (t, s) => `I won't keep emailing. If you ever want ideas on ${t}, just reply and I'll send them over.\n\nAll the best with ${s}.`,
    (t, s) => `Last note from me. If you ever want a hand with ${t}, just reply here.\n\nWishing ${s} all the best.`,
  ];
  const FU_SUBJECTS = (c) => [
    c.hasProduct ? `Following up on your ${c.product}` : `Following up on ${c.store}`,
    `One more thought on ${c.store}`,
    c.fname ? `${c.fname}, did you see this?` : `Did you see my note about ${c.store}?`,
    `Still thinking about ${c.store}`,
  ];

  function composeFollowup(a, opts, settings) {
    const { key, svc } = choosePitch(a, settings, opts.issueKey);
    const c = buildCtx(a, opts.email, settings);
    const seed = (p) => `${a.domain}|fu${opts.stage}|${p}`;
    Object.assign(c, { used: false, page: `the ${c.product} page`, desc: `the ${c.product} description` });
    const topic = key ? (TOPIC[key] || TOPIC.fallback)(c) : svc.phrase;
    const hi = greeting(c, seed);
    const body =
      opts.stage >= 2
        ? `${hi}\n\n${pick(FU2, seed('b'))(topic, c.store)}`
        : `${hi}\n\n${pick(FU1, seed('b'))(topic)}\n\n${pick(FU1_ASK, seed('a'))}`;
    return { subject: cleanSpam(pick(FU_SUBJECTS(c), seed('subj'))), body: cleanSpam(body) + `\n\n${c.sig}`, stage: opts.stage };
  }


  /* ================================================================
   * AI WRITER — the user's own prompt + their own API key
   * The AI reads the store data + real page text and writes the email.
   * Calls go straight from the browser to the provider (key never touches our server).
   * ================================================================ */
  const PROVIDERS = {
    claude: {
      label: 'Claude (Anthropic)', defaultModel: 'claude-haiku-5-5', prefer: [/haiku/i, /sonnet/i],
      keyUrl: 'https://console.anthropic.com/settings/keys', keyWhere: 'console.anthropic.com → Settings → API keys', starts: 'sk-ant-',
      steps: [
        'Go to <a href="https://console.anthropic.com" target="_blank" rel="noopener">console.anthropic.com</a> and sign up (or log in).',
        'Open <b>Settings → Billing</b> and add a payment method or buy a small amount of credit (for example $5).',
        'Open <b>Settings → API keys</b> (<a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">direct link</a>) and click <b>Create key</b>. Give it a name like "NitroSend".',
        'Copy the key straight away. It starts with <code>sk-ant-</code> and is only shown once.',
      ],
      note: 'Claude is great at natural, human-sounding writing. NitroSend picks the low-cost Haiku model by default.',
    },
    openai: {
      label: 'OpenAI (ChatGPT)', defaultModel: '', prefer: [/mini/i, /luna/i, /nano/i],
      keyUrl: 'https://platform.openai.com/api-keys', keyWhere: 'platform.openai.com → API keys', starts: 'sk-',
      steps: [
        'Go to <a href="https://platform.openai.com" target="_blank" rel="noopener">platform.openai.com</a> and sign up (or log in). This is separate from a ChatGPT subscription.',
        'Open <b>Settings → Billing</b> and add a payment method or prepaid credit (for example $5).',
        'Open <b>API keys</b> (<a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener">direct link</a>) and click <b>Create new secret key</b>. Name it "NitroSend".',
        'Copy the key straight away. It starts with <code>sk-</code> and is only shown once.',
      ],
      note: 'A ChatGPT Plus subscription does not include API use. API credit is billed separately.',
    },
    gemini: {
      label: 'Google Gemini', defaultModel: '', prefer: [/flash(?!-lite)/i, /flash-lite/i],
      keyUrl: 'https://aistudio.google.com/app/apikey', keyWhere: 'aistudio.google.com → Get API key', starts: 'AIza',
      steps: [
        'Go to <a href="https://aistudio.google.com" target="_blank" rel="noopener">aistudio.google.com</a> and sign in with your Google account.',
        'Click <b>Get API key</b> (<a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener">direct link</a>), then <b>Create API key</b>.',
        'Copy the key. It usually starts with <code>AIza</code>.',
        'Optional: add billing in Google Cloud to raise your limits. Without billing you stay on the free tier.',
      ],
      note: 'Gemini has a free tier with daily limits, so it is the cheapest way to start. On the free tier, Google may use what you send to improve its products.',
    },
  };
  const SKIP_MODELS = /preview|exp|tts|image|audio|vision|embed|realtime|search|transcribe|moderation|instruct|dall|whisper|codex|thinking|computer|live|robotics/i;

  function aiError(msg, { retry = false, fatal = false } = {}) { const e = new Error(msg); e.retry = retry; e.fatal = fatal; return e; }

  async function aiFetch(url, init, provider) {
    let r;
    try { r = await fetch(url, init); } catch { throw aiError(`Couldn't reach ${PROVIDERS[provider].label}. Check your connection.`, { retry: true }); }
    let j = {};
    try { j = await r.json(); } catch {}
    if (!r.ok) {
      const msg = j?.error?.message || j?.message || `${PROVIDERS[provider].label} error ${r.status}`;
      if (r.status === 429 || r.status === 529 || r.status >= 500) throw aiError(msg, { retry: true });
      if ([400, 401, 403, 404].includes(r.status)) throw aiError(msg, { fatal: true });
      throw aiError(msg);
    }
    return j;
  }

  async function aiCall(provider, key, model, system, user) {
    if (provider === 'claude') {
      const j = await aiFetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model, max_tokens: 700, system, messages: [{ role: 'user', content: user }] }),
      }, provider);
      return (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    }
    if (provider === 'openai') {
      const j = await aiFetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      }, provider);
      return j.choices?.[0]?.message?.content || '';
    }
    if (provider === 'gemini') {
      const j = await aiFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } }),
      }, provider);
      return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    }
    throw aiError('Unknown AI provider', { fatal: true });
  }

  async function aiListModels(provider, key) {
    if (provider === 'claude') {
      const j = await aiFetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } }, provider);
      return (j.data || []).map((m) => m.id);
    }
    if (provider === 'openai') {
      const j = await aiFetch('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key}` } }, provider);
      return (j.data || []).map((m) => m.id).filter((id) => /^(gpt|o\d|chatgpt)/i.test(id));
    }
    if (provider === 'gemini') {
      const j = await aiFetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } }, provider);
      return (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent')).map((m) => m.name.replace(/^models\//, '')).filter((id) => /gemini/i.test(id));
    }
    return [];
  }

  function aiDefaultModel(provider, ids) {
    const p = PROVIDERS[provider];
    const usable = ids.filter((id) => !SKIP_MODELS.test(id));
    for (const re of p.prefer) {
      const hits = usable.filter((id) => re.test(id)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      if (hits.length) return hits[0];
    }
    return usable[0] || ids[0] || p.defaultModel;
  }

  const STARTERS = {
    shopper: {
      label: 'Shopper insight',
      text: 'Look at the store like a real shopper and a Shopify expert. Start with something specific you genuinely liked. Then describe one thing that might stop people buying, from a shopper\'s point of view (how it feels and why it matters). Give your honest conclusion in one line and offer to help. End with a soft question. Casual and warm, under 70 words.',
    },
    ugc: {
      label: 'UGC creator',
      text: 'I am a UGC creator. Mention their best product by name and describe a short video idea that fits it (what the video would show). Explain in one line why it would help shoppers decide. Offer to make one sample. Friendly, casual, under 60 words.',
    },
    developer: {
      label: 'Shopify developer',
      text: 'I am a Shopify developer. Compliment one specific thing about the store, then point out the most important fix you noticed in plain words (no jargon). Say briefly how you would fix it. End with a yes/no question. Professional but friendly, under 70 words.',
    },
    photographer: {
      label: 'Product photographer',
      text: 'I am a product photographer. Talk about their best product and what the current photos do or don\'t show a shopper. Suggest two or three specific shots that would help. Offer to send examples. Warm tone, under 65 words.',
    },
    marketer: {
      label: 'Email & SEO marketer',
      text: 'I help Shopify stores get found and bring visitors back. Based on what you see on the store, point out one missed opportunity (email signup, Google visibility or bringing visitors back) and why it matters for them. Offer a quick idea. Under 70 words, simple words.',
    },
  };

  function aiAllowLinks(prompt) { return /https?:\/\/|\blink\b|\burl\b|portfolio/i.test(prompt || ''); }

  function aiStoreData(a, lead, settings) {
    const c = buildCtx(a, lead.email, settings);
    const { key, svc } = choosePitch(a, settings, lead.issueKey);
    Object.assign(c, { used: false, page: `the ${c.product} page`, desc: `the ${c.product} description` });
    const bs = a.bestseller || {};
    const offered = offeredSet(settings);
    const offeredNames = CAT().SERVICES.filter((s) => offered.has(s.id)).map((s) => s.name);
    const problems = (a.issues || []).filter((i) => NOTICE[i.key]).slice(0, 8).map((i) => NOTICE[i.key]({ ...c }).replace(/^the /, 'The '));
    const data = {
      store: c.store,
      website: a.domain,
      ownerFirstName: c.fname || null,
      niche: a.niche,
      country: a.country || null,
      bestseller: bs.title ? { name: c.product, fullTitle: bs.title, price: bs.price ? `${a.currency || ''} ${bs.price}`.trim() : null, photos: bs.photos, videos: bs.videos, reviews: bs.reviewCount, rating: bs.rating } : null,
      productCount: a.productCount,
      thingsNoticed: problems,
      instagram: a.socials?.instagram || null,
      tiktok: a.socials?.tiktok || null,
      season: c.season ? c.season.name : null,
      homepage: a.pages?.home || null,
      bestsellerPage: a.pages?.product || null,
      aboutPageText: a.about?.text || null,
      aboutFacts: a.about?.facts || null,
      servicesIOffer: offeredNames.length > 25 ? offeredNames.slice(0, 25).concat(['…and more']) : offeredNames,
    };
    const focus = key ? `${svc ? svc.name : SERVICE_OF[key]}: ${NOTICE[key](c)}` : svc ? `${svc.name}: ${svc.phrase}` : 'a short product video';
    return { c, data, focus, key, svc };
  }

  function aiSystem(c, settings, prompt) {
    const links = aiAllowLinks(prompt);
    return [
      'You write short cold emails from a Shopify freelancer to a Shopify store owner.',
      'Rules you must always follow:',
      '- If STORE DATA has aboutPageText, open the email (right after the greeting) with ONE specific, genuine detail from their About page: their story, the founder, why they started, who they make it for, or where they are based. Say it in your own words (a short quote is fine) so it is obvious you read it, then move on to what you noticed. Keep it to one sentence.',
      '- Use only the facts in STORE DATA (including the page text). You may describe how the store comes across to a shopper, but only based on those facts. Never invent numbers, reviews, conversations, past clients or results.',
      links ? '- Only include a link if the instructions give one, and use it exactly as given.' : '- Do not include any links or URLs.',
      '- Plain text only. No exclamation marks, no ALL CAPS, no emojis unless the instructions ask for them.',
      '- Avoid spam-trigger words such as: free, sale, sales, buy, discount, offer, deal, guarantee, cheap, boost, revenue, conversion, traffic, ads.',
      '- Subject line: 4 to 8 words that make the owner curious to open it. Make it about THEIR store: use their first name, product or store name, and hint at what you noticed without giving it away (e.g. "Sarah, noticed this on your Cozy Dog Bed page", "What shoppers see on Cozy Paws"). Never misleading, no clickbait, no ALL CAPS, no exclamation marks, never starting with "Re:" or "Fwd:".',
      `- Greeting: use the owner's first name if STORE DATA has one, otherwise "Hi ${c.store} team".`,
      `- End the body with exactly this sign-off on its own line(s):\n${c.sig}`,
      '- Unless the instructions say otherwise, keep the body under 80 words.',
      'Return ONLY valid JSON, nothing else: {"subject": "...", "body": "..."} — the body includes the greeting and sign-off, using \\n for line breaks.',
    ].join('\n');
  }

  function aiClean(raw, c, prompt, fallbackSubject) {
    let subject = '', body = '';
    const m = String(raw || '').match(/\{[\s\S]*\}/);
    if (m) { try { const j = JSON.parse(m[0]); subject = String(j.subject || ''); body = String(j.body || ''); } catch {} }
    if (!body) body = String(raw || '').replace(/^```[a-z]*|```$/gim, '').trim();
    if (!body) throw aiError('The AI returned an empty email');
    body = body.replace(/\\n/g, '\n').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (!aiAllowLinks(prompt)) body = body.replace(/\bhttps?:\/\/\S+/gi, '').replace(/\bwww\.\S+/gi, '');
    subject = subject.replace(/^\s*((re|fwd?)\s*:\s*)+/i, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 80) || fallbackSubject;
    body = cleanSpam(body);
    subject = cleanSpam(subject);
    const sigFirst = String(c.sig || '').split('\n')[0].trim();
    if (sigFirst && !body.includes(sigFirst)) body += `\n\n${c.sig}`;
    return { subject, body };
  }

  async function aiWrite(a, lead, settings, key, opts = {}) {
    const ai = settings.ai || {};
    const provider = ai.provider || 'claude';
    const model = ai.model || PROVIDERS[provider].defaultModel;
    if (!key) throw aiError('Add your AI key in Settings', { fatal: true });
    if (!model) throw aiError('Choose an AI model in Settings (click "Test key")', { fatal: true });
    const prompt = String(ai.prompt || '').trim();
    if (!prompt) throw aiError('Write your AI prompt in Settings', { fatal: true });
    const { c, data, focus } = aiStoreData(a, lead, settings);
    const system = aiSystem(c, settings, prompt);
    let user;
    if (opts.kind === 'followup') {
      const fuPrompt = String(ai.fuPrompt || '').trim() ||
        (opts.stage >= 2
          ? 'Write a polite, very short last note (under 40 words). Say you will not keep emailing and that they can reply any time.'
          : 'Write a short, friendly follow-up (under 45 words). Refer to the previous email without repeating it, and make it easy to reply.');
      user = `This is follow-up number ${opts.stage}. The previous email we sent:\nSubject: ${lead.subject}\n${lead.body}\n\nFOLLOW-UP INSTRUCTIONS:\n${fuPrompt}\n\nGENERAL STYLE INSTRUCTIONS:\n${prompt}\n\nSTORE DATA:\n${JSON.stringify(data)}`;
    } else {
      user = `USER INSTRUCTIONS:\n${prompt}\n\nFOCUS: ${focus}\n(Follow the user's instructions if they ask to focus on something else.)\n\nSTORE DATA:\n${JSON.stringify(data)}`;
    }
    const raw = await aiCall(provider, key, model, system, user);
    const fallbackSubject = opts.kind === 'followup' ? 'following up' : lc(c.store);
    return aiClean(raw, c, prompt, fallbackSubject);
  }

  const AI = { PROVIDERS, STARTERS, write: aiWrite, listModels: aiListModels, defaultModel: aiDefaultModel, call: aiCall };


  /* ================================================================
   * REPLIES & COMMISSION PARTNERSHIP STRATEGY
   * Owner replies → (UGC: free sample first) → commission proposal → answer questions → agreement
   * ================================================================ */
  const DEAL_DEFAULTS = {
    pct: 10, months: 3, tracking: 'code', schedule: 'monthly', methods: 'PayPal, Wise or bank transfer',
    feeOn: false, fee: '', deliverables: '', notice: 30, sample: true,
  };
  const STAGES = {
    replied: 'Replied', sample: 'Sample sent', proposal: 'Proposal sent', negotiating: 'Negotiating',
    access: 'Waiting for code', later: 'Later', won: 'Won', lost: 'Lost',
  };
  const INTENTS = {
    interested: 'Interested', accept: 'Accepts the deal', negotiate: 'Wants different terms', how: 'Asks how it works',
    price: 'Asks about price', trust: 'Wants proof / unsure', later: 'Not right now', no: 'Not interested', other: 'Other question',
    code: 'Sent the collaborator code', access_help: 'Hasn\'t sent the code yet',
  };
  // Replies are part of a conversation the owner started, so only light cleanup (no word swaps)
  const replyClean = (t) => String(t).replace(/!+/g, '.').replace(/[ \t]{2,}/g, ' ');
  const dealCfg = (settings) => ({ ...DEAL_DEFAULTS, ...(settings.deal || {}) });
  // If our commission offer is already in the conversation, we're at the proposal stage
  // even if the user never clicked "Mark as sent".
  function effStage(lead) {
    const st = lead?.deal || 'replied';
    if (['negotiating', 'access', 'later', 'won', 'lost'].includes(st)) return st;
    const offered = (lead?.thread || []).some((m) => m.from === 'me' && /commission|% of the sales/i.test(m.text || ''));
    return offered ? (st === 'proposal' ? st : 'proposal') : st;
  }
  const isVideoPitch = (lead) => /ugc|video/i.test(`${lead?.service || ''} ${lead?.issueKey || ''}`);

  function classifyReply(text, stage) {
    const t = ` ${String(text || '').toLowerCase().replace(/\s+/g, ' ')} `;
    const has = (re) => re.test(t);
    if (has(/not interested|no thanks|no thank you|unsubscribe|remove me|stop (emailing|contacting)|don'?t (email|contact)|not looking|we'?re (good|all set|fine)|not for us|please don'?t|no need/)) return 'no';
    // the 4-digit collaborator request code
    const codeM = t.match(/code\D{0,15}(\d{4})(?!\d)/) || t.match(/(?:^|\D)(\d{4})(?!\d)/);
    const hasCode = !!codeM && (/code/.test(t) || !/^(19|20)\d\d$/.test(codeM[1]));
    if (hasCode && (stage === 'access' || /collaborat|code/.test(t))) return 'code';
    if (stage === 'access' && !has(/not now|later|busy|next week|next month/)) return 'access_help';
    const proposalStage = stage === 'proposal' || stage === 'negotiating';
    if (proposalStage && has(/\b(deal|agreed|agree|let'?s do (it|this)|accept|we'?re in|i'?m in|let'?s (start|begin|proceed|move forward|work)|works for me|sounds (fair|good|great|ok|okay)|go ahead|let'?s go|happy to (try|proceed|go ahead|work)|count me in|sign me up|proceed|move forward|i'?m (okay|ok|fine|good) with (it|that|this)|ok(ay)? with|i'?d like to (try|start|proceed|go ahead|work)|ready to (start|go)|when (can|do) we start|let'?s try)\b/)) return 'accept';
    if (proposalStage && has(/too (high|much)|lower|reduce|\b\d{1,2} ?%|percent instead|counter|can you do|less than|cheaper|smaller (cut|percentage)/)) return 'negotiate';
    if (has(/commission|percentage|how (does|would) (it|that|this) work|how do you track|track(ing)?|what'?s the catch|terms|contract|agreement|how do i pay|how would i pay|what counts/)) return 'how';
    if (has(/how much|price|pricing|cost|rate|rates|charge|fee|budget|quote|what do you charge|pay you/)) return 'price';
    if (has(/scam|legit|portfolio|examples?|previous work|past work|who are you|proof|case stud|references?|trust|reviews of you|samples? of your/)) return 'trust';
    if (has(/not (right )?now|later|next (month|week|year|quarter)|after the holidays|busy|maybe (later|in)|circle back|reach out (again|later)|in a few (weeks|months)|not the right time/)) return 'later';
    if (has(/\b(yes|yeah|yep|sure|interested|sounds (good|great|interesting)|go ahead|send (it|me|over)|show me|tell me more|love to|i'?d like|okay|ok|open to|please do|why not|let'?s see|curious|cool|nice|great|awesome|love (it|this)|like (it|this)|looks (good|great|nice)|i'?ll (check|take a look|look)|check it out|send (them|the)|see them|share (them|it))\b/)) return 'interested';
    return 'other';
  }

  function trackingLine(d) {
    if (d.tracking === 'baseline') return `To keep it fair, we'd look at your average monthly sales before we start, and I'd only earn on the growth above that.`;
    if (d.tracking === 'all') return `To keep it simple, it would be ${d.pct}% of total store sales during the partnership.`;
    return `To keep it fair, I'd use a tracked link and discount code in everything I create, so only those sales count toward my share.`;
  }
  function reportingLine(d) {
    return d.tracking === 'code'
      ? `You'd see every tracked sale in your own Shopify dashboard, so there's nothing to take on trust.`
      : `Each month you'd share a quick sales screenshot, or give me read-only staff access in Shopify, whichever you prefer.`;
  }
  function payLine(d) {
    return `You'd pay ${d.schedule === 'biweekly' ? 'every two weeks' : 'once a month'} via ${d.methods || 'PayPal, Wise or bank transfer'}, and either of us can stop with ${d.notice} days' notice.`;
  }
  function deliverText(d, c, lead) {
    if (d.deliverables && d.deliverables.trim()) return d.deliverables.trim().replace(/\.$/, '');
    if (isVideoPitch(lead)) return (c.hasProduct ? `create short videos for the ${c.product} and your other best products` : `create short videos for your best products at ${c.store}`);
    return `handle ${lead?.service ? lead.service.toLowerCase() : 'the improvements we talked about'} for ${c.store}`;
  }
  function proposalText(d, c, lead) {
    const fee = d.feeOn && String(d.fee).trim() ? `\n\nThere's just a small one-time setup fee of ${String(d.fee).trim()} to cover the first round of work.` : '';
    return `Here's what I'd suggest: instead of charging you upfront, let's work on a commission basis. I'll ${deliverText(d, c, lead)}, and in return I get ${d.pct}% of the sales my work brings in for the first ${d.months} months.\n\n${trackingLine(d)} ${reportingLine(d)}${fee}\n\n${payLine(d)} If it doesn't bring in sales, you don't pay any commission.\n\nWould you be open to trying it?`;
  }

  /** Template reply (no AI). Returns { intent, nextStage, body } */
  function templateReply(a, lead, settings, theirText, forcedIntent) {
    const d = dealCfg(settings);
    const c = a ? buildCtx(a, lead.email, settings) : { fname: null, store: lead?.domain || 'your store', product: 'your products', hasProduct: false, sig: settings.signature || 'Meshach' };
    const stage = effStage(lead);
    let intent = forcedIntent || classifyReply(theirText, stage);
    // once the offer (and audit) has been sent, a positive reply means yes: never resend the audit
    if (intent === 'interested' && (stage === 'proposal' || stage === 'negotiating')) intent = 'accept';
    if (stage === 'access' && ['interested', 'accept', 'how', 'other', 'price', 'trust'].includes(intent)) intent = 'access_help';
    const hi = `Hi ${c.fname || (a ? c.store : '')}`.trim() + ',';
    const video = isVideoPitch(lead) && d.sample;
    const found = a && global.NSAudit ? global.NSAudit.phrases(a, lead, settings, 2) : [];
    const foundTxt = found.length ? `, like how ${found.join(' and ')},` : '';
    const proposalBody = proposalText(d, c, lead);
    let attach = [];
    const link = settings.portfolio ? `\n\nHere's some of my recent work: ${settings.portfolio}` : '';
    let body, next = stage;
    switch (intent) {
      case 'interested':
        if (video && (stage === 'replied' || !lead?.deal)) {
          // UGC: the sample video is already made, attached to this reply
          body = `Thanks for getting back to me.\n\nI went ahead and created a short video for ${c.hasProduct ? 'your ' + c.product : c.store}. Here it is:\n\n\nI'd love to know what you think. Do you like it?\n\nI've also made a few more videos for other products on your store, plus some marketing materials built to bring more traffic and sales to ${c.store}. Would you like to see them?`;
          next = 'sample';
          attach = ['video'];
        } else if (stage === 'sample') {
          // UGC: they liked it, so share the other videos + the audit PDF + the commission offer
          body = `Really glad you like it.\n\nHere are the other videos I made for ${c.store}, along with an external audit of the store (PDF attached). The audit points out what's holding sales back right now${foundTxt} and how to fix each one.\n\n${proposalBody}`;
          next = 'proposal';
          attach = ['videos', 'audit'];
        } else {
          // other services: the audit PDF + the commission offer
          body = `Thanks for getting back to me.\n\nI went ahead and did an external audit of ${c.store}, attached as a PDF. It points out the issues I found${foundTxt} explains why each one costs you sales, and shows how I'd fix them.\n\n${proposalBody}`;
          next = 'proposal';
          attach = ['audit'];
        }
        break;
      case 'how':
        body = `Good question. Here's exactly how it works:\n\n• I ${deliverText(d, c, lead)}.\n• I earn ${d.pct}% of the sales my work brings in, for ${d.months} months.\n• ${trackingLine(d)}\n• ${reportingLine(d)}\n• ${payLine(d)}${d.feeOn && String(d.fee).trim() ? `\n• One-time setup fee: ${String(d.fee).trim()}.` : ''}\n\nNo sales from my work means no commission. Happy to put it all in a simple one-page agreement. Does that sound fair to you?`;
        next = stage === 'replied' || stage === 'sample' ? 'proposal' : 'negotiating';
        break;
      case 'price':
        body = `Good question. I'd rather earn from results than charge you upfront, so it's low risk for you.\n\n${proposalText(d, c, lead).replace(/^Here's what I'd suggest: instead of charging you upfront, let's work/, "Here's how: we'd work")}`;
        next = 'proposal';
        break;
      case 'trust':
        body = video
          ? `Totally fair to ask. The easiest way to judge is to see the work, so I made a short video for ${c.hasProduct ? 'your ' + c.product : c.store}. Here it is:\n\n\nIf you like it, we can talk about working together. If not, no hard feelings.${link}`
          : `Totally fair to ask. That's exactly why I work on commission: you don't pay anything upfront, and I only earn a share of the sales my work actually brings in. If it doesn't work, you've lost nothing.${link}\n\nHappy to start with one small improvement so you can see the quality first. Would that help?`;
        next = video ? 'sample' : 'proposal';
        if (video) attach = ['video'];
        break;
      case 'negotiate':
        body = `I hear you, and I'm flexible. What percentage would feel fair to you?\n\nAnother option is a shorter trial, say one month, so you can see the results before committing to the full ${d.months} months.`;
        next = 'negotiating';
        break;
      case 'accept': {
        const paid = d.schedule === 'biweekly' ? 'every two weeks' : 'monthly';
        body = `Great, let's do it.\n\nTo confirm: ${d.pct}% of the sales my work brings in, for ${d.months} months, paid ${paid}. I'll send you a short one-page agreement with these terms so we both have it in writing.\n\nNext, I'd like to run an internal analysis of ${c.store}, so we know exactly what to start with. For that I'll need collaborator access. It's Shopify's limited access for partners, so you never have to share your password.\n\nCould you send me your 4-digit collaborator request code? You'll find it in your Shopify admin under Settings → Users and permissions, in the Collaborators section. Once I have it, I'll send the request and you just approve it.\n\nLooking forward to it.`;
        next = 'access';
        break;
      }
      case 'code':
        body = `Thank you, got it.\n\nI'll send the collaborator request now. You'll get an email or notification from Shopify, so please approve it when it comes through.\n\nOnce I'm in, I'll run the internal analysis and come back to you with the plan and the one-page agreement.`;
        next = 'won';
        break;
      case 'access_help':
        body = `No problem. Here's how to find the collaborator request code:\n\n1. Log in to your Shopify admin.\n2. Go to Settings → Users and permissions (on some stores it's Settings → Users → Security).\n3. In the Collaborators section, you'll see a 4-digit collaborator request code.\n\nJust reply with the code. It only gives me limited access for the work, and you can remove it at any time.`;
        next = 'access';
        break;
      case 'later':
        body = `No problem at all, I completely understand. Would it be okay if I checked back in a few weeks?\n\nIn the meantime, if anything changes, just reply here.`;
        next = 'later';
        break;
      case 'no':
        body = `Understood, thanks for letting me know. I won't email again.\n\nWishing ${c.store} all the best.`;
        next = 'lost';
        break;
      default:
        body = `Thanks for getting back to me. ${stage === 'proposal' || stage === 'negotiating' ? 'Happy to answer anything about how the partnership would work.' : 'Happy to help with anything you need on ' + c.store + '.'}\n\nCould you tell me a bit more about what you have in mind?`;
    }
    return { intent, nextStage: next, attach, body: replyClean(`${hi}\n\n${body}`).replace(/:\n{3,}/g, ':\n\n\n') + `\n\n${c.sig}` };
  }

  /** AI reply using the user's own key. Returns { intent, nextStage, body } */
  async function aiReply(a, lead, settings, key, theirText) {
    const ai = settings.ai || {};
    const provider = ai.provider || 'claude';
    const model = ai.model || PROVIDERS[provider].defaultModel;
    if (!key || !model) throw aiError('Add your AI key in Settings → Message style', { fatal: true });
    const d = dealCfg(settings);
    const c = a ? buildCtx(a, lead.email, settings) : { fname: null, store: lead?.domain || 'the store', sig: settings.signature || 'Meshach' };
    const stage = effStage(lead);
    const thread = (lead?.thread || []).slice(-8).map((m) => `${m.from === 'me' ? 'ME' : 'THEM'}: ${m.text}`).join('\n\n');
    const system = [
      'You help a Shopify freelancer reply to a store owner who answered their cold email.',
      'The freelancer\'s sales strategy:',
      d.sample
        ? `1. UGC/product video pitch: when the owner first shows interest, the freelancer has ALREADY made a short video for their product and attaches it. Say "I went ahead and created a short video for your <product>. Here it is:" then leave an empty line for the attachment, ask if they like it, and mention you also made a few more videos for other products plus marketing materials built to bring more traffic and sales, asking if they'd like to see them. nextStage "sample", attach ["video"]. When they then say yes or that they like it: share the other videos and an external audit of the store (PDF attached) that points out what's holding sales back, then make the commission proposal in the same email. nextStage "proposal", attach ["videos","audit"].`
        : '1. UGC/product video pitch: when they show interest, share the external audit (PDF attached) and make the commission proposal in the same email. attach ["audit"].',
      '1b. Any other service: when they first show interest, say you did an external audit of their store (PDF attached), mention the top findings briefly, and make the commission proposal in the same email. nextStage "proposal", attach ["audit"].',
      `2. The proposal is a commission-based partnership instead of an upfront price: the freelancer does the work and earns ${d.pct}% of the sales their work brings in for ${d.months} months.`,
      `3. Tracking: ${trackingLine(d)} Reporting: ${reportingLine(d)}`,
      `4. Payment: ${payLine(d)}${d.feeOn && String(d.fee).trim() ? ` One-time setup fee: ${String(d.fee).trim()}.` : ' No setup fee.'}`,
      `5. What the freelancer delivers: ${deliverText(d, c, lead)}.`,
      '6. Answer questions honestly and simply. Handle doubts by pointing to the low risk (no sales, no commission). If they want different terms, stay flexible: ask what feels fair or suggest a shorter trial; never invent a new percentage yourself.',
      '7. If they accept: thank them, confirm the terms in one line, say you will send a short one-page agreement, then ask for Shopify collaborator access so you can run an internal analysis of the store and know what to start with. Ask them to send their 4-digit collaborator request code (Shopify admin → Settings → Users and permissions → Collaborators). Nothing else; set nextStage to "access" (waiting for the code). Do NOT set "won" yet.',
      '7c. If CURRENT DEAL STAGE is "access": if their reply contains the 4-digit collaborator code, thank them, say you will send the collaborator request now and ask them to approve it when it arrives, and that you will run the internal analysis and come back with the plan and agreement; intent "code", nextStage "won". If they have not sent the code yet, help them find it (Shopify admin → Settings → Users and permissions → Collaborators) and ask them to reply with it; nextStage "access".',
      '7b. The audit and the offer are sent ONCE. If CURRENT DEAL STAGE is "proposal" or "negotiating" (the offer was already sent), never send or mention attaching the audit or videos again. Any positive reply at that point (yes, sounds good, let\'s proceed, okay, interested) means they accept: follow rule 7.',
      '8. If they say not now, be gracious and ask if you can check back later. If they say no, thank them and promise not to email again.',
      'Writing rules: warm, human, short (under 120 words unless explaining terms), plain text, no exclamation marks, no emojis, never invent facts, results or past clients. Use only the terms above.',
      `Greeting: "Hi ${c.fname || (a ? c.store : '')},". Sign off with exactly:\n${c.sig}`,
      'Return ONLY JSON: {"intent": one of ["interested","accept","negotiate","how","price","trust","later","no","other","code"], "nextStage": one of ["replied","sample","proposal","negotiating","access","later","won","lost"], "attach": array of any of ["video","videos","audit"] that this reply says are attached (empty if none), "body": "the full reply with \\n line breaks"}',
    ].join('\n');
    const user = `ORIGINAL PITCH (what we pitched: ${lead?.service || 'unknown'}):\nSubject: ${lead?.subject || ''}\n${lead?.body || ''}\n\nCONVERSATION SO FAR:\n${thread || '(none)'}\n\nCURRENT DEAL STAGE: ${stage}\n\nTHEIR NEW REPLY:\n${theirText}\n\nSTORE: ${c.store}${a ? ` (${a.domain}, ${a.niche})` : ''}${a && global.NSAudit ? `\nTOP AUDIT FINDINGS: ${global.NSAudit.phrases(a, lead, settings, 3).join('; ') || 'none'}` : ''}`;
    const raw = await aiCall(provider, key, model, system, user);
    const m = String(raw || '').match(/\{[\s\S]*\}/);
    let j = {};
    try { j = JSON.parse(m ? m[0] : '{}'); } catch {}
    let body = String(j.body || '').replace(/\\n/g, '\n').trim();
    if (!body) throw aiError('The AI returned an empty reply');
    body = replyClean(body);
    const sigFirst = String(c.sig || '').split('\n')[0].trim();
    if (sigFirst && !body.includes(sigFirst)) body += `\n\n${c.sig}`;
    const attach = Array.isArray(j.attach) ? j.attach.filter((x) => ['video', 'videos', 'audit'].includes(x)) : [];
    // safety net: "won" only once they've actually sent the collaborator code
    if (j.nextStage === 'won' && classifyReply(theirText, 'access') !== 'code') j.nextStage = 'access';
    if (stage === 'access' && classifyReply(theirText, 'access') === 'code') j.nextStage = 'won';
    // safety net: after the offer, a positive reply must lead to the acceptance step, not another audit
    if ((stage === 'proposal' || stage === 'negotiating') && (attach.includes('audit') || j.intent === 'interested')) {
      return templateReply(a, lead, settings, theirText, 'accept');
    }
    return { intent: INTENTS[j.intent] ? j.intent : classifyReply(theirText, stage), nextStage: STAGES[j.nextStage] ? j.nextStage : stage, attach, body };
  }

  const Deals = { DEFAULTS: DEAL_DEFAULTS, STAGES, INTENTS, classify: classifyReply, template: templateReply, ai: aiReply, proposal: (a, lead, settings) => proposalText(dealCfg(settings), buildCtx(a, lead.email, settings), lead) };

  // kept for older callers
  function pickIssue(a, _x, settings = {}) { const p = choosePitch(a, settings); return p.key || (p.svc ? `svc:${p.svc.id}` : 'fallback'); }

  global.Pitches = {
    AI,
    Deals,
    compose,
    composeFollowup,
    choosePitch,
    pitchOptions,
    cleanStoreName,
    looksClosed,
    pickIssue,
    cleanSpam,
    SERVICE_OF,
    SEASONS,
    daysTo,
    selectedSeasons,
    firstName,
    ctx: buildCtx,
  };
})(window);
