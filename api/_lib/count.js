// Unique counts.
// Downloads: a Redis HyperLogLog. Each downloader is hashed and folded into a fixed sketch;
//   nothing per person is kept and nothing can be read back, only "about how many".
// Installs: one small record per install, keyed by a hash of the app's random install id:
//   app version, phone brand and model, Android version, first and last check-in. No names,
//   no numbers, nothing from the person's list.
const crypto = require('crypto');
const { cmd, pipeline } = require('./store');

const DL = 'bloop:u:downloads';
const SINCE = 'bloop:u:since';
const SEEN = 'bloop:i:seen'; // sorted set: install -> last check-in
const rec = h => `bloop:i:${h}`;
const DAY = 864e5;

const salt = () => process.env.COUNT_SALT || process.env.ADMIN_KEY || 'bloop';
const hash = s => crypto.createHmac('sha256', salt()).update(s).digest('hex').slice(0, 32);

/** A browser's or install's own random id, if it sent a sane one. */
const cleanId = v => (typeof v === 'string' && /^[a-zA-Z0-9_-]{12,64}$/.test(v) ? v : null);
/** Short printable text only. */
const clean = (v, max = 40) => String(v ?? '').replace(/[^\w .()+-]/g, '').trim().slice(0, max);

/** Who is downloading: the browser's id from the site, else its address plus browser line. */
function downloader(req) {
  const id = cleanId(req.query && req.query.v);
  if (id) return hash(`b:${id}`);
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return hash(`a:${ip}|${req.headers['user-agent'] || ''}`);
}

const BOT = /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|httpclient|headless|monitor|lighthouse/i;
const isBot = req => !req.headers['user-agent'] || BOT.test(String(req.headers['user-agent']));

async function addDownload(element) {
  await pipeline([['SETNX', SINCE, Date.now()], ['PFADD', DL, element]]);
}

/** One install checking in. Returns the cleaned record. */
async function checkIn(body, now = Date.now()) {
  const id = cleanId(body && body.id);
  if (!id) return null;
  const h = hash(`i:${id}`);
  const r = {
    app: clean(body.app, 12) || '?',
    os: clean(body.os, 12) || '?',
    api: Number.isInteger(body.api) && body.api > 0 && body.api < 100 ? body.api : 0,
    brand: clean(body.brand).toLowerCase() || '?',
    model: clean(body.model) || '?',
  };
  await pipeline([
    ['SETNX', SINCE, now],
    ['HSET', rec(h), 'app', r.app, 'os', r.os, 'api', r.api, 'brand', r.brand, 'model', r.model, 'last', now],
    ['HSETNX', rec(h), 'first', now],
    ['ZADD', SEEN, now, h],
  ]);
  return r;
}

/** Public numbers for the site. */
async function counts(now = Date.now()) {
  const [downloads, installs, active, since] = await pipeline([
    ['PFCOUNT', DL],
    ['ZCARD', SEEN],
    ['ZCOUNT', SEEN, now - 30 * DAY, '+inf'],
    ['GET', SINCE],
  ]);
  return { downloads: Number(downloads) || 0, installs: Number(installs) || 0, active30: Number(active) || 0, since: since ? Number(since) : null };
}

/** Admin breakdown: installs by app version, Android version, brand and model. */
async function insights(now = Date.now()) {
  const base = await counts(now);
  const ids = (await cmd('ZRANGE', SEEN, 0, -1)) || [];
  const rows = [];
  for (let i = 0; i < ids.length; i += 200) {
    const part = await pipeline(ids.slice(i, i + 200).map(h => ['HGETALL', rec(h)]));
    for (const flat of part) {
      const o = {};
      for (let j = 0; j + 1 < (flat || []).length; j += 2) o[flat[j]] = flat[j + 1];
      if (o.app) rows.push(o);
    }
  }
  const tally = (key, label = r => r[key]) => {
    const m = new Map();
    for (const r of rows) {
      const k = label(r);
      const t = m.get(k) || { name: k, installs: 0, active30: 0 };
      t.installs++;
      if (now - Number(r.last) < 30 * DAY) t.active30++;
      m.set(k, t);
    }
    return [...m.values()].sort((a, b) => b.installs - a.installs || a.name.localeCompare(b.name));
  };
  const day = t => new Date(Number(t)).toISOString().slice(0, 10);
  return {
    ...base,
    active7: rows.filter(r => now - Number(r.last) < 7 * DAY).length,
    byVersion: tally('app'),
    byAndroid: tally('os', r => (r.os === '?' ? '?' : `android ${r.os}`)),
    byBrand: tally('brand'),
    byModel: tally('model', r => `${r.brand} ${r.model}`).slice(0, 25),
    newByDay: tally('first', r => day(r.first)).sort((a, b) => a.name.localeCompare(b.name)).slice(-30),
  };
}

module.exports = { addDownload, checkIn, counts, insights, downloader, isBot, cleanId, hash };
