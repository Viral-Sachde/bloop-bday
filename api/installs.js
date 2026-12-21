// POST /api/installs: the app's check-in (1.5+), at most daily and after each update.
// Body: { id, app, os, api, brand, model }. The id is random, made on the phone.
const { checkIn } = require('./_lib/count');

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST');
    return res.status(405).json({ error: 'method' });
  }
  let body = req.body;
  try {
    if (typeof body === 'string') body = JSON.parse(body || '{}');
  } catch {
    body = null;
  }
  try {
    const r = await checkIn(body || {});
    return r ? res.status(200).json({ ok: true }) : res.status(400).json({ error: 'id' });
  } catch {
    return res.status(503).json({ error: 'store' });
  }
};
