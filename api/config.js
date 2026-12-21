// GET /api/config: what every Bloop app asks on launch. Public, cached at the edge for a minute,
// so a flip from /admin reaches phones within a minute or two of their next open.
const { readAds } = require('./_lib/store');

module.exports = async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('allow', 'GET, HEAD');
    return res.status(405).json({ error: 'method' });
  }
  let ads = true;
  try {
    ({ ads } = await readAds());
  } catch {
    // Store down: no answer. Apps treat that as "keep the last answer".
    res.setHeader('cache-control', 'public, s-maxage=15');
    return res.status(503).json({ error: 'store' });
  }
  res.setHeader('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
  return res.status(200).json({ ads, v: 1 });
};
