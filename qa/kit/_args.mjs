// Shared by the kit scripts. Usage: node <script> --base http://127.0.0.1:4173 [--sitemap file-or-url] [--only home,about,insights/post]  (names without a leading slash, so Git Bash cannot rewrite them) [--limit 20]
import { readFileSync } from 'node:fs';

const flag = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};

export const BASE = (flag('base', 'http://127.0.0.1:4173')).replace(/\/$/, '');

/** Page paths to test: --only wins, otherwise every <loc> in the sitemap (file or URL), reduced to its path. */
export async function pagePaths() {
  const only = flag('only');
  if (only) return only.split(',').map((p) => (p === 'home' ? '/' : p.startsWith('/') ? p : `/${p}`));
  const src = flag('sitemap', `${BASE}/sitemap.xml`);
  const xml = /^https?:/.test(src) ? await (await fetch(src)).text() : readFileSync(src, 'utf8');
  const paths = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => new URL(m[1]).pathname || '/');
  const limit = Number(flag('limit', 0));
  return limit ? paths.slice(0, limit) : paths;
}

export const edgePath = () =>
  process.env.CHROME_PATH ||
  ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => {
    try { readFileSync(p); return true; } catch { return false; }
  });
