// On-page SEO audit for any site. No browser needed.
//   node qa/kit/seo-audit.mjs --base https://example.com            (uses its sitemap.xml)
//   node qa/kit/seo-audit.mjs --base http://127.0.0.1:4173 --sitemap dist/sitemap.xml
// Checks: status, <html lang>, title and description length, one h1, canonical, viewport, Open Graph,
// valid JSON-LD, image alt text, noindex, plus robots.txt and sitemap sanity. Exit code 1 if anything fails.
import { BASE, pagePaths } from './_args.mjs';

const bad = [];
const note = (path, msg) => bad.push(`${path}  ${msg}`);
const paths = await pagePaths();
const titles = new Map();

for (const path of paths) {
  const res = await fetch(BASE + path, { redirect: 'manual' });
  if (res.status !== 200) { note(path, `status ${res.status}`); continue; }
  const html = await res.text();
  const get = (re) => html.match(re)?.[1]?.trim();
  const title = get(/<title>([^<]*)<\/title>/);
  const desc = get(/<meta\s+name="description"\s+content="([^"]*)"/);
  const noindex = /<meta\s+name="robots"[^>]*noindex/i.test(html);

  if (!/<html[^>]*\slang="/.test(html)) note(path, 'missing <html lang>');
  if (!title) note(path, 'missing <title>');
  else {
    if (title.length > 65) note(path, `title ${title.length} chars (aim for 65 or fewer)`);
    if (titles.has(title)) note(path, `duplicate title with ${titles.get(title)}`);
    titles.set(title, path);
  }
  if (!desc) note(path, 'missing meta description');
  else if (desc.length < 70 || desc.length > 165) note(path, `description ${desc.length} chars (aim for 70 to 160)`);
  const h1s = (html.match(/<h1[\s>]/g) || []).length;
  if (h1s !== 1) note(path, `${h1s} h1 elements (want exactly 1)`);
  if (!noindex && !/<link\s+rel="canonical"/.test(html)) note(path, 'missing canonical');
  if (!/<meta\s+name="viewport"/.test(html)) note(path, 'missing viewport meta');
  for (const p of ['og:title', 'og:description', 'og:image']) if (!noindex && !html.includes(`property="${p}"`)) note(path, `missing ${p}`);
  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { note(path, 'invalid JSON-LD'); }
  }
  const noAlt = (html.match(/<img\b(?![^>]*\balt=)[^>]*>/g) || []).length;
  if (noAlt) note(path, `${noAlt} img without alt`);
}

const robots = await fetch(`${BASE}/robots.txt`);
if (robots.status !== 200) note('/robots.txt', `status ${robots.status}`);
else if (!/sitemap:/i.test(await robots.text())) note('/robots.txt', 'no Sitemap: line');

console.log(`${paths.length} pages audited against ${BASE}`);
console.log(bad.length ? `${bad.length} issues\n` + bad.join('\n') : 'all clean');
process.exit(bad.length ? 1 : 0);
