// Finds text that lands on other text, or runs out of the box it is drawn on. node qa/kit/overlap.mjs --base http://localhost:4173 --pages /,/tour
import { chromium } from 'playwright-core';
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://localhost:4173');
const pages = arg('pages', '/,/tour,/features,/compare,/about,/privacy,/404.html,/brand').split(',');
const widths = arg('widths', '320,360,393,412,430,768,900,1024,1280,1440,1920').split(',').map(Number);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
let total = 0;
for (const path of pages) {
  for (const w of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: w < 700 ? 800 : 860 }, deviceScaleFactor: 1, hasTouch: w < 700, isMobile: w < 700 });
    await page.goto(base + path, { waitUntil: 'networkidle' });
    await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' });
    const h = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 500) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(40); }
    await page.waitForTimeout(500);
    const hits = await page.evaluate(() => {
      const boxes = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) {
        const el = n.parentElement;
        if (!n.textContent.trim() || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (el.closest('svg,[aria-hidden="true"],script,style')) continue;
        let fixed = false;
        for (let a = el; a; a = a.parentElement) if (['fixed', 'sticky'].includes(getComputedStyle(a).position)) fixed = true;
        if (fixed) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        for (const b of r.getClientRects()) {
          // ignore text cut away by a scrolling or clipping parent
          let { left, right, top, bottom } = b;
          for (let a = el; a && a !== document.body; a = a.parentElement) {
            const s = getComputedStyle(a);
            if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const c = a.getBoundingClientRect(); left = Math.max(left, c.left); right = Math.min(right, c.right); top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); }
          }
          // glyph boxes carry leading, so compare only the middle band of each line
          const pad = (bottom - top) * 0.22;
          if (right - left > 2 && bottom - top > 4) boxes.push({ n, text: n.textContent.trim().slice(0, 30), left, right, top: top + pad, bottom: bottom - pad });
        }
      }
      const out = [];
      // Text wider than its own button, chip or card.
      const seen = new Set();
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) {
        const el = n.parentElement;
        if (!n.textContent.trim() || el.closest('svg,script,style,[aria-hidden="true"]') || !el.checkVisibility()) continue; // faded-out scenes count too
        if (getComputedStyle(el).position === 'absolute') continue; // captions placed outside on purpose
        let box = el, scrolls = false;
        while (box && box !== document.body) {
          const s = getComputedStyle(box);
          if (/auto|scroll/.test(s.overflowX)) scrolls = true;
          if (s.display !== 'inline' && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderLeftWidth) > 0)) break;
          box = box.parentElement;
        }
        if (!box || box === document.body || scrolls || seen.has(n)) continue;
        const r = document.createRange(); r.selectNodeContents(n);
        const t = r.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (t.width && (t.right > b.right + 1 || t.left < b.left - 1)) { seen.add(n); out.push(`OUT OF BOX "${n.textContent.trim().slice(0, 30)}" by ${Math.round(Math.max(t.right - b.right, b.left - t.left))}px`); }
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        if (a.n === b.n) continue;
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 3 && y > 3) out.push(`"${a.text}" x "${b.text}"`);
      }
      return [...new Set(out)];
    });
    if (hits.length) { total += hits.length; console.log(`${path} @${w}: ${hits.slice(0, 12).join(' | ')}`); }
    await page.close();
  }
}
console.log(total ? `${total} overlaps` : 'no overlaps');
await browser.close();
