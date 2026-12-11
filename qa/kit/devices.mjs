// Mobile and tablet QA for any site: console errors, failed requests, horizontal overflow, content cut off at the
// screen edge, undersized tap targets and unreadable text, at real phone and tablet sizes with touch emulation.
//   node qa/kit/devices.mjs --base http://127.0.0.1:4173 [--only /,/about] [--sizes 320,390,768] [--shots .shots/devices]
// Needs playwright-core and an installed Edge or Chrome (CHROME_PATH to override). Exit code 1 on any finding.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { BASE, pagePaths, edgePath } from './_args.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
// 280 Galaxy Fold folded, 320 iPhone SE 1st gen, 360 common Android, 390 iPhone 14, 412 Pixel, 430 iPhone Pro Max, 768 and 820 iPad.
const sizes = arg('sizes', '280,320,360,390,412,430,768,820').split(',').map(Number);
const shots = arg('shots');
if (shots) mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: edgePath(), headless: true });
const paths = await pagePaths();
const bad = [];

for (const w of sizes) {
  const touch = w < 900;
  const ctx = await browser.newContext({ viewport: { width: w, height: touch ? 800 : 1000 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
  for (const path of paths) {
    const page = await ctx.newPage(), errs = [];
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text()));
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('requestfailed', (r) => errs.push(`request failed ${r.url()}`));
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3000); // let intro animations settle before measuring
    const r = await page.evaluate(() => {
      const vw = innerWidth;
      const visible = (e) => { const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const offscreen = [...document.querySelectorAll('h1,h2,h3,p,li,a,button,img')].filter((e) => visible(e) && !e.closest('[aria-hidden="true"], .skip, .slide, .slides, [data-scroll], .demo-list') && (e.getBoundingClientRect().right > vw + 1 || e.getBoundingClientRect().left < -1)).slice(0, 3).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent || e.alt || '').trim().slice(0, 28)}"`);
      const small = [...document.querySelectorAll('a[href],button,input,select,textarea,[role="button"]')].filter((e) => { if (!visible(e)) return false; const b = e.getBoundingClientRect(); return (b.width < 24 || b.height < 24) && !e.closest('p,li,span,label') && !e.matches('.skip'); }).length;
      const tiny = [...document.querySelectorAll('p,li,a,span,label,td')].filter((e) => visible(e) && !e.closest('[aria-hidden="true"]') && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11).length;
      return { overflow: document.documentElement.scrollWidth - vw, offscreen, small, tiny };
    });
    if (r.overflow > 0) bad.push(`overflow ${r.overflow}px  ${path} @${w}`);
    if (r.offscreen.length) bad.push(`cut off at edge  ${path} @${w}: ${r.offscreen.join(', ')}`);
    if (r.small) bad.push(`${r.small} tap target(s) under 24px  ${path} @${w}`);
    if (r.tiny) bad.push(`${r.tiny} text node(s) under 11px  ${path} @${w}`);
    if (errs.length) bad.push(`console  ${path} @${w}: ${errs[0].slice(0, 110)}`);
    if (shots) await page.screenshot({ path: `${shots}/${w}${path.replace(/\W+/g, '_') || '_home'}.png` });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(`${paths.length} pages x ${sizes.length} sizes against ${BASE}`);
console.log(bad.length ? `${bad.length} findings\n` + bad.join('\n') : 'all clean');
process.exit(bad.length ? 1 : 0);
