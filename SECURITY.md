# Security

## Supported versions

The [latest release](https://github.com/Viral-Sachde/bloop-bday/releases/latest) and the newest beta get fixes.

## Report a vulnerability

Please don't open a public issue. Use [a private report](https://github.com/Viral-Sachde/bloop-bday/security/advisories/new) and include the Bloop version, your Android version, and the steps to reproduce it.

Bloop is maintained by one person, so allow a few days for a first reply. You'll be credited in the release notes if you want to be.

## What matters most here

Bloop has no server and no accounts. People's names, dates, numbers and photo links are stored on their phone. Anything that lets another app or person read that data, or makes Bloop send it anywhere without the user asking, is serious.

Only install Bloop from [this repository's releases](https://github.com/Viral-Sachde/bloop-bday/releases). The signing certificate's SHA-256 is:

```
91b64700a9e14380621f9eb60d319723a7af76b94d0a687c0bfff49206310cd8
```

Check a download with `apksigner verify --print-certs bloop.apk`.
