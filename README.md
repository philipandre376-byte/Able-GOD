# NitroSend — by MeshCode

Free Shopify store analysis and personal outreach for Shopify freelancers.

## Files

```
nitrosend/
├── netlify.toml                    # Netlify settings (build, functions, headers)
├── package.json / package-lock.json# Netlify Blobs (account + data storage)
├── scripts/seo-build.mjs           # Fills in your site address for SEO on every deploy
├── netlify/
│   ├── functions/
│   │   ├── analyze.mjs             # /api/analyze  store analyzer (login or free audit)
│   │   ├── auth.mjs                # /api/auth     sign up, login, admin approval
│   │   └── data.mjs                # /api/data     cloud sync, sent counter, leaderboard
│   └── lib/
│       ├── analyzer.cjs            # the store analyzer
│       └── ns.mjs                  # shared helpers (storage, tokens, passwords)
└── public/
    ├── index.html                  # landing page
    ├── app/index.html              # the NitroSend app (login required): Load, Send, Replies, Stats, Leaderboard, Settings
    ├── pitches.js                  # email writer
    ├── services.js                 # 138 Shopify services
    ├── free-store-audit/           # free public audit tool
    ├── shopify-services/           # full services list (SEO)
    ├── shopify-store-audit-tool/   # keyword pages (SEO)
    ├── shopify-cold-email-tool/
    ├── find-shopify-store-owner-emails/
    ├── shopify-outreach-for-freelancers/
    ├── guides/                     # 5 guides + index
    ├── about/                      # About MeshCode
    ├── assets/nitro.css, og.png    # site styles + social share image
    ├── 404.html, robots.txt, sitemap.xml, favicon.svg, site.webmanifest
```

## Deploy

1. Upload everything to your GitHub repo with the same folders.
2. **Delete** the old `netlify/functions/analyze.js` from GitHub (it moved to `netlify/lib/analyzer.cjs`).
3. Netlify deploys automatically. It installs `@netlify/blobs` and runs the SEO build.

## Addresses

- `/` — landing page
- `/app/` — the app
- `/free-store-audit/` — free audit (8 per hour per network, no login)

## Admin

- The admin email is `meshcodeshopifyagency@gmail.com`. Sign up with it and you're approved instantly.
- To change or add admins: Netlify → Site configuration → Environment variables → `NS_ADMIN_EMAILS` (comma-separated).
- Admin tab: approve, reject, turn off, reset password, delete.

## Google

After the first deploy:
1. Open Google Search Console → add your site.
2. Submit `https://YOUR-SITE.netlify.app/sitemap.xml`.
