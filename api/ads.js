// /api/ads: the switch behind /admin. Needs the ADMIN_KEY env var, sent as `x-admin-key`.
// GET reads the state, POST { ads: true|false } sets it, GET ?view=installs gives the install breakdown.
const crypto = require('crypto');
const { readAds, writeAds, hasStore } = require('./_lib/store');
const { insights } = require('./_lib/count');

function allowed(req) {
  const want = process.env.ADMIN_KEY || '';
  const got = String(req.headers['x-admin-key'] || '');
  if (want.length < 16 || !got) return false;
  const a = crypto.createHash('sha256').update(want).digest();
  const b = crypto.createHash('sha256').update(got).digest();
  return crypto.timingSafeEqual(a, b);
}

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (!allowed(req)) {
    await new Promise(r => setTimeout(r, 600)); // slows guessing
    return res.status(401).json({ error: 'key' });
  }
  if (!hasStore()) return res.status(500).json({ error: 'store', hint: 'connect an Upstash Redis store to this project in Vercel' });
  try {
    if (req.method === 'GET' && req.query && req.query.view === 'installs') return res.status(200).json(await insights());
    if (req.method === 'GET') return res.status(200).json(await readAds());
    if (req.method === 'POST') {
      let body = req.body;
      if (typeof body === 'string') body = JSON.parse(body || '{}');
      if (typeof body?.ads !== 'boolean') return res.status(400).json({ error: 'ads must be true or false' });
      return res.status(200).json(await writeAds(body.ads));
    }
    res.setHeader('allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    return res.status(502).json({ error: 'store', detail: String(e.message || e) });
  }
};
