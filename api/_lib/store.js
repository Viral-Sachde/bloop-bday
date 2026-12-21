// One Upstash Redis store (added from Vercel → Storage) holds the ad switch and the unique counts.
// Either env-var pair works: Upstash's own names or the older Vercel KV ones.
const KEY = 'bloop:ads';

function conn() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function call(path) {
  const c = conn();
  if (!c) throw new Error('no store');
  const res = await fetch(`${c.url}/${path}`, { headers: { authorization: `Bearer ${c.token}` } });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return (await res.json()).result;
}

/** Any Redis command, e.g. cmd('PFADD', 'key', 'x'). */
async function cmd(...args) {
  const c = conn();
  if (!c) throw new Error('no store');
  const res = await fetch(c.url, {
    method: 'POST',
    headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(args.map(String)),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return (await res.json()).result;
}

/** Many commands in one round trip; returns each result. */
async function pipeline(cmds) {
  const c = conn();
  if (!c) throw new Error('no store');
  if (!cmds.length) return [];
  const res = await fetch(`${c.url}/pipeline`, {
    method: 'POST',
    headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json' },
    body: JSON.stringify(cmds.map(a => a.map(String))),
  });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return (await res.json()).map(r => r.result);
}

/** { ads, updatedAt }. Never set, or no store: ads on. */
async function readAds() {
  if (!conn()) return { ads: true, updatedAt: null, store: false };
  const raw = await call(`get/${encodeURIComponent(KEY)}`);
  if (!raw) return { ads: true, updatedAt: null, store: true };
  const [flag, at] = String(raw).split('|');
  return { ads: flag !== '0', updatedAt: at ? Number(at) : null, store: true };
}

async function writeAds(ads) {
  const value = `${ads ? '1' : '0'}|${Date.now()}`;
  await call(`set/${encodeURIComponent(KEY)}/${encodeURIComponent(value)}`);
  return readAds();
}

module.exports = { readAds, writeAds, cmd, pipeline, hasStore: () => !!conn() };
