/**
 * NitroSend — runs on every Netlify deploy (see netlify.toml).
 * Replaces __SITE_URL__ with your live address and __BUILD_DATE__ with today's date
 * in every page, the sitemap and robots.txt. If you add a custom domain later,
 * everything updates automatically on the next deploy.
 */
import fs from 'node:fs';
import path from 'node:path';

const PUBLIC = path.resolve('public');
const site = (process.env.URL || process.env.DEPLOY_PRIME_URL || '').replace(/\/+$/, '');
const today = new Date().toISOString().slice(0, 10);
const EXT = new Set(['.html', '.xml', '.txt', '.webmanifest']);

let files = 0;
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) { walk(p); continue; }
    if (!EXT.has(path.extname(name))) continue;
    const src = fs.readFileSync(p, 'utf8');
    if (!src.includes('__SITE_URL__') && !src.includes('__BUILD_DATE__')) continue;
    fs.writeFileSync(p, src.replaceAll('__SITE_URL__', site).replaceAll('__BUILD_DATE__', today));
    files++;
  }
}
walk(PUBLIC);
console.log(`NitroSend SEO build: ${files} files updated for ${site || '(relative links)'}`);
