# QA kit

Three scripts that check any site. Copy this folder into another project and they work there too. Each exits with code 1 when it finds a problem, so they fit into CI.

Start the site first (`npm run site`, http://localhost:4322), or point `--base` at a live URL.

| Script | What it checks | Needs |
| --- | --- | --- |
| `seo-audit.mjs` | Status, `lang`, title and description length, one h1, canonical, viewport, Open Graph, valid JSON-LD, image alt, robots.txt and sitemap | Node only |
| `lighthouse.mjs` | Lighthouse performance, accessibility, best practices and SEO, mobile and desktop. Fails below `--min` (default 90) | Edge or Chrome. Lighthouse downloads itself on first run |
| `devices.mjs` | Console errors, failed requests, sideways scroll, content cut off at the edge, tiny tap targets and text, at 280 to 820px with touch | `playwright-core` (already a dev dependency) |

```bash
npm run qa:seo
npm run qa:lighthouse -- --only home,pricing,markets/nigeria --form mobile
npm run qa:devices -- --only home,how-we-work --sizes 320,390,768 --shots .shots/devices
```

Common flags: `--base <url>`, `--only home,about,services/ai-agents` (names without a leading slash, so Git Bash does not rewrite them), `--limit <n>`, `--sitemap <file-or-url>`. Set `CHROME_PATH` to use a specific Edge or Chrome. Lighthouse defaults to the first five sitemap pages; pass `--only` to choose.

Run all three before every deploy. Fix anything below 90, and anything the devices script flags that is not intentional.

## Before every deploy

```bash
npm i --no-save playwright-core && npx playwright-core install chromium webkit firefox   # once
npm run site                                        # in another terminal
node qa/kit/layout.mjs                              # 8 pages x 27 screens x 3 browser engines
node qa/kit/taps.mjs                                # the same checks after using each toy
node qa/kit/shift.mjs                               # clicks every control: nothing may scroll, rescale or resize
```

All three must end with no findings. A box whose content swaps must hold its size: register it with `B.steady` (site/site.js). `--shots .shots` on `layout.mjs` also saves full-page pictures: look at them, a script cannot judge taste.
