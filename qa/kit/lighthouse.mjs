// Lighthouse scores (performance, accessibility, best practices, SEO) for any site, mobile and desktop.
//   node qa/kit/lighthouse.mjs --base https://example.com --only /,/about --form mobile
// Uses `npx lighthouse` (downloaded on first run, nothing to install) with your installed Edge or Chrome.
// Defaults to the first 5 sitemap pages. Fails (exit 1) when a score is below --min (default 90).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BASE, pagePaths, edgePath } from './_args.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const min = Number(arg('min', 90));
const forms = arg('form', 'mobile,desktop').split(',');
const chrome = edgePath();
if (!chrome) throw new Error('Set CHROME_PATH to an Edge or Chrome executable.');
const paths = (await pagePaths()).slice(0, arg('only') || arg('limit') ? undefined : 5);
const out = mkdtempSync(join(tmpdir(), 'lh-'));
const rows = [];

for (const path of paths) {
  for (const form of forms) {
    const file = join(out, `${form}-${path.replace(/\W+/g, '_')}.json`);
    execFileSync('npx', ['--yes', 'lighthouse', BASE + path, '--quiet', '--output=json', `--output-path=${file}`,
      `--only-categories=performance,accessibility,best-practices,seo`, ...(form === 'desktop' ? ['--preset=desktop'] : []),
      '--chrome-flags=--headless=new --no-sandbox'], { env: { ...process.env, CHROME_PATH: chrome }, stdio: 'ignore', shell: true });
    const r = JSON.parse(readFileSync(file, 'utf8'));
    const s = (k) => Math.round(r.categories[k].score * 100);
    const lcp = (r.audits['largest-contentful-paint'].numericValue / 1000).toFixed(1);
    const cls = r.audits['cumulative-layout-shift'].numericValue.toFixed(3);
    const tbt = Math.round(r.audits['total-blocking-time'].numericValue);
    rows.push({ path, form, perf: s('performance'), a11y: s('accessibility'), bp: s('best-practices'), seo: s('seo'), lcp: `${lcp}s`, cls, tbt: `${tbt}ms` });
  }
}
console.table(rows);
const low = rows.filter((r) => [r.perf, r.a11y, r.bp, r.seo].some((v) => v < min));
console.log(low.length ? `${low.length} run(s) below ${min}` : `all scores ${min} or higher`);
process.exit(low.length ? 1 : 0);
