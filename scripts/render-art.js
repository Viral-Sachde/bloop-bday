// Usage: npm i --no-save playwright-core && node scripts/render-art.js   (uses your installed Google Chrome; needs python3 + Pillow for the trim)
// Renders Bloop art from site/art.js to PNGs for the React Native app and the launcher icons.
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const ART = path.join(ROOT, 'src/assets/art');
const RES = path.join(ROOT, 'android/app/src/main/res');
const page0 = `<!DOCTYPE html><html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400..900&display=swap">
<link rel="stylesheet" href="file://${ROOT}/site/bloop.css"><style>body{background:transparent!important;margin:0}body::after{display:none!important}
.box{display:inline-block;line-height:0}.box svg{width:100%;height:100%}</style></head><body><div id="s"></div>
<script src="file://${ROOT}/site/art.js"></script></body></html>`;
(async () => {
  const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  const p = await b.newPage({ deviceScaleFactor: 1 });
  fs.writeFileSync('/tmp/bloop-assets.html', page0);
  await p.goto('file:///tmp/bloop-assets.html');
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(800);
  const shot = async (html, file, w, h, opts = {}) => {
    await p.evaluate(([html, w, h, bg]) => {
      const s = document.getElementById('s');
      s.innerHTML = `<div class="box" id="t" style="width:${w}px;height:${h}px;${bg || ''}">${html}</div>`;
      window.Bloop.paint(s);
    }, [html, w, h, opts.bg]);
    await p.waitForTimeout(60);
    await p.locator('#t').screenshot({ path: file, omitBackground: !opts.bg });
  };
  const A = window => 0;
  const art = (name, o = {}) => `<span data-art="${name}" ${Object.entries(o).map(([k, v]) => `data-${k}="${v}"`).join(' ')} style="display:block;width:100%;height:100%"></span>`;
  const list = [
    ['mikan', art('mikan'), 360, 360], ['mikan-hat', art('mikan', { hat: 1 }), 360, 408],
    ['wick', art('wick'), 360, 510], ['wick-calm', art('wick', { calm: 1 }), 360, 510],
    ['pair', art('pair'), 360, 360], ['star', art('star'), 360, 360], ['gang', art('gang'), 360, 360],
    ['mumble', art('mumble'), 360, 360], ['cloud', art('cloud'), 600, 260], ['sparkle', art('sparkle'), 120, 120],
    ['flower', art('flower'), 120, 120],
  ];
  for (const [n, h, w, hh] of list) await shot(h, path.join(ART, n + '.png'), w, hh);
  // logo mark (balloon clock) transparent, and wordmarks
  await p.evaluate(() => { window.__mark = window.Bloop.art.mark(); });
  const mark = await p.evaluate(() => window.__mark);
  await shot(mark, path.join(ART, 'mark.png'), 360, 360);
  for (const [n, c] of [['wordmark-ink', '#231B1B'], ['wordmark-cream', '#FBF8F2']]) {
    await p.evaluate(c => { const s = document.getElementById('s'); s.innerHTML = `<span id="t" style="display:inline-block;color:${c};font-size:150px;padding:6px 4px 0"><span class="wm">blo<i class="clk">o</i>p</span></span>`; }, c);
    await p.waitForTimeout(80);
    await p.locator('#t').screenshot({ path: path.join(ART, n + '.png'), omitBackground: true });
  }
  // trim the wordmarks to their ink (Logo.tsx WORD_RATIO assumes the trimmed size)
  require('child_process').execSync(`python3 -c "from PIL import Image\nfor n in ['wordmark-ink','wordmark-cream']:\n  p='${ART}/'+n+'.png'; im=Image.open(p); im.crop(im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox()).save(p)"`);
  // launcher icons: the logo is a green square with softly rounded corners (radius 18% of the side)
  const GREEN = '#22D36B';
  const R = 0.18;
  const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  const adaptive = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
  // side = fraction of the canvas the rounded square fills; markScale = mark size within the square
  const logo = (px, side, { bg = GREEN, filter = '', markScale = 0.86, radius = R } = {}) => {
    const s = Math.round(px * side);
    return `<div style="width:${px}px;height:${px}px;display:grid;place-items:center">
      <div style="width:${s}px;height:${s}px;${bg ? `background:${bg};` : ''}border-radius:${radius * 100}%;display:grid;place-items:center;overflow:hidden">
        <div style="width:${s * markScale}px;height:${s * markScale}px;${filter}">${mark}</div></div></div>`;
  };
  for (const [d, px] of Object.entries(legacy)) {
    await shot(logo(px, 0.92), path.join(RES, `mipmap-${d}`, 'ic_launcher.png'), px, px);
    await shot(logo(px, 0.92), path.join(RES, `mipmap-${d}`, 'ic_launcher_round.png'), px, px);
  }
  // Adaptive (Android 8+): the launcher cuts its own shape (circle on Pixel, squircle on Samsung)
  // out of a full green background, so the foreground is just the balloon in the safe zone.
  for (const [d, px] of Object.entries(adaptive)) {
    await shot(logo(px, 0.62, { bg: '', markScale: 1 }), path.join(RES, `mipmap-${d}`, 'ic_launcher_foreground.png'), px, px);
    await shot(logo(px, 0.62, { bg: '', filter: 'filter:brightness(0) invert(1)', markScale: 1 }), path.join(RES, `mipmap-${d}`, 'ic_launcher_monochrome.png'), px, px);
  }
  // iOS masks the icon itself, so it must be full-bleed and square.
  await shot(logo(1024, 1, { radius: 0, markScale: 0.78 }), path.join(ROOT, 'ios/Bloop/Images.xcassets/AppIcon.appiconset/icon-1024.png'), 1024, 1024);
  // Play Store listing icon: full-bleed square, Play rounds the corners itself.
  await shot(logo(512, 1, { radius: 0, markScale: 0.8 }), path.join(ROOT, 'android/app/src/main/ic_launcher-playstore.png'), 512, 512);
  // a preview of the logo at a few sizes for checking
  await shot(`<div style="display:flex;gap:24px;align-items:center;padding:24px;background:#F4EEE3">${[240, 120, 64, 40].map(x => logo(x, 1)).join('')}</div>`, '/tmp/bloop-logo-preview.png', 560, 288);
  await b.close();
  console.log('done');
})();
