// GET /api/stats: unique downloads (site) and unique installs (app 1.5+), for the site's tally.
const { counts } = require('./_lib/count');

module.exports = async (req, res) => {
  try {
    const c = await counts();
    res.setHeader('cache-control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
    return res.status(200).json(c);
  } catch {
    res.setHeader('cache-control', 'public, s-maxage=30');
    return res.status(503).json({ error: 'store' });
  }
};
