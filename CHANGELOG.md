# Changelog

## 1.5 (unreleased)

### Added
- Remote ad switch: ads can be paused or started for every install from the site's /admin page, without an app update. The app checks on launch and when it comes back to the front (every 10 minutes at most) and keeps the last answer offline. While paused, the premium wish pack is open to everyone.
- Unique counts: the site's download buttons go through /download, which counts each person once (browser id, else a keyed hash of address and browser, folded into a HyperLogLog). The app checks in about once a day and after each update with a random install id, its version, the phone's make and model and the Android version, so /admin shows unique installs, active installs and a breakdown by version and device.

## 1.4 (2026-12-21)

### Added
- Midnight alarm: on the day, Bloop opens full screen over the lock screen and rings on the alarm stream (also on silent) until you stop it or send the wish. Seven designs, picked at random from the ones that fit the person and the occasion. Turn it off in settings ("ring like an alarm").
- "Ring a test alarm" in settings, and a full-screen permission check for Android 14 and up.

### Changed
- The tab bar follows your finger: the open tab slides and the labels cross-fade as you swipe.
- Launch hands over from Android's splash without a gap, and the icon morphs into the logo.

## 1.3 (2026-12-21)

### Added
- Import from a screenshot: names and dates are read on the phone.
- Wish cards: the wish on their photo, sent to WhatsApp or Instagram.
- A choice of reminder sounds.
- Contact cards: share one person or export everyone as `.vcf`.
- Quick add: swipe right from home.
- No ads for the first 7 days after install.

### Fixed
- Midnight reminders are exact by default on Android 13 and up.
- Opening the app no longer cancels every reminder before scheduling them again.
- Tapping a reminder opens that person when Bloop is in the background.
- "Send me a test bloop" was cancelled before it could arrive.
- The same reminder time could be added twice.
- Status bar icons were dark on the blue home screen.

## 1.2 (2026-12-09)

- New look: painted skies, cream cards, new art and a new icon.
- Sheets lift above the keyboard.
- Ads: a small banner, and an optional video that unlocks the premium wishes.

## 1.1 (2026-11-04)

- Signed with the permanent release key. v1.0 has to be uninstalled first.
- Runs on 32-bit phones. Smaller download.

## 1.0 (2026-11-04)

- First release.
