# QA

## The app: `npm run qa:android`

Drives the real app on an Android emulator through adb, with no extra dependencies. Screenshots go to `qa/out/`.

```sh
cd android && ./gradlew assembleRelease && cd ..
ANDROID_HOME=/path/to/sdk node qa/run.js --apk android/app/build/outputs/apk/release/app-release.apk
```

| Flag | What it does |
| --- | --- |
| `--apk <path>` | The APK to install. Defaults to the debug build |
| `--skip-install` | Test what is already installed |

It covers onboarding, adding and editing people, wishes, import, settings and notifications. On an emulator it also moves the clock, to check that the 11:55 pm and 12:00 am reminders fire and that ads start after seven days.

**It erases Bloop's data on the device.** Use an emulator, with the screen lock off.

## The website: `qa/kit`

Layout, text overlap, SEO and Lighthouse checks. See [kit/README.md](kit/README.md). Run `npm run site` first.
