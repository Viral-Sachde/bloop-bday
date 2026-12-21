// /download: every download button on the site. Counts the person once (see _lib/count.js),
// then hands over to the APK on the latest GitHub release. Counting never delays or blocks it.
const { addDownload, downloader, isBot } = require('./_lib/count');

const APK = 'https://github.com/Viral-Sachde/bloop-bday/releases/latest/download/bloop.apk';

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  res.setHeader('referrer-policy', 'no-referrer');
  if (req.method === 'GET' && !isBot(req)) {
    try {
      await Promise.race([addDownload(downloader(req)), new Promise(r => setTimeout(r, 800))]);
    } catch {
      // No store yet, or it is down: still download.
    }
  }
  res.statusCode = 302;
  res.setHeader('location', APK);
  res.end();
};
