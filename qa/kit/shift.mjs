// Clicks every control on every page and watches what moves: the page must not scroll by itself, the section must not
// rescale or change height, and the control must stay under the finger.
//   node qa/kit/shift.mjs [--base http://localhost:4173] [--engines chromium,webkit] [--sizes 390x664] [--pages /,/about]
// Exit code 1 on any finding. Questions (<details>) may grow: opening them is the point.
import * as pw from 'playwright-core';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://localhost:4173');
const pages = arg('pages', '/,/tour,/features,/compare,/about,/brand').split(',');
const sizes = arg('sizes', '320x568,390x664,844x390,820x1180,1180x820,1280x720,1366x768,1440x900,1920x1080').split(',').map(s => s.split('x').map(Number));
const SEL = 'button:not([disabled]), summary, label.switch, .stack, [role="button"], input[type="checkbox"]:not(.switch input)';
const found = new Map(); let clicks = 0;
// fetch each web font once, not once per page
const fonts = new Map();
const cacheFonts = r => { const u = r.request().url(); if (!fonts.has(u)) fonts.set(u, r.fetch().then(async x => ({ status: x.status(), headers: x.headers(), body: await x.body() }))); return fonts.get(u).then(x => r.fulfill(x)).catch(() => { fonts.delete(u); return r.abort().catch(() => 0); }); };
for (const en of arg('engines', 'chromium,webkit').split(',')) {
  const b = await pw[en].launch();
  const jobs = sizes.flatMap(s => pages.map(p => [s, p]));
  await Promise.all(Array.from({ length: 9 }, async () => {
    for (let j; (j = jobs.shift());) {
      const [[w, h], p] = j, touch = w < 1200;
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: touch, hasTouch: touch });
      await c.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; window.AudioContext = window.webkitAudioContext = undefined; }); // silent: the toys make real sounds
      await c.route(/fonts\.(googleapis|gstatic)\.com/, cacheFonts);
      const pg = await c.newPage(); pg.setDefaultTimeout(6000); pg.setDefaultNavigationTimeout(60000);
      pg.on('popup', x => x.close().catch(() => 0));
      await pg.goto(base + p); await pg.waitForTimeout(700);
      const H = await pg.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < H; y += h * .6) { await pg.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), y); await pg.waitForTimeout(60); }
      await pg.waitForTimeout(900);
      const n = await pg.locator(SEL).count();
      for (let i = 0; i < n; i++) {
        const el = pg.locator(SEL).nth(i);
        const ok = await el.evaluate(e => { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false; e.scrollIntoView({ block: 'center', behavior: 'instant' }); return true; }).catch(() => false);
        if (!ok) continue;
        await pg.waitForTimeout(150);
        await el.evaluate(e => {
          const sec = e.closest('section, header, footer, .band') || document.body;
          const card = e.closest('.card, .cal, .phone, .comp') || sec;
          const snap = () => ({ y: scrollY, top: e.isConnected ? e.getBoundingClientRect().top : null, sh: sec.getBoundingClientRect().height, ch: card.getBoundingClientRect().height, z: [sec, ...sec.querySelectorAll('[data-fit-wrap]')].map(x => x.style.zoom).join() });
          const a = snap(), m = window.__m = { scroll: 0, moved: 0, section: 0, card: 0, zoom: '' };
          const t0 = performance.now();
          (function tick() { const s = snap(); const big = (k, v) => { if (Math.abs(v) > Math.abs(m[k])) m[k] = Math.round(v); };
            big('scroll', s.y - a.y); big('section', s.sh - a.sh); big('card', s.ch - a.ch); if (s.top !== null && e.checkVisibility()) big('moved', s.top - a.top); if (s.z !== a.z) m.zoom = a.z + ' > ' + s.z;
            if (performance.now() - t0 < 1700) requestAnimationFrame(tick); else m.done = 1; })();
        });
        // raw input at the control's centre: Playwright's own click() may scroll the page first
        const bb = await el.boundingBox().catch(() => null); if (!bb) continue;
        await (touch ? pg.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2) : pg.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2));
        clicks++;
        await pg.waitForFunction(() => window.__m?.done, null, { timeout: 8000 }).catch(() => 0);
        const r = await el.evaluate(e => ({ m: window.__m, faq: !!e.closest('details'), n: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '.' + e.className) + ' "' + (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24) + '"' })).catch(() => null);
        if (!r) continue;
        const m = r.m, f = [];
        if (Math.abs(m.scroll) > 2) f.push('scrolled');
        if (m.zoom) f.push('rescaled');
        if (Math.abs(m.section) > 2 && !r.faq) f.push('section-resized');
        if (Math.abs(m.moved) > 6) f.push('moved');
        for (const k of f) { const key = `${p} | ${k} | ${r.n}`; if (!found.has(key)) found.set(key, []); found.get(key).push(`${en[0]}${w}x${h}:${k === 'rescaled' ? m.zoom : m[{ scrolled: 'scroll', 'section-resized': 'section', moved: 'moved' }[k]]}`); }
      }
      await c.close();
      console.error(`done ${en} ${w}x${h} ${p}`);
    }
  }));
  await b.close();
}
for (const [k, v] of [...found].sort()) console.log(`${k}  [${v.length}] ${v.slice(0, 6).join('  ')}`);
console.log(`${clicks} clicks, ${found.size} findings`);
process.exit(found.size ? 1 : 0);
