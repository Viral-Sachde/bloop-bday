# Contributing to Bloop

Thanks for helping. Bloop does one job: make sure you never miss someone's midnight. Changes that make that faster, clearer or more reliable are the ones that get merged.

## Ways to help

- **Report a bug.** Phone model and Android version matter a lot: reminder problems are usually specific to one phone maker.
- **Write wishes.** They live in `src/lib/wishes.ts`. Short, warm, and something a person would really send.
- **Support another date format or list.** The parsers are in `src/lib/importers.ts` and `src/lib/screenshot.ts`.
- **Fix or build something.** For anything bigger than a small fix, open an issue first so we can agree on it before you spend the time.

## Set up

You need Node 22.11+, JDK 17 or 21, and the Android SDK (platform 36, build-tools 36.0.0, NDK 27.1.12297006).

```sh
git clone https://github.com/Viral-Sachde/bloop-bday.git
cd bloop-bday
npm install
npm start            # in one terminal
npm run android      # in another, with an emulator or phone attached
```

You need no keys or accounts. Ads use Google's public test ids, and release builds fall back to the debug key. To work without ads, set `ADS_ENABLED` to `false` in `src/config.ts` (don't commit that).

The website is plain HTML and CSS in `site/`. Run it with `npm run site`.

## Before you open a pull request

```sh
npm run check        # lint, types and tests; CI runs the same
```

- Put logic in `src/lib` as plain functions and add a test for it.
- If you touched reminders, run `npm run qa:android` on an emulator. It moves the clock to the night before a birthday and checks that both reminders fire. **It erases Bloop's data on the device it runs on**, so don't point it at your own phone.
- If you changed a screen, add before and after screenshots, and check it at a small size (360px wide).
- Keep one change per pull request.

## Rules that don't bend

1. **Data stays on the phone.** No accounts, no server, no analytics on people's circles.
2. **Reminders come first.** Never cancel a reminder before its replacement is scheduled.
3. **Ads never block a reminder or a wish.**

## Style

- App and website copy is lowercase, short and plain. No em dashes.
- Colours, spacing and type come from `src/theme.ts` (app) and `site/bloop.css` (website). The [brand page](https://bloop-bday.vercel.app/brand) explains them.
- Prettier settings are in the repo.

By contributing, you agree that your work is released under the [MIT license](LICENSE).
