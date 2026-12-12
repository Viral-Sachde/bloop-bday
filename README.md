<p align="center">
  <img src="landing/icon.svg" width="96" height="96" alt="Bloop logo">
</p>

<h1 align="center">Bloop</h1>

<p align="center"><b>Never miss a midnight.</b><br>Birthday reminders timed for 12:00 AM, with the wish already written.</p>

<p align="center">
  <a href="https://github.com/Viral-Sachde/bloop-bday/releases/latest"><b>Download for Android</b></a> ·
  <a href="https://github.com/Viral-Sachde/bloop-bday/releases">Try the 1.3 beta</a> ·
  <a href="https://bloop-bday.vercel.app">Website</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <a href="https://github.com/Viral-Sachde/bloop-bday/actions/workflows/ci.yml"><img src="https://github.com/Viral-Sachde/bloop-bday/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="https://github.com/Viral-Sachde/bloop-bday/releases/latest"><img src="https://img.shields.io/github/v/release/Viral-Sachde/bloop-bday?color=22D36B" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Viral-Sachde/bloop-bday?color=EE4FA8" alt="MIT license"></a>
</p>

<p align="center">
  <img src="docs/screens/home.jpg" width="19%" alt="Home screen: Aman Gupta's birthday is today, with a wish ready">
  <img src="docs/screens/wishes.jpg" width="19%" alt="Written wishes with WhatsApp and photo buttons">
  <img src="docs/screens/person.jpg" width="19%" alt="A person's page with reminders at 11:55 pm and 12:00 am">
  <img src="docs/screens/editor.jpg" width="19%" alt="Adding a person: date and who they are to you">
  <img src="docs/screens/onboarding.jpg" width="19%" alt="First screen: never miss a midnight">
</p>

---

## Why Bloop

A calendar makes you build the reminder: title, date, all-day or not, start time, repeat, alert. Miss one and it rings on the wrong day, or never again. In Bloop you add a name and a date. It pings you at **11:55 PM** the night before and again at **12:00 AM sharp**, with a message ready to send.

## What it does

- **Midnight pings:** a heads-up at 11:55 pm and a ping at 12:00 am. Change the times for everyone, or per person.
- **Any occasion:** birthdays, anniversaries, or a date you name yourself.
- **Bring your circle in:** import from phone contacts, `.vcf` / `.ics` files, or paste a list like `Aman 12 Oct`.
- **Screenshot it:** screenshot Snapchat's birthday list (or Facebook's, or a group chat) and Bloop reads the names and dates, on your phone. Pick the screenshot, paste a copied one, or share it straight to Bloop.
- **Wishes in your voice:** five tones (sweet, funny, short, hype, formal), tuned to whether they're your partner, family, a friend or a colleague. Send by WhatsApp, SMS, or copy and share.
- **Wish cards:** put the wish on their photo and send it to a WhatsApp chat or status, an Instagram story or DM. Add their Instagram username to open their DMs directly.
- **Your sound:** pick what a reminder sounds like: phone default, chime, pop, twinkle, party or ring ring.
- **Swipe around:** swipe between coming up, circle and settings. Swipe right from home to add someone.
- **Memories:** pin photos to a person, and see photos you took on that date in past years.
- **Private:** no account, no server. Everything stays on your phone.

## Install (Android)

