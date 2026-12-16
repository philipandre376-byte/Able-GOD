/* NitroSend: detailed store audit (8–12 page PDF)
 * Built from the quick analysis (lead.a) plus the deep scan (/api/deep).
 * 10 sections, each with a score, what's working, and findings that carry real evidence
 * from the store (product names, counts, the actual page title, etc.).
 * Anything the scan could not check is left out of the findings and listed at the end.
 */
(function (global) {
  'use strict';

  const P = () => global.Pitches;
  const plural = (n, w, ws) => `${n} ${n === 1 ? w : ws || w + 's'}`;
  const list = (arr, n = 4) => {
    const a = (arr || []).filter(Boolean);
    if (!a.length) return '';
    const shown = a.slice(0, n).map((x) => `"${x}"`);
    return shown.join(', ') + (a.length > n ? ` and ${a.length - n} more` : '');
  };
  const pctOf = (n, d) => (d ? Math.round((n / d) * 100) : 0);
  const daysSince = (iso) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 864e5) : null);
  const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|live|aol|icloud|proton(mail)?|ymail|mail)\.[a-z.]+$/i;

  const SECTIONS = [
    ['design', 'Theme & design'],
    ['brand', 'Branding & identity'],
    ['home', 'Homepage & navigation'],
    ['product', 'Product pages'],
    ['catalog', 'Catalogue & collections'],
    ['pricing', 'Pricing & offers'],
    ['trust', 'Trust & credibility'],
    ['seo', 'SEO & discoverability'],
    ['speed', 'Speed & performance'],
    ['marketing', 'Marketing & retention'],
  ];

  /* ---------------- Checks ---------------- */
  // Each check adds strengths (what's working) or findings (what's holding sales back).
  function runChecks(a, d, c) {
    const out = Object.fromEntries(SECTIONS.map(([k]) => [k, { good: [], bad: [] }]));
    const good = (s, text) => out[s].good.push(text);
    const bad = (s, f) => out[s].bad.push({ on: true, ...f });
    const H = 'High', M = 'Medium', L = 'Low', Q = 'Quick win', PR = 'Project';
    const home = d?.home || {}, prods = d?.products || {}, colls = d?.collections || {}, pdps = d?.pdps || [], pol = d?.policies || {}, pages = d?.pages || {}, seo = d?.seo || {};
    const bs = a.bestseller || {}, cat = a.catalog || {}, des = a.design || {};
    const theme = d?.theme?.name || des.theme;
    const nProd = prods.scanned || cat.scanned || 0;
    const cur = (n) => (n == null ? '' : `${a.currency || d?.currency || ''} ${(+n).toFixed(2)}`.trim());
    const pdp0 = pdps[0] || null;
    const anyPdp = (k) => pdps.some((p) => p && p[k]);
    const pName = c.hasProduct ? `the ${c.product}` : 'your bestseller';

    /* 1. Theme & design */
    if (theme) {
      if (d?.theme?.vintage || des.vintage) bad('design', { sev: H, effort: PR, key: 'old_theme', title: `The store runs on an older theme (${theme})`, evidence: `Theme detected on the live store: ${theme}. This theme is no longer actively developed by Shopify.`, why: 'Older themes are slower, harder to update and miss the newer features shoppers now expect, such as better product galleries, quick add to cart and section-based pages.', fix: 'Move to a modern Online Store 2.0 theme and rebuild the key pages with the store\'s branding. The products and content stay the same.' });
      else if (d?.theme?.free) bad('design', { sev: M, effort: PR, key: 'free_theme', title: `The store uses ${theme}, a free theme shared by thousands of stores`, evidence: `Theme detected: ${theme} (one of Shopify's free themes).`, why: `Free themes work, but a store that looks like many others makes it harder for shoppers to remember the brand. Premium themes come with conversion features (mega menus, advanced product pages, quick view) built in.`, fix: 'Customise the theme heavily around the brand, or upgrade to a premium theme suited to this niche.' });
      else good('design', `Runs on ${theme}${des.paidTheme ? ', a premium theme' : ''}.`);
    }
    if (d?.theme && !d.theme.os2 && !(d.theme.vintage || des.vintage)) bad('design', { sev: M, effort: PR, title: 'The theme does not use Shopify\'s modern section system', evidence: 'No Online Store 2.0 sections were found on the homepage.', why: 'Without sections, every page change needs code, so the store is slow to improve and test.', fix: 'Update to an Online Store 2.0 theme so pages can be edited and improved with drag-and-drop sections.' });
    if (home.sections) {
      if (home.sections.length && home.sections.length < 4) bad('design', { sev: M, effort: Q, title: `The homepage only has ${plural(home.sections.length, 'section')}`, evidence: `Homepage sections found: ${home.sections.join(', ')}.`, why: 'A short homepage gives visitors little reason to keep browsing: no story, no best sellers, no reviews, no reason to trust the store.', fix: 'Build the homepage out to 6–8 sections: hero with a clear promise, best sellers, a collection grid, benefits, reviews, the brand story and an email signup.' });
      else if (home.sections.length >= 6) good('design', `The homepage is well built out with ${home.sections.length} sections.`);
    }
    if ((cat.mixedRatiosPct || 0) >= 35) bad('design', { sev: L, effort: Q, key: 'mixed_ratios', title: 'Product images use different shapes and sizes', evidence: `About ${cat.mixedRatiosPct}% of main product images don't match the most common shape.`, why: 'Collection pages look uneven and less professional when product photos are different shapes.', fix: 'Crop all main product images to one ratio (square or 4:5) with a consistent background.' });
    if (des.heroVideo) good('design', 'Uses video on the homepage.');

    /* 2. Branding & identity */
    if (des.customDomain === false) bad('brand', { sev: H, effort: Q, key: 'myshopify', title: 'The store still uses its .myshopify.com address', evidence: `Live address: ${a.domain}.`, why: 'A myshopify address looks unfinished and lowers trust at checkout.', fix: 'Connect a custom domain and set it as the main address.' });
    else good('brand', `Uses its own domain (${a.domain}).`);
    if (home.title != null) {
      if (/^(home|homepage|welcome|index|online store|shop|store)$/i.test(home.title.replace(/[–|-].*$/, '').trim()) || home.titleLen < 12) bad('brand', { sev: M, effort: Q, title: `The homepage title is "${home.title || '(empty)'}"`, evidence: `This is the text shown in the browser tab and as the headline in Google results.`, why: 'A generic title wastes the most valuable spot in Google results and doesn\'t tell shoppers who the store is or what it sells.', fix: `Use a clear title such as "${c.store} | ${(prods.types || [])[0] || a.niche || 'what the store sells'}" plus one key benefit, 50–60 characters long.` });
    }
    if (home.logoImage === false) bad('brand', { sev: M, effort: Q, title: 'No logo image in the header', evidence: 'The header shows the store name as plain text, not a logo.', why: 'A real logo makes the store look established and helps people remember the brand.', fix: 'Add a simple logo (even a clean wordmark) to the header and the favicon.' });
    if (home.favicon === false) bad('brand', { sev: L, effort: Q, title: 'No custom favicon', evidence: 'The browser tab shows the default icon, not the store\'s own.', why: 'It\'s a small detail, but stores without a favicon look unfinished in browser tabs and bookmarks.', fix: 'Upload a square version of the logo as the favicon in the theme settings.' });
    const emails = (d?.contact?.emails?.length ? d.contact.emails : a.emails) || [];
    const fm = emails.find((e) => FREE_MAIL.test(e));
    if (fm && !emails.some((e) => !FREE_MAIL.test(e))) bad('brand', { sev: M, effort: Q, key: 'freemail_contact', title: 'The contact email is a personal address', evidence: `Email shown on the store: ${fm}.`, why: 'A Gmail or Yahoo address makes the business look less established, especially to first-time buyers.', fix: `Set up a branded address like support@${(a.domain || '').replace(/^www\./, '')} and use it across the store.` });
    else if (emails.length) good('brand', `Uses a branded contact email (${emails.find((e) => !FREE_MAIL.test(e)) || emails[0]}).`);
    if (pages.about) {
      if (!pages.about.ok) bad('brand', { sev: M, effort: Q, key: 'no_about', title: 'No About page', evidence: 'No page was found at /pages/about or /pages/about-us.', why: 'People like to know who they\'re buying from. A real story and a face build trust quickly, especially for a small brand.', fix: 'Add a short About page: who runs the store, why it started, what makes the products different, and a photo.' });
      else if (pages.about.words < 120) bad('brand', { sev: L, effort: Q, title: 'The About page is very short', evidence: `About page length: about ${pages.about.words} words.`, why: 'A thin About page misses the chance to build trust and connect with shoppers.', fix: 'Expand it with the founder story, what makes the products different, and a photo.' });
      else good('brand', 'Has an About page that tells the brand story.');
    }
    const soc = Object.keys(home.socials || a.socials || {});
    if (soc.length) good('brand', `Links to ${soc.join(', ')}.`);
    else bad('brand', { sev: M, effort: Q, title: 'No social media profiles linked', evidence: 'No Instagram, TikTok, Facebook, YouTube or Pinterest links were found on the store.', why: 'Shoppers check social profiles to see if a brand is real and active. Social content is also a free source of traffic.', fix: 'Link active social profiles in the header or footer, and post product content there regularly.' });

    /* 3. Homepage & navigation */
    if (home.announcement) good('home', `Has an announcement bar: "${home.announcement}".`);
    else if (d) bad('home', { sev: L, effort: Q, title: 'No announcement bar', evidence: 'No announcement bar was found at the top of the store.', why: 'The bar at the top is seen by every visitor. It\'s the easiest place to show free shipping, a current offer or a guarantee.', fix: 'Add an announcement bar with the store\'s strongest offer, for example free shipping over a set amount.' });
    if (home.nav) {
      const n = home.nav.map((x) => x.toLowerCase());
      if (n.length && n.length <= 3 && n.every((x) => ['home', 'catalog', 'contact', 'shop', 'all products'].includes(x))) bad('home', { sev: H, effort: Q, title: 'The main menu is still Shopify\'s default menu', evidence: `Menu items: ${home.nav.join(', ')}.`, why: 'Shoppers use the menu to find what they want. "Catalog" tells them nothing about what the store sells, so many leave instead of browsing.', fix: `Rebuild the menu around how people shop: main categories${colls.titles?.length ? ` (for example ${colls.titles.slice(0, 3).join(', ')})` : ''}, best sellers, new arrivals, and About.` });
      else if (n.length && n.length < 4) bad('home', { sev: M, effort: Q, title: `The main menu only has ${plural(n.length, 'link')}`, evidence: `Menu items: ${home.nav.join(', ')}.`, why: 'A thin menu makes it hard for shoppers to find products.', fix: 'Add the main categories, best sellers and an About link to the menu.' });
      else if (n.length) good('home', `Clear menu: ${home.nav.slice(0, 6).join(', ')}.`);
    }
    if (home.search === false) bad('home', { sev: L, effort: Q, title: 'No search in the header', evidence: 'No search box or search link was found in the header.', why: 'Shoppers who search usually buy more. Without search, they have to browse to find a product.', fix: 'Turn on the search icon in the header (most themes have this built in).' });
    if (d && !home.testimonials && !(a.apps?.reviews || []).length) bad('home', { sev: M, effort: Q, title: 'No customer reviews or testimonials on the homepage', evidence: 'No reviews, testimonials or star ratings were found on the homepage.', why: 'New visitors look for proof that others bought and liked the products before they trust a store they don\'t know.', fix: 'Add a reviews or testimonials section to the homepage once reviews are collected.' });
    else if (home.testimonials) good('home', 'Shows customer reviews or testimonials on the homepage.');
    if (home.words != null && home.words < 120) bad('home', { sev: L, effort: Q, title: 'Very little text on the homepage', evidence: `The homepage has about ${home.words} words of text.`, why: 'Visitors and Google both need a few clear lines explaining what the store sells and why to buy from it.', fix: 'Add a clear headline, a short brand promise and 3–4 benefits (shipping, quality, guarantee).' });

    /* 4. Product pages */
    if (bs.photos != null) {
      if (bs.photos < 3) bad('product', { sev: H, effort: Q, key: 'few_photos_bestseller', title: `${c.hasProduct ? 'The ' + c.product : 'The bestseller'} has only ${plural(bs.photos, 'photo')}`, evidence: `${bs.title ? `"${bs.title}"` : 'Bestseller'}: ${plural(bs.photos, 'image')} on the product page.`, why: 'Shoppers can\'t touch the product, so photos do the selling. With one or two photos they have to guess the details, and guessing makes people leave. Strong product pages show 5 to 8 images.', fix: 'Add lifestyle shots, close-ups of materials and details, a size or scale photo, and the product in use.' });
      else good('product', `${c.hasProduct ? 'The ' + c.product : 'The bestseller'} has ${bs.photos} photos.`);
    }
    const hasVideo = (bs.videos || 0) > 0 || (a.apps?.video || []).length > 0 || anyPdp('video');
    if (a.bestseller && !hasVideo) bad('product', { sev: H, effort: PR, key: 'no_video', title: `No product video on ${pName}`, evidence: `No video was found on ${pdps.length ? plural(pdps.length, 'product page') + ' checked' : 'the bestseller page'}.`, why: 'Video is the closest thing to holding the product. It shows size, texture and how it works, and the same clips can run on TikTok, Reels and ads.', fix: `Add 2–3 short, phone-style videos (15–30 seconds) to ${pName} first, showing it in use.` });
    else if (hasVideo) good('product', 'Uses video on product pages.');
    if (bs.descWords != null && bs.descWords < 60) bad('product', { sev: H, effort: Q, key: 'thin_desc_bestseller', title: `The description on ${pName} is very short`, evidence: `${bs.title ? `"${bs.title}"` : 'Bestseller'} description: ${bs.descWords ? `about ${plural(bs.descWords, 'word')}` : 'no text at all'}.`, why: 'The description is where shoppers decide. A short one leaves out the benefits, sizing, materials and care, so people leave to look elsewhere.', fix: 'Rewrite it benefits-first, then the key details in short bullet points: size, materials, what\'s included, shipping and returns.' });
    if (pdps.length) {
      if (!anyPdp('shippingInfo')) bad('product', { sev: M, effort: Q, title: 'Product pages don\'t say when the order will arrive', evidence: `No delivery time or shipping details found on ${plural(pdps.length, 'product page')} checked.`, why: 'Delivery time is one of the top questions before buying. When it\'s missing, shoppers leave to find out, and many don\'t come back.', fix: 'Add a short shipping line under the Add to cart button, for example "Ships in 1–2 days, delivered in 5–7 days".' });
      if (!anyPdp('returnsInfo')) bad('product', { sev: M, effort: Q, title: 'No returns or guarantee mentioned on product pages', evidence: `No returns, refund or guarantee message found on ${plural(pdps.length, 'product page')} checked.`, why: 'A clear returns promise removes the risk of buying from a store the shopper doesn\'t know yet.', fix: 'Add a one-line guarantee near the Add to cart button, for example "30-day easy returns".' });
      if (anyPdp('expressCheckout')) good('product', 'Express checkout buttons (Shop Pay, Apple Pay, Google Pay) are on product pages.');
      else bad('product', { sev: M, effort: Q, key: 'no_express', title: 'No express checkout buttons on product pages', evidence: 'No Shop Pay / Apple Pay / Google Pay buttons found on the product pages checked.', why: 'Express checkout lets shoppers pay in a couple of taps. Without it, more people drop off between the product page and payment.', fix: 'Turn on dynamic checkout buttons in the theme and enable Shop Pay, Apple Pay and Google Pay.' });
      if (anyPdp('recommendations')) good('product', 'Shows related products ("You may also like").');
      else bad('product', { sev: L, effort: Q, title: 'No related products on product pages', evidence: 'No "You may also like" or related products section found.', why: 'Related products keep shoppers browsing and increase the number of items per order.', fix: 'Turn on product recommendations in the theme\'s product page template.' });
      if (!anyPdp('trustBadges') && !home.trustText) bad('product', { sev: L, effort: Q, title: 'No trust signals near the Add to cart button', evidence: 'No secure checkout, guarantee or satisfaction message found on the product pages checked.', why: 'Small trust messages next to the buy button reduce last-second doubts.', fix: 'Add a short row of trust points under the button: secure checkout, easy returns, fast shipping.' });
      if (/fashion|apparel|jewel/i.test(a.niche || '') && !anyPdp('sizeChart')) bad('product', { sev: M, effort: Q, title: 'No size guide on product pages', evidence: 'No size chart or size guide found on the product pages checked.', why: 'In fashion, sizing doubts are the biggest reason people don\'t buy, and the biggest cause of returns.', fix: 'Add a size guide link or pop-up next to the size selector.' });
      if (anyPdp('bnpl')) good('product', 'Offers buy now, pay later.');
    }

    /* 5. Catalogue & collections */
    if (nProd) {
      const one = prods.onePhoto || [];
      if (one.length && pctOf(one.length, nProd) >= 15) bad('catalog', { sev: pctOf(one.length, nProd) >= 40 ? H : M, effort: PR, key: 'few_photos_catalog', title: `${plural(one.length, 'product')} have only one photo`, evidence: `${pctOf(one.length, nProd)}% of the ${nProd} products checked, for example ${list(one)}.`, why: 'A single photo leaves shoppers with unanswered questions about size, detail and quality.', fix: 'Bring every product up to at least 4 photos, starting with the best sellers.' });
      const nd = [...(prods.noDesc || []), ...(prods.shortDesc || [])];
      if (nd.length && pctOf(nd.length, nProd) >= 20) bad('catalog', { sev: pctOf(nd.length, nProd) >= 40 ? H : M, effort: PR, key: 'thin_desc_catalog', title: `${plural(nd.length, 'product')} have missing or very short descriptions`, evidence: `${(prods.noDesc || []).length} with no description and ${(prods.shortDesc || []).length} under 50 words, for example ${list(nd)}.`, why: 'Short descriptions don\'t answer shoppers\' questions and give Google almost nothing to rank.', fix: 'Write benefit-led descriptions with clear details for every product, best sellers first.' });
      else if (!nd.length) good('catalog', 'Every product checked has a proper description.');
      if ((prods.dup || []).length) bad('catalog', { sev: M, effort: Q, key: 'dup_products', title: 'Some products are listed more than once', evidence: `Duplicates: ${list(prods.dup)}.`, why: 'Duplicate listings confuse shoppers, split reviews between copies and can hurt Google rankings.', fix: 'Merge duplicates into one product with variants, and redirect the old links.' });
      if ((prods.soldOut || []).length && pctOf(prods.soldOut.length, nProd) >= 15) bad('catalog', { sev: M, effort: Q, key: 'sold_out', title: `${plural(prods.soldOut.length, 'product')} are sold out`, evidence: `For example ${list(prods.soldOut)}.`, why: 'Landing on sold-out products is frustrating and makes the store look inactive.', fix: 'Hide sold-out products or move them to the end of collections, and add a "notify me when back in stock" button.' });
      if ((prods.noImage || []).length) bad('catalog', { sev: H, effort: Q, title: `${plural(prods.noImage.length, 'product')} have no image at all`, evidence: `For example ${list(prods.noImage)}.`, why: 'Products without a photo almost never sell and make the whole store look unfinished.', fix: 'Add photos or hide these products until they have them.' });
      if ((prods.shortTitle || []).length && pctOf(prods.shortTitle.length, nProd) >= 25) bad('catalog', { sev: L, effort: Q, key: 'weak_titles', title: 'Many product names are only one or two words', evidence: `For example ${list(prods.shortTitle)}.`, why: 'Very short names don\'t tell shoppers or Google what the product is, so they show up in fewer searches.', fix: 'Use clear names: product type, key feature and variant, for example "Linen Throw Pillow Cover, 18x18".' });
      const age = daysSince(prods.newestAt);
      if (age != null && age > 150) bad('catalog', { sev: L, effort: PR, title: `No new products in about ${Math.round(age / 30)} months`, evidence: `Most recent product added: ${new Date(prods.newestAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.`, why: 'Returning visitors and email subscribers need something new to come back for.', fix: 'Plan regular product drops or seasonal collections, even small ones.' });
      if (nProd >= 8 && !(prods.onePhoto || []).length && (prods.avgPhotos || 0) >= 4) good('catalog', `Products average ${prods.avgPhotos} photos each.`);
    }
    if (colls.count != null) {
      if ((colls.empty || []).length) bad('catalog', { sev: M, effort: Q, title: `${plural(colls.empty.length, 'collection')} ${colls.empty.length === 1 ? 'is' : 'are'} empty`, evidence: `Empty: ${list(colls.empty)}.`, why: 'Clicking into an empty collection feels broken and makes shoppers leave.', fix: 'Fill these collections or hide them from the menu and the homepage.' });
      if (colls.count >= 2 && colls.noDesc >= colls.count) bad('catalog', { sev: L, effort: Q, title: 'Collections have no descriptions', evidence: `${colls.noDesc} of ${colls.count} collections have no description text.`, why: 'Collection descriptions help Google rank category pages, which often bring more traffic than the homepage.', fix: 'Add 2–3 sentences to each collection describing what\'s in it and who it\'s for.' });
      if (colls.count === 0 && nProd > 8) bad('catalog', { sev: M, effort: Q, title: 'Products are not organised into collections', evidence: 'No collections were found apart from the default list of all products.', why: 'Without categories, shoppers have to scroll through everything to find what they want.', fix: 'Group products into 4–8 clear collections and link them from the menu.' });
      else if (colls.count >= 3) good('catalog', `Products are organised into ${colls.count} collections.`);
      if (colls.filters === true) good('catalog', 'Collection pages have filters and sorting.');
      else if (colls.filters === false && nProd >= 20) bad('catalog', { sev: L, effort: Q, title: 'No filters on collection pages', evidence: 'No filter or sort options found on the collection page checked.', why: 'With many products, filters (size, colour, price) help shoppers find the right one quickly.', fix: 'Turn on Shopify Search & Discovery filters for collections.' });
    }

    /* 6. Pricing & offers */
    if (prods.priceMin != null) good('pricing', `Prices range from ${cur(prods.priceMin)} to ${cur(prods.priceMax)} (typical price ${cur(prods.priceMedian)}).`);
    if ((prods.onSalePct || 0) >= 60 && nProd >= 5) bad('pricing', { sev: M, effort: Q, title: `${prods.onSalePct}% of products are permanently "on sale"`, evidence: `${prods.onSalePct}% of products checked show a crossed-out compare-at price${prods.bigDiscountPct >= 30 ? `, and ${prods.bigDiscountPct}% show a "was" price at least double the real price` : ''}.`, why: 'When everything is always on sale, shoppers stop believing the discounts, and big crossed-out prices can make a store look like a dropshipping site.', fix: 'Keep compare-at prices for real, time-limited sales, and use them on a few products at a time.' });
    if (home.freeShipping || a.conversion?.freeShipping) good('pricing', `Mentions free shipping${home.freeShipping ? `: "${home.freeShipping}"` : ''}.`);
    else if (d) bad('pricing', { sev: M, effort: Q, title: 'No free shipping offer is shown', evidence: 'No free shipping message found on the homepage.', why: 'Unexpected shipping costs are the most common reason people abandon their cart. A free shipping threshold also raises order value.', fix: `Offer free shipping over a set amount${prods.priceMedian ? ` (for example just above ${cur(prods.priceMedian * 1.5)})` : ''} and show it in the announcement bar.` });
    if (!(a.apps?.upsell || []).length && !anyPdp('quantityBreaks')) bad('pricing', { sev: M, effort: Q, key: 'no_upsell', title: 'No bundles, quantity discounts or upsells', evidence: 'No bundle, "buy more save more" or upsell tool was found.', why: 'Bundles and add-ons are one of the easiest ways to raise the value of each order from people who are already buying.', fix: 'Add bundles or "buy 2, save 10%" offers on best sellers, and a small add-on in the cart.' });
    else good('pricing', 'Uses bundles or upsells to raise order value.');
    if (prods.priceMedian >= 80 && !home.bnpl && !anyPdp('bnpl')) bad('pricing', { sev: L, effort: Q, title: 'No buy now, pay later option shown', evidence: `Typical price is ${cur(prods.priceMedian)} and no Klarna, Afterpay or Shop Pay Installments message was found.`, why: 'For higher-priced items, splitting the payment makes it easier to say yes.', fix: 'Turn on Shop Pay Installments (or Klarna / Afterpay) and show the message on product pages.' });

    /* 7. Trust & credibility */
    const reviewApps = [...new Set([...(a.apps?.reviews || []), ...pdps.flatMap((p) => p.reviewsWidget || [])])];
    const rc = bs.reviewCount || +(pdps.find((p) => p.reviewCount)?.reviewCount || 0);
    if (!reviewApps.length && !rc) bad('trust', { sev: H, effort: Q, key: 'no_reviews', title: 'No customer reviews on the store', evidence: 'No reviews app, star ratings or review count was found on the homepage or the product pages checked.', why: 'Reviews are the first thing many shoppers look for. Without them, new visitors have no proof that other people bought and liked the products.', fix: 'Install a reviews app, import any existing reviews, and set up automatic review requests after delivery, with photo reviews.' });
    else good('trust', `Collects customer reviews${reviewApps.length ? ` (${reviewApps.join(', ')})` : ''}${rc ? `, with ${rc} on the bestseller` : ''}${bs.rating ? ` rated ${bs.rating}` : ''}.`);
    if (d?.policies) {
      const names = { refund: 'refund', shipping: 'shipping', privacy: 'privacy', terms: 'terms of service' };
      const missing = Object.keys(names).filter((k) => pol[k] && pol[k].ok === false).map((k) => names[k]);
      const tmpl = Object.keys(names).filter((k) => pol[k]?.ok && pol[k].placeholder).map((k) => names[k]);
      if (missing.length) bad('trust', { sev: missing.includes('refund') || missing.includes('shipping') ? H : M, effort: Q, key: 'missing_policies', title: `Missing store policies: ${missing.join(', ')}`, evidence: `No ${missing.join(', ')} policy page was found under /policies/.`, why: 'Shoppers check the refund and shipping policies before buying from a store they don\'t know. Missing policies are a common reason first orders don\'t happen.', fix: 'Add clear policies in Shopify settings and link them in the footer.' });
      if (tmpl.length) bad('trust', { sev: H, effort: Q, title: `The ${tmpl.join(' and ')} ${tmpl.length > 1 ? 'policies still contain' : 'policy still contains'} template text`, evidence: 'Placeholder text such as "[Your store name]" was found in the policy.', why: 'Template text tells shoppers nobody is looking after the store, which badly hurts trust.', fix: 'Rewrite the policy with the store\'s real details: return window, who pays return shipping, and how refunds are paid.' });
      const okP = Object.keys(names).filter((k) => pol[k]?.ok && !pol[k].placeholder).map((k) => names[k]);
      if (okP.length >= 3 && !missing.length) good('trust', `Has ${okP.join(', ')} policies.`);
    } else if (a.trust?.policies) {
      const missing = Object.entries(a.trust.policies).filter(([, v]) => v === false).map(([k]) => k);
      if (missing.length) bad('trust', { sev: H, effort: Q, key: 'missing_policies', title: `Missing store policies: ${missing.join(', ')}`, evidence: `No ${missing.join(', ')} policy page was found.`, why: 'Shoppers check refund and shipping policies before buying from a store they don\'t know.', fix: 'Add clear policies in Shopify settings and link them in the footer.' });
    }
    if (pages.contact) {
      if (!pages.contact.ok) bad('trust', { sev: M, effort: Q, title: 'No contact page', evidence: 'No page was found at /pages/contact.', why: 'Shoppers want to know they can reach a real person if something goes wrong.', fix: 'Add a contact page with a form, an email address and a response time.' });
      else if (pages.contact.form) good('trust', 'Has a contact page with a form.');
    }
    if (d?.contact && !(d.contact.phones || []).length && !d.contact.address && !(d.home?.chat || []).length) bad('trust', { sev: L, effort: Q, title: 'Only email contact: no phone, address or live chat', evidence: 'No phone number, business address or chat tool was found.', why: 'More ways to get in touch make a small store feel more real and reliable.', fix: 'Add a WhatsApp or live chat button, and a business address in the footer if possible.' });
    if ((home.chat || []).length) good('trust', `Offers live chat (${home.chat.join(', ')}).`);
    const PAYN = { visa: 'Visa', master: 'Mastercard', 'american express': 'American Express', amex: 'American Express', paypal: 'PayPal', 'apple pay': 'Apple Pay', 'google pay': 'Google Pay', 'shopify pay': 'Shop Pay', 'shop pay': 'Shop Pay', klarna: 'Klarna', afterpay: 'Afterpay', discover: 'Discover', 'diners club': 'Diners Club', jcb: 'JCB', maestro: 'Maestro', venmo: 'Venmo', affirm: 'Affirm', sezzle: 'Sezzle', unionpay: 'UnionPay', ideal: 'iDEAL', bancontact: 'Bancontact' };
    if ((home.payIcons || []).length) good('trust', `Shows payment logos: ${[...new Set(home.payIcons.map((x) => PAYN[x] || x))].join(', ')}.`);
    else if (d) bad('trust', { sev: L, effort: Q, title: 'No payment logos shown', evidence: 'No Visa, Mastercard, PayPal or Apple Pay icons were found in the footer.', why: 'Familiar payment logos reassure shoppers that checkout is safe.', fix: 'Turn on the payment icons in the theme footer settings.' });

    /* 8. SEO & discoverability */
    if (home.title != null && home.titleLen >= 12 && (home.titleLen < 30 || home.titleLen > 70)) bad('seo', { sev: L, effort: Q, title: `The homepage title is ${home.titleLen < 30 ? 'too short' : 'too long'} for Google (${home.titleLen} characters)`, evidence: `Current title: "${home.title}".`, why: 'Google shows about 50–60 characters. Too short wastes space, too long gets cut off.', fix: 'Rewrite it to 50–60 characters: brand name, what the store sells, one benefit.' });
    if (home.desc != null) {
      if (!home.desc) bad('seo', { sev: M, effort: Q, key: 'weak_seo', title: 'The homepage has no meta description', evidence: 'No description tag found, so Google picks random text from the page.', why: 'The description is the sales pitch shown under the store\'s name in Google. Without one, fewer people click.', fix: 'Write a 140–160 character description with what the store sells and why to buy there.' });
      else if (home.descLen < 70 || home.descLen > 170) bad('seo', { sev: L, effort: Q, title: `The homepage meta description is ${home.descLen < 70 ? 'too short' : 'too long'} (${home.descLen} characters)`, evidence: `Current description: "${home.desc.slice(0, 160)}${home.desc.length > 160 ? '…' : ''}"`, why: 'Google shows about 150–160 characters, so the description should use that space well.', fix: 'Rewrite it to 140–160 characters.' });
      else good('seo', 'The homepage has a well-sized meta description.');
    } else if (!des.metaDescription) bad('seo', { sev: M, effort: Q, key: 'weak_seo', title: 'The homepage has no meta description', evidence: 'No description tag found on the homepage.', why: 'The description shown in Google results affects how many people click.', fix: 'Write a 140–160 character description.' });
    if (home.h1s && !home.h1s.length) bad('seo', { sev: L, effort: Q, title: 'The homepage has no main heading (H1)', evidence: 'No H1 heading found on the homepage.', why: 'The main heading tells Google what the page is about.', fix: 'Make the hero headline an H1 that includes what the store sells.' });
    const noAlt = prods.noAltPct ?? cat.noAltPct;
    if (noAlt != null && noAlt >= 50) bad('seo', { sev: M, effort: Q, title: `${noAlt}% of product images have no alt text`, evidence: `Alt text is missing on ${noAlt}% of the product images checked.`, why: 'Alt text helps products show up in Google Images and makes the store accessible to people using screen readers.', fix: 'Add short, descriptive alt text to product images, best sellers first.' });
    if (pdps.length) {
      if (pdps.some((p) => (p.jsonld || []).includes('Product'))) good('seo', 'Product pages have product data for Google (prices, availability).');
      else bad('seo', { sev: M, effort: Q, title: 'Product pages are missing structured data for Google', evidence: 'No Product structured data found on the product pages checked.', why: 'Structured data lets Google show prices, stock and star ratings in search results, which gets more clicks.', fix: 'Use a theme or app that outputs Product structured data, including reviews.' });
      if (pdps.every((p) => !p.metaDesc)) bad('seo', { sev: L, effort: Q, title: 'Product pages have no meta descriptions', evidence: `None of the ${plural(pdps.length, 'product page')} checked has a meta description.`, why: 'Product pages are what people find in Google. A good description gets more clicks.', fix: 'Write a short SEO description for each best-selling product.' });
    }
    if (seo.robotsBlocksAll) bad('seo', { sev: H, effort: Q, title: 'robots.txt blocks Google from the whole store', evidence: 'robots.txt contains "Disallow: /" for all crawlers.', why: 'Google cannot index the store at all, so it gets no free search traffic.', fix: 'Remove the rule blocking all pages from robots.txt.' });
    if (seo.sitemap === true) good('seo', 'Has a sitemap for Google.');
    if (d?.blog) {
      const age = daysSince(d.blog.lastAt);
      if (!d.blog.handle) bad('seo', { sev: M, effort: PR, title: 'No blog or helpful content', evidence: 'No blog was found on the store.', why: 'Helpful articles (guides, how-tos, gift ideas) are one of the best free ways to get found on Google.', fix: 'Start a blog with 2 articles a month answering the questions shoppers search for.' });
      else if (age != null && age > 120) bad('seo', { sev: L, effort: PR, title: `The blog hasn't been updated in about ${Math.round(age / 30)} months`, evidence: `${plural(d.blog.posts, 'post')} found, the latest from ${new Date(d.blog.lastAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.`, why: 'An inactive blog sends no new traffic and can make the store look abandoned.', fix: 'Post regularly, or remove the blog link until it\'s active.' });
      else if (d.blog.posts) good('seo', `Has an active blog (${plural(d.blog.posts, 'recent post')}).`);
    }

    /* 9. Speed & performance */
    const sp = a.speed || {};
    if (sp.score != null) {
      const src = sp.source === 'google' ? 'Google PageSpeed mobile score' : 'estimated mobile speed score';
      if (sp.score < 50) bad('speed', { sev: H, effort: PR, key: 'slow_mobile', title: `Slow on mobile (${src}: ${sp.score}/100)`, evidence: `${sp.estLoadSec ? `About ${sp.estLoadSec}s until the main content shows. ` : ''}${sp.appScripts ? `${sp.appScripts} app and third-party scripts load on the homepage. ` : ''}${sp.homeImages ? `${sp.homeImages} images on the homepage.` : ''}`.trim(), why: 'Most shoppers browse on their phones. Every extra second of loading loses visitors before they see a single product.', fix: 'Compress and resize images, lazy-load media below the fold, remove unused apps and their leftover code, and defer non-essential scripts.' });
      else if (sp.score < 70) bad('speed', { sev: M, effort: PR, key: 'slow_mobile', title: `Mobile speed could be better (${src}: ${sp.score}/100)`, evidence: `${sp.appScripts ? `${sp.appScripts} app and third-party scripts load on the homepage.` : ''}`.trim() || 'Score below the recommended 70.', why: 'Faster stores keep more visitors and convert better, especially on mobile data.', fix: 'Compress images, lazy-load media and remove apps that aren\'t used.' });
      else good('speed', `Loads well on mobile (${src}: ${sp.score}/100).`);
    }
    if ((sp.appScripts || 0) > 14 && (sp.score == null || sp.score >= 50)) bad('speed', { sev: M, effort: Q, key: 'app_bloat', title: `${sp.appScripts} app scripts load on the homepage`, evidence: `${sp.appScripts} third-party scripts found.`, why: 'Each app adds code every visitor has to download, slowing the store down.', fix: 'Review installed apps, remove the ones not in use, and leftover code from deleted apps.' });
    if ((sp.renderBlocking || 0) >= 6) bad('speed', { sev: L, effort: Q, title: `${sp.renderBlocking} scripts and styles block the page from showing`, evidence: `${sp.renderBlocking} render-blocking files in the page head.`, why: 'These files must load before anything appears, so visitors stare at a blank screen for longer.', fix: 'Defer non-essential scripts and load app code only on the pages that need it.' });
    if ((cat.lowResPct || prods.lowResPct || 0) >= 30) bad('speed', { sev: L, effort: Q, key: 'low_res', title: `${cat.lowResPct || prods.lowResPct}% of product images are low resolution`, evidence: `${cat.lowResPct || prods.lowResPct}% of images are under 800px wide.`, why: 'Small images look blurry on phones and when zoomed, which makes the store feel less premium.', fix: 'Upload images at least 1600px wide; Shopify resizes them automatically for each device.' });

    /* 10. Marketing & retention */
    const emailApps = a.apps?.email || [];
    if (emailApps.length) good('marketing', `Uses ${emailApps.join(', ')} for email marketing.`);
    else if (home.newsletter) bad('marketing', { sev: M, effort: Q, key: 'no_email_capture', title: 'There\'s a signup form, but no email marketing tool was found', evidence: 'A newsletter form is on the store, but no Klaviyo, Omnisend, Mailchimp or similar tool was detected.', why: 'Most visitors don\'t buy on their first visit. Automated emails (welcome, abandoned cart) bring them back and usually drive a large share of sales.', fix: 'Connect an email tool and set up a welcome series, abandoned cart and post-purchase emails.' });
    else bad('marketing', { sev: H, effort: Q, key: 'no_email_capture', title: 'No email signup to bring visitors back', evidence: 'No newsletter form or email marketing tool was found.', why: 'Most visitors don\'t buy on their first visit. Without an email signup, they leave and never hear from the store again.', fix: 'Add a signup pop-up with a small welcome offer, plus a welcome series and abandoned cart emails.' });
    const px = Object.entries(a.pixels || {}).filter(([, v]) => v).map(([k]) => ({ meta: 'Meta', google: 'Google', tiktok: 'TikTok', pinterest: 'Pinterest', snapchat: 'Snapchat' }[k] || k));
    if (px.length) good('marketing', `Tracking installed: ${px.join(', ')}.`);
    if (!(a.pixels?.meta || a.pixels?.tiktok)) bad('marketing', { sev: M, effort: Q, key: 'no_pixels', title: 'No Meta or TikTok tracking pixel', evidence: `Tracking found: ${px.length ? px.join(', ') : 'none'}.`, why: 'Without these pixels, the store can\'t retarget visitors or measure which ads and posts actually bring sales.', fix: 'Install the Meta and TikTok pixels through their official Shopify apps.' });
    if (a.christmas && !a.christmas.ready) bad('marketing', { sev: M, effort: Q, key: 'no_christmas', title: 'No seasonal or gift shopping section', evidence: 'No holiday, gift guide or seasonal collection found on the homepage or in collections.', why: 'Seasonal shoppers look for gift guides and holiday collections. Without them, the store misses its busiest buying periods.', fix: 'Create a gift or seasonal collection, a homepage banner and a short email campaign before the next big holiday.' });
    else if (a.christmas?.ready) good('marketing', 'Has seasonal or gift content ready.');
    if (soc.length && !Object.keys(home.socials || {}).includes('TikTok') && !(a.socials || {}).tiktok) bad('marketing', { sev: L, effort: PR, title: 'No TikTok presence', evidence: `Social profiles found: ${soc.join(', ')}.`, why: 'TikTok is one of the cheapest ways to reach new buyers with short product videos.', fix: 'Start a TikTok account and post short product videos 3–4 times a week.' });

    return out;
  }

  /* ---------------- Model ---------------- */
  const SEVW = { High: 3, Medium: 2, Low: 1 };
  function sectionScore(s) {
    const pen = s.bad.filter((f) => f.on !== false).reduce((x, f) => x + SEVW[f.sev], 0);
    return Math.max(2, Math.min(10, Math.round(10 - pen * 1.1 + Math.min(1, s.good.length * 0.25))));
  }
  function introFor(label, score, store) {
    if (score >= 8) return `This is a strong area for ${store}. A few small improvements will make it even better.`;
    if (score >= 6) return `This area is in decent shape, with some clear gaps that are costing sales.`;
    if (score >= 4) return `This area needs work. The issues below are likely turning visitors away before they buy.`;
    return `This is one of the weakest areas of ${store} and should be a priority.`;
  }

  function build(a, deep, lead, settings) {
    const c = P().ctx(a, lead?.email || '', settings);
    const b = settings.brand || {};
    const dcfg = { ...P().Deals.DEFAULTS, ...(settings.deal || {}) };
    const res = runChecks(a, deep && deep.ok ? deep : null, c);
    const sections = SECTIONS.map(([k, label]) => {
      const s = res[k];
      const bad = s.bad.slice(0, 6);
      const score = sectionScore({ good: s.good, bad });
      return { k, label, score, intro: introFor(label, score, c.store), good: s.good.slice(0, 5), bad };
    });
    // the service you pitched comes first in its section
    if (lead?.issueKey) sections.forEach((s) => { const i = s.bad.findIndex((f) => f.key === lead.issueKey); if (i > 0) s.bad.unshift(s.bad.splice(i, 1)[0]); });
    const overall = Math.round((sections.reduce((x, s) => x + s.score, 0) / sections.length) * 10) / 10;
    const all = sections.flatMap((s) => s.bad.map((f) => ({ ...f, section: s.label })));
    const nHigh = all.filter((f) => f.sev === 'High').length;
    const strong = [...sections].sort((x, y) => y.score - x.score).slice(0, 2).map((s) => s.label.toLowerCase());
    const weak = [...sections].sort((x, y) => x.score - y.score).slice(0, 3).map((s) => s.label.toLowerCase());
    const d = deep && deep.ok ? deep : null;
    const nProd = d?.products?.total ?? a.productCount ?? d?.products?.scanned ?? null;
    const cur = a.currency || d?.currency || '';
    const priceTxt = d?.products?.priceMin != null ? `${cur} ${d.products.priceMin.toFixed(2)}–${d.products.priceMax.toFixed(2)}`.trim() : (a.catalog?.priceMin != null ? `${cur} ${(+a.catalog.priceMin).toFixed(2)}–${(+a.catalog.priceMax).toFixed(2)}`.trim() : '—');
    const name = b.name || String(settings.signature || '').split('\n')[0].trim() || 'Your name';
    const video = /ugc|video/i.test(`${lead?.service || ''} ${lead?.issueKey || ''}`);
    const deliver = dcfg.deliverables && dcfg.deliverables.trim()
      ? dcfg.deliverables.trim().replace(/\.$/, '')
      : video ? 'fix the issues in this report and create short videos for your best products' : `fix the issues in this report${lead?.service ? ', starting with ' + lead.service.toLowerCase() : ''}`;
    const notChecked = [
      'Sales, traffic and conversion data (needs access to the Shopify admin)',
      'Installed apps that don\'t show on the storefront, and store settings',
      'The checkout steps after the cart',
      ...(d ? [] : ['Policies, About and contact pages, blog, menus and homepage sections (the deep scan did not run)']),
      ...((d?.skipped || []).length ? [`Some pages could not be loaded: ${d.skipped.slice(0, 5).join(', ')}`] : []),
      ...(a.speed?.source === 'google' ? [] : ['Exact Google PageSpeed scores (speed is estimated from page weight, scripts and server response)']),
    ];
    const facts = [
      ['Store', c.store],
      ['Website', a.domain],
      ['Theme', d?.theme?.name || a.design?.theme || 'Not detected'],
      ['Products', nProd != null ? String(nProd) : '—'],
      ['Collections', d?.collections?.count != null ? String(d.collections.count) : String(a.collectionCount ?? '—')],
      ['Price range', priceTxt],
      ['Market', [a.country || d?.country, cur].filter(Boolean).join(' · ') || '—'],
      ['Social', Object.keys(d?.home?.socials || a.socials || {}).join(', ') || 'None found'],
    ];
    const products = (d?.products?.top || []).filter((p) => p.image).slice(0, 4).map((p) => ({ ...p, note: [p.photos != null ? plural(p.photos, 'photo') : '', p.descWords != null ? `${plural(p.descWords, 'word')} of description` : '', p.soldOut ? 'sold out' : ''].filter(Boolean).join(' · ') }));
    return {
      v: 2,
      store: c.store, url: a.url || `https://${a.domain}`, domain: a.domain,
      date: new Date().toISOString().slice(0, 10),
      by: name, agency: b.agency || '', tagline: b.tagline || '', color: b.color || '#2563EB', logo: b.logo || '',
      overall, sections, facts, products, deep: !!d,
      summary: `${c.store}${a.niche ? `, a ${a.niche.toLowerCase()} store` : ''}${nProd ? ` with ${plural(+nProd, 'product')}` : ''}, ${overall >= 6.5 ? 'has a solid base to build on' : 'has real potential'}. Its strongest areas are ${strong.join(' and ')}. This external review found ${plural(all.length, 'issue')}${nHigh ? `, ${nHigh} of them high priority,` : ''} mostly in ${weak.join(', ')}. Every issue below comes with what we saw on the store, why it costs sales and how to fix it. Most are quick wins, and together they make the store more trustworthy, easier to shop and better at turning visitors into buyers.`,
      note: 'This is an external analysis: everything here is based on what any visitor can see on the live store. An internal analysis, through Shopify\'s collaborator access (no password needed), is the next step to confirm these findings and check sales data, apps and settings before any work starts.',
      roadmap: [
        ['Internal analysis', 'Collaborator access to confirm the findings and check sales data, apps and settings.'],
        ['Quick wins', 'Fix the high-priority and quick-win items in this report first, usually within 1–2 weeks.'],
        [video ? 'Videos & content' : 'Growth projects', video ? 'Short product videos for the store, TikTok, Reels and ads.' : 'The bigger projects: content, design and conversion improvements.'],
        ['Track & grow', 'Monthly results review: tracked sales, what\'s working, what\'s next.'],
      ],
      offer: `Here's my offer: I'll ${deliver}, with no upfront cost. Instead, I earn ${dcfg.pct}% of the sales my work brings in for the first ${dcfg.months} months. If it doesn't bring in sales, you don't pay any commission. It's low risk for you, and it means I only do well when ${c.store} does well.`,
      terms: termRows(dcfg),
      next: 'Would you like to go ahead? If this sounds good to you, just reply and let me know. From there, we\'ll start with the internal analysis and put everything in a simple one-page agreement.',
      notChecked,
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
  function recompute(m) {
    m.sections.forEach((s) => { if (s.scoreEdited == null) s.score = sectionScore(s); });
    m.overall = Math.round((m.sections.reduce((x, s) => x + s.score, 0) / m.sections.length) * 10) / 10;
    return m;
  }
  function priorities(m, n = 5) {
    const all = m.sections.flatMap((s) => s.bad.filter((f) => f.on !== false).map((f) => ({ ...f, section: s.label })));
    return all.sort((x, y) => SEVW[y.sev] - SEVW[x.sev]).slice(0, n);
  }

  /* ---------------- AI rewrite (user's own key) ---------------- */
  async function aiEnhance(m, a, settings, key) {
    const ai = settings.ai || {};
    const provider = ai.provider || 'claude';
    const mdl = ai.model || P().AI.PROVIDERS[provider].defaultModel;
    const data = {
      store: m.store, domain: m.domain, niche: a.niche, facts: Object.fromEntries(m.facts),
      homepage: a.pages?.home || null, productPage: a.pages?.product || null,
      sections: m.sections.map((s) => ({ k: s.k, label: s.label, score: s.score, working: s.good, findings: s.bad.filter((f) => f.on !== false).map((f, i) => ({ i, severity: f.sev, title: f.title, evidence: f.evidence, why: f.why, fix: f.fix })) })),
    };
    const system = [
      'You write the text of an external Shopify store audit that a freelancer sends to the store owner. It must read as written by a senior e-commerce consultant who studied this exact store.',
      'Use ONLY the facts, findings and evidence provided. Never invent numbers, sales figures, results, apps or facts about the store. Keep every finding; do not add new ones.',
      'Tone: professional, warm, specific, persuasive but honest. Plain English a store owner understands. No jargon, no emojis, no exclamation marks.',
      'summary: 4-5 sentences. Open with something genuinely good and specific about this store, then the biggest problems, then that they are fixable and what fixing them means for sales.',
      'For each section: intro (1-2 sentences about this store, specific). working: rewrite the strengths as short specific sentences (same meaning, same count). For each finding (by its i): title (under 14 words), why (2 sentences, specific to this store and niche), fix (2 sentences, concrete steps). Never change the evidence.',
      'Return ONLY JSON: {"summary": "...", "sections": [{"k": "same k", "intro": "...", "working": ["..."], "findings": [{"i": 0, "title": "...", "why": "...", "fix": "..."}]}]}',
    ].join('\n');
    const raw = await P().AI.call(provider, key, mdl, system, `STORE AUDIT DATA:\n${JSON.stringify(data)}`);
    const mm = String(raw || '').match(/\{[\s\S]*\}/);
    let j = {};
    try { j = JSON.parse(mm ? mm[0] : '{}'); } catch {}
    if (!j.summary && !Array.isArray(j.sections)) throw new Error('The AI returned an empty audit');
    const out = JSON.parse(JSON.stringify(m));
    out.ai = true;
    if (j.summary) out.summary = String(j.summary).trim();
    (j.sections || []).forEach((js) => {
      const s = out.sections.find((x) => x.k === js.k); if (!s) return;
      if (js.intro) s.intro = String(js.intro).trim();
      if (Array.isArray(js.working) && js.working.length === s.good.length) s.good = js.working.map((x) => String(x).trim());
      const onList = s.bad.filter((f) => f.on !== false);
      (js.findings || []).forEach((jf) => { const f = onList[jf.i]; if (!f) return; ['title', 'why', 'fix'].forEach((k) => { if (jf[k]) f[k] = String(jf[k]).trim(); }); });
    });
    return out;
  }

  /* ---------------- Product photos for the PDF ---------------- */
  // Shopify's CDN allows cross-origin images, so we can draw them into the PDF.
  function loadImage(src, maxW = 360) {
    return new Promise((res) => {
      if (!src) return res(null);
      const url = src.replace(/^\/\//, 'https://') + (src.includes('?') ? '&' : '?') + 'width=' + maxW;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => res(null), 8000);
      img.onload = () => {
        clearTimeout(timer);
        try {
          const sc = Math.min(1, maxW / img.naturalWidth);
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.naturalWidth * sc)); cv.height = Math.max(1, Math.round(img.naturalHeight * sc));
          const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
          res({ data: cv.toDataURL('image/jpeg', 0.82), w: cv.width, h: cv.height });
        } catch { res(null); }
      };
      img.onerror = () => { clearTimeout(timer); res(null); };
      img.src = url;
    });
  }

  /* ---------------- PDF ---------------- */
  const T = (s) => String(s ?? '')
    .replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
    .replace(/→/g, '>').replace(/…/g, '...').replace(/ /g, ' ').replace(/×/g, 'x')
    .replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ•]/g, '');
  function hexRgb(h) { const m = String(h || '').replace('#', '').match(/^([0-9a-f]{6})$/i); const n = m ? parseInt(m[1], 16) : 0x2563eb; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const scoreColor = (s) => (s >= 7 ? [22, 163, 74] : s >= 5 ? [217, 119, 6] : [220, 38, 38]);
  const sevColor = (s) => (s === 'High' ? [220, 38, 38] : s === 'Medium' ? [217, 119, 6] : [100, 116, 139]);
  const slug = (s) => String(s || 'store').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'store';
  const fmtDate = (iso) => { try { return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return iso; } };

  async function pdf(m, onStep) {
    const JsPDF = await global.NSAudit.loadJsPdf();
    onStep && onStep('Loading product photos…');
    const photos = await Promise.all((m.products || []).map((p) => loadImage(p.image)));
    onStep && onStep('Building PDF…');
    const doc = new JsPDF({ unit: 'pt', format: 'a4' });
    const W = 595.28, H = 841.89, M = 46, CW = W - M * 2, BOTTOM = H - 58;
    const acc = hexRgb(m.color);
    const ink = [17, 24, 39], body = [55, 65, 81], mute = [107, 114, 128], line = [226, 232, 240], soft = [246, 248, 251], green = [22, 163, 74];
    let y = M;
    const font = (size, style = 'normal', col = ink) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...col); };
    const lines = (txt, w, size, style = 'normal') => { doc.setFont('helvetica', style); doc.setFontSize(size); return doc.splitTextToSize(T(txt), w); };
    const newPage = () => { doc.addPage(); y = M; };
    const ensure = (h) => { if (y + h > BOTTOM) newPage(); };
    const para = (txt, { size = 10, col = body, w = CW, x = M, lh = 1.45, style = 'normal' } = {}) => {
      for (const ln of lines(txt, w, size, style)) { ensure(size * lh); font(size, style, col); doc.text(ln, x, y); y += size * lh; }
    };
    const h2 = (txt, sub) => {
      ensure(70); y += 4;
      doc.setFillColor(...acc); doc.rect(M, y - 13, 4, 19, 'F');
      font(16, 'bold'); doc.text(T(txt), M + 13, y + 2);
      if (sub) { font(9.5, 'normal', mute); doc.text(T(sub), M + 13, y + 17); y += 14; }
      y += 22;
    };
    const pill = (txt, x, yy, col, w) => { font(7.5, 'bold', [255, 255, 255]); const tw = w || doc.getTextWidth(T(txt)) + 14; doc.setFillColor(...col); doc.roundedRect(x, yy - 9, tw, 13, 6.5, 6.5, 'F'); doc.text(T(txt), x + tw / 2, yy, { align: 'center' }); return tw; };

    /* ---- page 1: cover ---- */
    doc.setFillColor(15, 23, 42); doc.rect(0, 0, W, 300, 'F');
    doc.setFillColor(...acc); doc.rect(0, 300, W, 5, 'F');
    let cy = 70;
    if (m.logo) { try { const pr = doc.getImageProperties(m.logo); const lh = 44, lw = Math.min(150, (pr.width / pr.height) * lh); doc.addImage(m.logo, M, 40, lw, lh); cy = 120; } catch {} }
    font(10, 'bold', [148, 163, 184]); doc.text('STORE AUDIT & GROWTH PROPOSAL', M, cy);
    font(32, 'bold', [255, 255, 255]); const tl = lines(m.store, CW, 32, 'bold').slice(0, 2); doc.text(tl, M, cy + 40);
    font(11, 'normal', [203, 213, 225]); doc.text(T(`${m.domain}  ·  ${fmtDate(m.date)}`), M, cy + 40 + tl.length * 34);
    font(10, 'normal', [148, 163, 184]); doc.text('Audited by', M, 272);
    font(12, 'bold', [255, 255, 255]); doc.text(T(m.by + (m.agency ? '  ·  ' + m.agency : '')), M + 58, 272);
    if (m.tagline) { font(9, 'normal', [148, 163, 184]); doc.text(T(m.tagline), M, 288); }
    y = 340;
    // external note
    const nl = lines(m.note, CW - 30, 9.5);
    doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(M, y, CW, nl.length * 13.5 + 34, 6, 6, 'FD');
    doc.setFillColor(...acc); doc.rect(M, y, 4, nl.length * 13.5 + 34, 'F');
    font(10, 'bold'); doc.text('Please note: this is an external analysis', M + 16, y + 19);
    font(9.5, 'normal', body); doc.text(nl, M + 16, y + 34);
    y += nl.length * 13.5 + 58;
    // store at a glance + overall score
    font(13, 'bold'); doc.text('The store at a glance', M, y); y += 14;
    const fy = y;
    m.facts.forEach(([k, v], i) => {
      const ry = fy + i * 22;
      if (i % 2 === 0) { doc.setFillColor(...soft); doc.rect(M, ry, CW - 170, 22, 'F'); }
      font(9.5, 'bold'); doc.text(T(k), M + 10, ry + 14.5);
      font(9.5, 'normal', body); doc.text(lines(v, CW - 300, 9.5)[0] || '', M + 110, ry + 14.5);
    });
    const bx = M + CW - 150;
    doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(bx, fy, 150, m.facts.length * 22, 8, 8, 'FD');
    font(9, 'bold', mute); doc.text('OVERALL SCORE', bx + 75, fy + 34, { align: 'center' });
    font(46, 'bold', scoreColor(m.overall)); doc.text(String(m.overall), bx + 75, fy + 92, { align: 'center' });
    font(10, 'normal', mute); doc.text('out of 10', bx + 75, fy + 112, { align: 'center' });
    const nIss = m.sections.reduce((x, s) => x + s.bad.filter((f) => f.on !== false).length, 0);
    font(9.5, 'normal', body); doc.text(T(`${nIss} issues across ${m.sections.length} areas`), bx + 75, fy + 140, { align: 'center' });

    /* ---- page 2: summary, scorecard, priorities ---- */
    newPage();
    h2('Executive summary');
    para(m.summary, { size: 10.5, col: [31, 41, 55] });
    y += 12;
    h2('Scorecard', 'Each area is scored out of 10 from what we found on the live store.');
    m.sections.forEach((s, i) => {
      const ry = y + i * 21;
      font(10, 'normal', body); doc.text(T(`${i + 1}. ${s.label}`), M, ry + 10);
      const barX = M + 180, barW = CW - 180 - 46;
      doc.setFillColor(...line); doc.roundedRect(barX, ry + 2, barW, 10, 5, 5, 'F');
      doc.setFillColor(...scoreColor(s.score)); doc.roundedRect(barX, ry + 2, Math.max(10, (barW * s.score) / 10), 10, 5, 5, 'F');
      font(10, 'bold'); doc.text(`${s.score}/10`, M + CW, ry + 11, { align: 'right' });
    });
    y += m.sections.length * 21 + 18;
    h2('Top priorities', 'The changes likely to make the biggest difference to sales, in order.');
    priorities(m, 5).forEach((f, i) => {
      const tl2 = lines(f.title, CW - 120, 10.5, 'bold');
      ensure(tl2.length * 14 + 22);
      doc.setFillColor(...acc); doc.circle(M + 9, y - 3.5, 9, 'F');
      font(9, 'bold', [255, 255, 255]); doc.text(String(i + 1), M + 9, y, { align: 'center' });
      font(10.5, 'bold'); doc.text(tl2, M + 26, y);
      pill(f.sev.toUpperCase(), M + CW - 62, y, sevColor(f.sev), 62);
      y += tl2.length * 14;
      font(9, 'normal', mute); doc.text(T(`${f.section} · ${f.effort}`), M + 26, y); y += 18;
    });

    /* ---- sections ---- */
    m.sections.forEach((s, si) => {
      const on = s.bad.filter((f) => f.on !== false);
      if (!on.length && !s.good.length) return;
      ensure(220);
      // header band
      doc.setFillColor(...soft); doc.roundedRect(M, y - 4, CW, 40, 6, 6, 'F');
      doc.setFillColor(...acc); doc.roundedRect(M, y - 4, 6, 40, 3, 3, 'F');
      font(15, 'bold'); doc.text(T(`${si + 1}. ${s.label}`), M + 18, y + 21);
      font(13, 'bold', scoreColor(s.score)); doc.text(`${s.score}/10`, M + CW - 14, y + 21, { align: 'right' });
      y += 52;
      para(s.intro, { size: 10, col: [31, 41, 55] });
      y += 4;
      if (s.good.length) {
        ensure(30); font(9, 'bold', green); doc.text("WHAT'S WORKING", M, y); y += 13;
        s.good.forEach((g) => { const gl = lines(g, CW - 16, 9.5); ensure(gl.length * 13 + 2); font(9.5, 'normal', body); doc.setFillColor(...green); doc.circle(M + 3, y - 3, 2.2, 'F'); doc.text(gl, M + 12, y); y += gl.length * 13 + 2; });
        y += 6;
      }
      // product photos with the product section
      if (s.k === 'product' && m.products?.length && photos.some(Boolean)) {
        const items = m.products.map((p, i) => ({ p, img: photos[i] })).filter((x) => x.img).slice(0, 4);
        const gap = 10, cw = (CW - gap * (items.length - 1)) / items.length, ih = Math.min(cw, 120);
        ensure(ih + 50);
        font(9, 'bold', mute); doc.text('PRODUCTS WE LOOKED AT', M, y); y += 8;
        items.forEach(({ p, img }, i) => {
          const x = M + i * (cw + gap);
          doc.setDrawColor(...line); doc.rect(x, y, cw, ih);
          const r = Math.min((cw - 8) / img.w, (ih - 8) / img.h); const iw = img.w * r, ihh = img.h * r;
          try { doc.addImage(img.data, 'JPEG', x + (cw - iw) / 2, y + (ih - ihh) / 2, iw, ihh); } catch {}
          font(8.5, 'bold'); doc.text(lines(p.title, cw, 8.5, 'bold').slice(0, 1), x, y + ih + 11);
          font(7.5, 'normal', mute); doc.text(lines(p.note, cw, 7.5).slice(0, 2), x, y + ih + 21);
        });
        y += ih + 42;
      }
      if (on.length) {
        ensure(30); font(9, 'bold', [220, 38, 38]); doc.text("WHAT'S HOLDING SALES BACK", M, y); y += 15;
        on.forEach((f) => {
          const tl3 = lines(f.title, CW - 150, 11, 'bold');
          const el = f.evidence ? lines(f.evidence, CW - 34, 9) : [];
          const wl = lines(f.why, CW - 20, 9.5), fl = lines(f.fix, CW - 20, 9.5);
          ensure(Math.min(tl3.length * 15 + el.length * 12 + 24 + 40, 200));
          font(11, 'bold'); doc.text(tl3, M, y);
          const pw = pill(f.sev.toUpperCase(), M + CW - 64, y - 1, sevColor(f.sev), 64);
          font(7.5, 'bold', mute); doc.text(T(f.effort.toUpperCase()), M + CW - pw - 8, y - 1, { align: 'right' });
          y += tl3.length * 15 - 2;
          if (el.length) {
            ensure(el.length * 12 + 14);
            doc.setFillColor(...soft); doc.rect(M + 10, y - 2, CW - 10, el.length * 12 + 10, 'F');
            doc.setFillColor(...line); doc.rect(M + 10, y - 2, 2.5, el.length * 12 + 10, 'F');
            font(9, 'italic', [75, 85, 99]); doc.text(el, M + 22, y + 9);
            y += el.length * 12 + 16;
          }
          ensure(26); font(8, 'bold', acc); doc.text('WHY IT MATTERS', M + 10, y); y += 11;
          para(f.why, { size: 9.5, w: CW - 20, x: M + 10, lh: 1.38 });
          y += 2; ensure(26); font(8, 'bold', acc); doc.text('HOW TO FIX IT', M + 10, y); y += 11;
          para(f.fix, { size: 9.5, w: CW - 20, x: M + 10, lh: 1.38 });
          y += 8; doc.setDrawColor(...line); doc.line(M, y, M + CW, y); y += 16;
        });
      }
      y += 8;
    });

    /* ---- quick wins vs projects ---- */
    const allOn = m.sections.flatMap((s) => s.bad.filter((f) => f.on !== false).map((f) => ({ ...f, section: s.label })));
    const qw = allOn.filter((f) => f.effort === 'Quick win').sort((x, z) => SEVW[z.sev] - SEVW[x.sev]).slice(0, 10);
    const pj = allOn.filter((f) => f.effort !== 'Quick win').sort((x, z) => SEVW[z.sev] - SEVW[x.sev]).slice(0, 8);
    newPage();
    h2('Action plan', 'Quick wins can usually be done within days. Projects take longer but have the biggest long-term impact.');
    const table = (title, rows, col) => {
      ensure(40); font(10, 'bold', col); doc.text(T(title), M, y); y += 8;
      rows.forEach((f, i) => {
        const tl4 = lines(f.title, CW - 170, 9.5);
        const rh = Math.max(22, tl4.length * 12.5 + 10);
        ensure(rh);
        if (i % 2 === 0) { doc.setFillColor(...soft); doc.rect(M, y, CW, rh, 'F'); }
        font(9.5, 'normal', ink); doc.text(tl4, M + 8, y + 14.5);
        font(8.5, 'normal', mute); doc.text(T(f.section), M + CW - 150, y + 14.5);
        pill(f.sev.toUpperCase(), M + CW - 60, y + 14, sevColor(f.sev), 54);
        y += rh;
      });
      y += 16;
    };
    if (qw.length) table(`Quick wins (${qw.length})`, qw, green);
    if (pj.length) table(`Bigger projects (${pj.length})`, pj, acc);

    /* ---- roadmap ---- */
    ensure(150);
    h2('The roadmap');
    const n = m.roadmap.length, gap = 12, boxW = (CW - gap * (n - 1)) / n;
    const descL = m.roadmap.map(([, dd]) => lines(dd, boxW - 18, 8.5).slice(0, 8));
    const boxH = Math.max(...descL.map((l) => l.length)) * 12 + 50;
    ensure(boxH + 10);
    m.roadmap.forEach(([t], i) => {
      const x = M + i * (boxW + gap);
      doc.setFillColor(...soft); doc.setDrawColor(...line); doc.roundedRect(x, y, boxW, boxH, 6, 6, 'FD');
      doc.setFillColor(...acc); doc.circle(x + 16, y + 18, 9, 'F');
      font(9, 'bold', [255, 255, 255]); doc.text(String(i + 1), x + 16, y + 21.5, { align: 'center' });
      font(9.5, 'bold'); doc.text(lines(t, boxW - 36, 9.5, 'bold').slice(0, 2), x + 30, y + 21);
      font(8.5, 'normal', [75, 85, 99]); doc.text(descL[i], x + 9, y + 44);
      if (i < n - 1) { doc.setFillColor(...acc); const ax = x + boxW + 2, ay = y + boxH / 2; doc.triangle(ax, ay - 5, ax, ay + 5, ax + 8, ay, 'F'); }
    });
    y += boxH + 26;

    /* ---- offer ---- */
    {
      const offerH = 40 + lines(m.offer, CW, 10.5).length * 15.3 + m.terms.length * 26 + lines(m.next, CW - 28, 10.5, 'bold').length * 14 + 60;
      if (y + offerH > BOTTOM && offerH < H - 120) newPage();
    }
    h2('Partnership offer');
    para(m.offer, { size: 10.5, col: [31, 41, 55] });
    y += 8;
    m.terms.forEach(([k, v], i) => {
      const vl = lines(v, CW - 160, 9.5);
      const rh = Math.max(24, vl.length * 13 + 11);
      ensure(rh);
      if (i % 2 === 0) { doc.setFillColor(...soft); doc.rect(M, y, CW, rh, 'F'); }
      font(9.5, 'bold'); doc.text(T(k), M + 10, y + 15);
      font(9.5, 'normal', body); doc.text(vl, M + 160, y + 15);
      y += rh;
    });
    y += 16;
    const nx = lines(m.next, CW - 28, 10.5, 'bold');
    ensure(nx.length * 14 + 30);
    doc.setFillColor(...acc); doc.roundedRect(M, y, CW, nx.length * 14 + 22, 6, 6, 'F');
    font(10.5, 'bold', [255, 255, 255]); doc.text(nx, M + 14, y + 18);
    y += nx.length * 14 + 40;

    /* ---- what this audit could not check ---- */
    if (m.notChecked?.length) {
      ensure(60);
      font(10, 'bold'); doc.text('What this external audit could not check', M, y); y += 14;
      m.notChecked.forEach((t) => { const l2 = lines(t, CW - 14, 9); ensure(l2.length * 12 + 2); font(9, 'normal', mute); doc.text('•', M, y); doc.text(l2, M + 10, y); y += l2.length * 12 + 2; });
      y += 10;
    }
    ensure(20); font(10, 'normal', mute); doc.text(T(`${m.by}${m.agency ? ' · ' + m.agency : ''}`), M, y);

    /* ---- footer ---- */
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      if (i > 1) { doc.setDrawColor(...line); doc.line(M, H - 40, W - M, H - 40); }
      font(8, 'normal', i > 1 ? mute : [148, 163, 184]);
      doc.text(T(`${m.store} · External store audit by ${m.by}${m.agency ? ', ' + m.agency : ''}`), M, H - 26);
      doc.text(`Page ${i} of ${pages}`, W - M, H - 26, { align: 'right' });
    }
    return { blob: doc.output('blob'), pages, name: `${slug(m.store)}-store-audit.pdf`, photos: photos.filter(Boolean).length };
  }

  global.NSAudit2 = { SECTIONS, build, recompute, priorities, aiEnhance, pdf, runChecks };
})(window);
