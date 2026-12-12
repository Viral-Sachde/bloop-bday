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
 * Instagram asks apps that open its story composer to name a Facebook App ID
 * (developers.facebook.com, free). Leave it empty and Bloop still shares to
 * Instagram, falling back to Instagram's own "share to" picker (story, feed, chats).
 */
export const FACEBOOK_APP_ID = '';