1. On your phone, open the [latest release](https://github.com/Viral-Sachde/bloop-bday/releases/latest) and tap **bloop.apk** under Assets.
2. Open the downloaded file. If Android asks, allow installs from your browser.
3. If Play Protect says it doesn't recognise the app, tap **More details → Install anyway**. Bloop isn't on the Play Store yet.
4. On first launch, allow **notifications**. On Android 12 also keep **Alarms & reminders** on, so the 12:00 AM ping is exact.

Want the newest features early? Pre-releases are on the [releases page](https://github.com/Viral-Sachde/bloop-bday/releases). Some features above are in the 1.3 beta and not yet in the latest release; see the [changelog](CHANGELOG.md).

Requires Android 7.0 or later. An iPhone version is in the works.

## FAQ

**Can it import birthdays from Facebook, Instagram or Snapchat?**
Not directly: none of them let other apps read friends' birthdays. Screenshot the birthday list instead (Snapchat shows one on your profile) and Bloop reads it. The text is read on your phone and nothing is uploaded.

**My reminder didn't arrive at exactly 12:00.**
Bloop's Settings shows whether exact alarms are on and links to the toggle. If they are, your phone may be stopping apps to save battery (common on Xiaomi, Oppo, Vivo and Samsung): set Bloop's battery use to "unrestricted".

**Is it free?**
Yes. The first 7 days after install have no ads (from 1.3). After that, a small banner and the odd short video keep it free, and the premium wish pack unlocks for 24 hours after one short video. Ads never touch your reminders. Building it yourself? Ads are [one switch](#ads).

---

## For developers

New here? Start with [CONTRIBUTING.md](CONTRIBUTING.md).

Bare React Native 0.87 (no Expo), TypeScript, notifee for exact alarms, zustand + AsyncStorage for storage.

```sh
npm install
npm start                      # Metro
npm run android                # with an emulator/device attached
```

iOS: `cd ios && bundle install && bundle exec pod install`, then `npm run ios`.

Android builds need SDK platform 36, build-tools 36.0.0, NDK 27.1.12297006, JDK 17+, and `android/local.properties` with `sdk.dir=...`. Faster local builds: `./gradlew assembleDebug -PreactNativeArchitectures=x86_64`.

### Checks

```sh
npm run typecheck
npm run lint
npm test            # unit + screen tests (Jest, @testing-library/react-native)
npm run check       # all three above
npm run qa:android  # end-to-end on a running emulator (see qa/README.md)
npm run site        # the website on localhost:4173
```

### Structure

```
src/lib        pure logic: dates, reminder planning, wishes, importers, filters
src/services   native edges: notifications (notifee), contacts, gallery, share, ads, ocr (ML Kit), native (BloopNative)
src/store.ts   zustand + AsyncStorage persistence
src/screens    Splash, Onboarding, Add, Home, Circle, Person, Editor, Import, Settings
src/components UI kit: sheets, wheels, chips, icons, logo
site           website, deployed on Vercel: home, tour (scroll story), features, compare, about, privacy, brand kit; shared site.css/site.js
landing        the old one-page site, no longer deployed
scripts        art, grain and sound generators
qa             emulator end-to-end suite, plus website checks in qa/kit
```

Brand: painted skies (blue to violet to peach), ink `#231B1B` cards on cream `#F4EEE3`, pink `#EE4FA8` for the one action, small crisp green `#22D36B` dots, light moving grain over everything. Type is Geist, lowercase. The mark is a pink balloon whose face is a clock stuck at 12:00, on a green tile. Characters carry meaning: the candle is a birthday, the pair an anniversary, the star a day you name; the tile colour is who they are to you. Full kit: `site/brand`. Art PNGs live in `src/assets/art`, rendered from `site/art.js`.

### Ads

Ads are on (`ADS_ENABLED = true` in `src/config.ts`): an adaptive banner above the tab bar, one inline card in the coming-up list, a capped interstitial after sending a wish, and a rewarded video that opens the premium wish pack for 24 hours. With ads on, a new install stays ad-free for `AD_FREE_DAYS` (7); `src/services/adGate.ts` decides. Set `ADS_ENABLED` to `false` for an ad-free build with the premium pack open to everyone.

### Release signing

`assembleRelease` signs with the release key when `BLOOP_UPLOAD_STORE_FILE`, `BLOOP_UPLOAD_KEY_ALIAS`, `BLOOP_UPLOAD_STORE_PASSWORD` and `BLOOP_UPLOAD_KEY_PASSWORD` are set in `~/.gradle/gradle.properties`, otherwise with the debug key. Never commit the keystore or its passwords.

```sh
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a
```

### Before publishing to the Play Store

1. **Ads:** every id in `src/services/ads.ts`, `AndroidManifest.xml`, `app.json` and `Info.plist` is a Google **test** id. Replace them with your AdMob ids and set up a UMP consent message for EU/UK users.
2. **Exact alarms:** declare the `USE_EXACT_ALARM` use (a calendar and reminder app) in the Play Console.
3. **iOS:** add `NSContactsUsageDescription` and `NSPhotoLibraryUsageDescription` to `Info.plist`.

## Contributing

Bug reports, wishes in your language, and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). Found a security problem? See [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). The Geist typeface is under the [SIL Open Font License](assets/licenses/Geist-OFL.txt).
