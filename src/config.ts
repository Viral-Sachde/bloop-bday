/**
 * Build switches.
 *
 * ADS_ENABLED: true loads the banner above the tab bar, an inline card in long
 * lists, a capped interstitial after sending a wish, and the rewarded video that
 * unlocks the premium wish pack for 24 hours. false ships an ad-free build with
 * the premium pack open to everyone.
 *
 * AD_FREE_DAYS: with ads on, a new install sees none of the above for this many
 * days and has the premium pack open. See services/adGate.ts.
 *
 * Real AdMob ids go in services/ads.ts (unit ids), app.json and
 * android/app/src/main/AndroidManifest.xml (app id). Until then Google test ads show.
 */
export const ADS_ENABLED = true;
export const AD_FREE_DAYS = 7;

/**
 * Remote ad switch, flipped from the web at /admin on the Bloop site. The app asks on launch
 * and when it comes back to the front (at most every REMOTE_EVERY_MS), and keeps the last
 * answer, so it works offline. Nothing is sent: a plain GET with no id. Never fetched yet,
 * or the site is down: ads stay on, as before.
 */
export const REMOTE_CONFIG_URL = 'https://bloop-bday.vercel.app/api/config';
export const REMOTE_EVERY_MS = 10 * 60 * 1000;

/**
 * Daily check-in (random install id, app version, phone make, Android version) so the site can
 * count unique installs and see versions and devices. See services/checkIn.ts.
 */
export const CHECK_IN_URL = 'https://bloop-bday.vercel.app/api/installs';
export const CHECK_IN_EVERY_MS = 24 * 3600 * 1000;

/**
 * Instagram asks apps that open its story composer to name a Facebook App ID
 * (developers.facebook.com, free). Leave it empty and Bloop still shares to
 * Instagram, falling back to Instagram's own "share to" picker (story, feed, chats).
 */
export const FACEBOOK_APP_ID = '';
