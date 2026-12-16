/* NitroSend — Shopify services catalog
 *
 * Every service a Shopify developer / expert can offer, from small fixes to the biggest projects.
 *   id      unique key
 *   cat     category
 *   name    shown in the app
 *   phrase  plain words used inside emails (no sales jargon)
 *   issues  store problems NitroSend can detect automatically → email becomes store-specific
 *   general true = fits almost any store (used in Auto mode when no specific problem is found)
 */
(function (global) {
  'use strict';

  const CATEGORIES = [
    'Store setup & launch',
    'Design & branding',
    'Theme & custom development',
    'Apps & integrations',
    'Speed & technical health',
    'Product pages & content',
    'Photos & video',
    'Conversion & checkout',
    'Email, SMS & retention',
    'Paid marketing & tracking',
    'SEO & content marketing',
    'Social media & influencers',
    'Seasonal & campaigns',
    'Operations & fulfilment',
    'International & B2B',
    'Migrations & platform',
    'Support, audits & maintenance',
  ];

  const S = (cat, id, name, phrase, extra = {}) => ({ cat: CATEGORIES[cat], id, name, phrase, issues: [], general: false, ...extra });

  const SERVICES = [
    /* 0 — Store setup & launch */
    S(0, 'new-store', 'Full Shopify store build', 'building a complete new store from scratch'),
    S(0, 'store-setup', 'Store setup & configuration', 'getting the store settings, payments and shipping set up properly'),
    S(0, 'dropship-store', 'Dropshipping store setup', 'setting up a dropshipping store with suppliers connected'),
    S(0, 'one-product-store', 'One-product store build', 'building a focused one-product store'),
    S(0, 'domain-setup', 'Custom domain & email setup', 'connecting a proper domain and branded email', { issues: ['myshopify'] }),
    S(0, 'payments-setup', 'Payment gateway setup', 'setting up more ways for customers to pay'),
    S(0, 'shipping-setup', 'Shipping rates & zones setup', 'setting up clear shipping rates and zones'),
    S(0, 'tax-setup', 'Taxes & duties setup', 'getting taxes and duties set up correctly'),
    S(0, 'legal-pages', 'Policy & legal pages', 'writing clear refund, shipping and privacy pages'),
    S(0, 'store-launch', 'Launch checklist & go-live', 'a full launch checklist before going live'),

    /* 1 — Design & branding */
    S(1, 'store-redesign', 'Store redesign', 'a fresh redesign of the store', { issues: ['old_theme'], general: true }),
    S(1, 'homepage-design', 'Homepage design', 'redesigning the homepage so it tells your story faster', { general: true }),
    S(1, 'landing-pages', 'Landing pages', 'dedicated landing pages for your best products'),
    S(1, 'mobile-design', 'Mobile design improvements', 'making the store feel better on phones', { issues: ['mixed_ratios'] }),
    S(1, 'logo-branding', 'Logo & brand identity', 'a stronger logo and brand look'),
    S(1, 'brand-guidelines', 'Brand guidelines', 'simple brand guidelines so everything looks consistent'),
    S(1, 'banners-graphics', 'Banners & graphics', 'fresh banners and graphics for the store'),
    S(1, 'collection-pages', 'Collection page design', 'cleaner collection pages that are easier to browse'),
    S(1, 'about-page', 'About & story page', 'an about page that tells your story'),
    S(1, 'accessibility', 'Accessibility improvements', 'making the store easier to use for everyone'),

    /* 2 — Theme & custom development */
    S(2, 'theme-setup', 'Theme installation & setup', 'setting up a theme properly'),
    S(2, 'theme-customization', 'Theme customization', 'customizing the theme to fit your brand', { general: true }),
    S(2, 'custom-theme', 'Custom theme development', 'a fully custom theme built for your brand'),
    S(2, 'os2-migration', 'Online Store 2.0 upgrade', 'upgrading to a modern Shopify theme', { issues: ['old_theme'] }),
    S(2, 'custom-sections', 'Custom Liquid sections', 'custom sections built just for your store'),
    S(2, 'bug-fixes', 'Bug fixes & theme issues', 'fixing small bugs and layout issues'),
    S(2, 'custom-features', 'Custom features & functionality', 'custom features your theme can’t do yet'),
    S(2, 'product-customizer', 'Product customizer / personalization', 'letting customers personalize products'),
    S(2, 'headless', 'Headless Shopify (Hydrogen)', 'a headless Shopify build for speed and flexibility'),
    S(2, 'shopify-plus-dev', 'Shopify Plus development', 'Shopify Plus features like checkout extensions and scripts'),
    S(2, 'checkout-extensions', 'Checkout extensions', 'custom checkout extensions'),
    S(2, 'metafields', 'Metafields & dynamic content', 'using metafields to show richer product details'),

    /* 3 — Apps & integrations */
    S(3, 'custom-app', 'Custom Shopify app development', 'a custom app built for exactly what you need'),
    S(3, 'app-setup', 'App installation & setup', 'setting up the right apps properly'),
    S(3, 'app-cleanup', 'App audit & cleanup', 'cleaning up apps that slow the store down', { issues: ['app_bloat'] }),
    S(3, 'api-integration', 'API & third-party integrations', 'connecting the store to the other tools you use'),
    S(3, 'erp-integration', 'ERP / inventory system integration', 'connecting the store to your inventory or ERP system'),
    S(3, 'crm-integration', 'CRM integration', 'connecting customer data to your CRM'),
    S(3, 'accounting-integration', 'Accounting integration', 'connecting the store to your accounting software'),
    S(3, 'marketplace-integration', 'Amazon, eBay & Etsy integration', 'listing your products on other marketplaces too'),
    S(3, 'automation', 'Shopify Flow & automations', 'automating repetitive store tasks'),

    /* 4 — Speed & technical health */
    S(4, 'speed-optimization', 'Speed optimization', 'making the store load faster on phones', { issues: ['slow_mobile', 'app_bloat'], general: true }),
    S(4, 'core-web-vitals', 'Core Web Vitals fixes', 'fixing the technical speed scores Google checks'),
    S(4, 'image-optimization', 'Image compression & optimization', 'compressing images so pages load faster'),
    S(4, 'code-cleanup', 'Code cleanup', 'cleaning up leftover code from old apps'),
    S(4, 'broken-links', 'Broken links & 404 fixes', 'fixing broken links and missing pages'),
    S(4, 'security-review', 'Security & permissions review', 'a quick security and staff permissions check'),

    /* 5 — Product pages & content */
    S(5, 'product-page-optimization', 'Product page optimization', 'making product pages clearer and more convincing', { issues: ['thin_desc_bestseller', 'thin_desc_catalog', 'no_express'], general: true }),
    S(5, 'product-descriptions', 'Product description writing', 'rewriting product descriptions so they answer buyer questions', { issues: ['thin_desc_bestseller', 'thin_desc_catalog'] }),
    S(5, 'product-titles', 'Product title optimization', 'clearer product names that are easier to find', { issues: ['weak_titles'] }),
    S(5, 'product-upload', 'Product upload & listing', 'uploading and listing products properly'),
    S(5, 'bulk-editing', 'Bulk product editing', 'cleaning up products in bulk'),
    S(5, 'variants-setup', 'Variants & options setup', 'setting up sizes, colours and options cleanly'),
    S(5, 'size-charts', 'Size charts & product FAQs', 'size charts and quick FAQs on product pages'),
    S(5, 'collections-setup', 'Collections & navigation', 'organizing collections and menus so products are easy to find', { issues: ['sold_out'] }),
    S(5, 'copywriting', 'Website copywriting', 'sharper words across the homepage and key pages'),
    S(5, 'catalog-cleanup', 'Catalog cleanup', 'tidying up sold out and outdated products', { issues: ['sold_out'] }),

    /* 6 — Photos & video */
    S(6, 'ugc-videos', 'UGC videos', 'short real-person videos of your products', { issues: ['no_video'], general: true }),
    S(6, 'product-videos', 'Product demo videos', 'short demo videos of your products', { issues: ['no_video'] }),
    S(6, 'video-ad-creatives', 'Video creatives for social', 'scroll-stopping videos for social media'),
    S(6, 'product-photography', 'Product photography', 'clean product photos from every angle', { issues: ['few_photos_bestseller', 'few_photos_catalog'], general: true }),
    S(6, 'lifestyle-photos', 'Lifestyle photos', 'lifestyle photos that show products in real life', { issues: ['few_photos_bestseller', 'few_photos_catalog'] }),
    S(6, 'photo-editing', 'Photo editing & retouching', 'cleaning up and retouching product photos', { issues: ['low_res', 'mixed_ratios'] }),
    S(6, 'background-removal', 'Background removal & consistency', 'consistent clean backgrounds on every photo', { issues: ['mixed_ratios'] }),
    S(6, '3d-ar', '3D models & AR', '3D product views customers can spin around'),
    S(6, 'gifs-animations', 'GIFs & product animations', 'short animations that show products in action'),

    /* 7 — Conversion & checkout */
    S(7, 'cro-audit', 'Conversion audit (CRO)', 'a review of what stops visitors from checking out', { general: true }),
    S(7, 'upsells-bundles', 'Upsells & bundles', 'bundles and add-ons that make each basket bigger', { issues: ['no_upsell'] }),
    S(7, 'reviews-setup', 'Reviews & social proof setup', 'showing reviews and photos from happy customers', { issues: ['no_reviews'] }),
    S(7, 'checkout-optimization', 'Checkout optimization', 'a faster, smoother checkout', { issues: ['no_express'] }),
    S(7, 'trust-badges', 'Trust signals & guarantees', 'trust signals that make new visitors feel safe'),
    S(7, 'cart-drawer', 'Cart drawer & free-shipping bar', 'a smarter cart with a shipping progress bar'),
    S(7, 'sticky-atc', 'Sticky add-to-cart', 'an add-to-cart button that stays in view on phones'),
    S(7, 'quiz-finder', 'Product quiz / finder', 'a quick quiz that helps people pick the right product'),
    S(7, 'subscriptions', 'Subscriptions setup', 'subscriptions so customers get refills automatically'),
    S(7, 'loyalty', 'Loyalty & rewards program', 'a rewards program that brings customers back'),
    S(7, 'ab-testing', 'A/B testing', 'testing page changes to see what works best'),
    S(7, 'live-chat', 'Live chat & WhatsApp setup', 'live chat so shoppers can ask questions'),
    S(7, 'back-in-stock', 'Back-in-stock & pre-orders', 'back-in-stock alerts and early reservations', { issues: ['sold_out'] }),

    /* 8 — Email, SMS & retention */
    S(8, 'email-popups', 'Email & SMS signup popups', 'a signup popup so visitors can hear from you again', { issues: ['no_email_capture'] }),
    S(8, 'email-flows', 'Email flows (Klaviyo / Omnisend)', 'automatic emails like welcome and abandoned cart', { issues: ['no_email_capture'], general: true }),
    S(8, 'abandoned-cart', 'Abandoned cart recovery', 'bringing back people who left items in their cart', { issues: ['no_email_capture'] }),
    S(8, 'email-campaigns', 'Email newsletters & campaigns', 'regular emails your customers actually open'),
    S(8, 'email-design', 'Email template design', 'nicely designed email templates'),
    S(8, 'sms-marketing', 'SMS marketing setup', 'text message updates for your customers'),
    S(8, 'post-purchase', 'Post-purchase & review requests', 'follow-up emails after each purchase'),
    S(8, 'winback', 'Win-back campaigns', 'bringing back customers who haven’t been back in a while'),

    /* 9 — Paid marketing & tracking */
    S(9, 'pixel-tracking', 'Meta & TikTok pixel / tracking setup', 'proper tracking so you can reach visitors again', { issues: ['no_pixels'] }),
    S(9, 'meta-campaigns', 'Facebook & Instagram campaigns', 'Facebook and Instagram campaigns'),
    S(9, 'tiktok-campaigns', 'TikTok campaigns', 'TikTok campaigns for your products'),
    S(9, 'google-shopping', 'Google Shopping & Merchant Center', 'getting your products into Google Shopping'),
    S(9, 'google-campaigns', 'Google search campaigns', 'Google search campaigns'),
    S(9, 'pinterest-campaigns', 'Pinterest campaigns', 'Pinterest campaigns'),
    S(9, 'retargeting', 'Retargeting campaigns', 'reaching people again after they visit', { issues: ['no_pixels'] }),
    S(9, 'analytics-setup', 'Google Analytics 4 & reporting', 'clear tracking and reports so you know what works'),

    /* 10 — SEO & content marketing */
    S(10, 'seo-audit', 'SEO audit', 'a review of how the store shows up on Google', { issues: ['weak_seo'], general: true }),
    S(10, 'on-page-seo', 'On-page SEO', 'page titles and descriptions that help Google find you', { issues: ['weak_seo', 'weak_titles'] }),
    S(10, 'technical-seo', 'Technical SEO', 'fixing the technical things that hold Google rankings back', { issues: ['weak_seo'] }),
    S(10, 'keyword-research', 'Keyword research', 'finding the search terms your customers use'),
    S(10, 'blog-content', 'Blog writing', 'helpful blog posts that bring people in from Google'),
    S(10, 'schema-markup', 'Rich results (schema)', 'star ratings and prices showing in Google results'),
    S(10, 'local-seo', 'Local SEO & Google Business', 'showing up in local searches'),
    S(10, 'link-building', 'Link building', 'getting other sites to link to the store'),
    S(10, 'alt-text', 'Image alt text', 'image descriptions that help Google and accessibility', { issues: ['weak_seo'] }),

    /* 11 — Social media & influencers */
    S(11, 'social-content', 'Social media content', 'regular content for your social pages'),
    S(11, 'social-management', 'Social media management', 'running your social pages for you'),
    S(11, 'influencer-outreach', 'Influencer outreach', 'finding creators to feature your products'),
    S(11, 'affiliate-program', 'Affiliate program setup', 'an affiliate program so others promote you'),
    S(11, 'instagram-shop', 'Instagram & Facebook Shop setup', 'tagging products in Instagram and Facebook posts'),
    S(11, 'tiktok-shop', 'TikTok Shop setup', 'selling directly on TikTok Shop'),

    /* 12 — Seasonal & campaigns */
    S(12, 'seasonal-setup', 'Seasonal store setup', 'getting the store ready for the next big season', { issues: ['no_christmas'], general: true }),
    S(12, 'gift-guide', 'Gift guide pages', 'gift guide pages that make picking a gift easy', { issues: ['no_christmas'] }),
    S(12, 'bfcm-prep', 'Black Friday / Cyber Monday prep', 'getting the store ready for the biggest weekend of the year', { issues: ['no_christmas'] }),
    S(12, 'countdown-banners', 'Countdown & announcement banners', 'countdown banners and shipping cutoff notices'),
    S(12, 'product-launch', 'Product launch campaigns', 'a proper launch plan for new products'),
    S(12, 'giveaways', 'Giveaways & contests', 'giveaways that grow your audience'),

    /* 13 — Operations & fulfilment */
    S(13, 'inventory', 'Inventory management', 'keeping stock levels accurate', { issues: ['sold_out'] }),
    S(13, 'fulfilment-setup', 'Fulfilment & 3PL setup', 'connecting a fulfilment partner'),
    S(13, 'print-on-demand', 'Print-on-demand setup', 'print-on-demand products'),
    S(13, 'supplier-sourcing', 'Product & supplier sourcing', 'finding reliable suppliers'),
    S(13, 'order-tracking', 'Order tracking page', 'a tracking page so customers can follow their delivery'),
    S(13, 'returns-portal', 'Returns & exchanges portal', 'an easy returns and exchanges page'),
    S(13, 'pos-setup', 'Shopify POS setup', 'Shopify POS for in-person selling'),

    /* 14 — International & B2B */
    S(14, 'b2b-wholesale', 'B2B / wholesale setup', 'wholesale pricing for business customers'),
    S(14, 'multi-currency', 'Multi-currency & Shopify Markets', 'selling in more countries and currencies'),
    S(14, 'translation', 'Store translation', 'translating the store for other languages'),
    S(14, 'expansion-stores', 'International expansion stores', 'separate stores for other countries'),

    /* 15 — Migrations & platform */
    S(15, 'woo-migration', 'WooCommerce → Shopify migration', 'moving from WooCommerce to Shopify'),
    S(15, 'platform-migration', 'Wix, Squarespace & BigCommerce migration', 'moving to Shopify from another platform'),
    S(15, 'plus-upgrade', 'Shopify Plus upgrade', 'upgrading to Shopify Plus'),
    S(15, 'data-migration', 'Products, customers & orders migration', 'moving products, customers and past purchases over safely'),
    S(15, 'theme-migration', 'Theme switch without losing content', 'switching themes without losing anything', { issues: ['old_theme'] }),

    /* 16 — Support, audits & maintenance */
    S(16, 'store-audit', 'Full store audit', 'a full review of the store with a clear fix list', { general: true }),
    S(16, 'maintenance', 'Monthly maintenance retainer', 'ongoing monthly help so nothing breaks'),
    S(16, 'consulting', 'Shopify strategy & consulting', 'a strategy session on what to do next'),
    S(16, 'training', 'Shopify training', 'showing your team how to run the store'),
    S(16, 'virtual-assistant', 'Shopify virtual assistant', 'day-to-day store tasks handled for you'),
    S(16, 'customer-support', 'Customer support setup', 'a simple customer support setup'),
  ];

  const BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id, s]));

  // Which services cover a detected problem, best match first
  function servicesForIssue(issueKey) {
    return SERVICES.filter((s) => s.issues.includes(issueKey));
  }

  global.NS_SERVICES = { CATEGORIES, SERVICES, BY_ID, servicesForIssue };
})(typeof window !== 'undefined' ? window : globalThis);
