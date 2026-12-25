<h1 align="center">≋ Till Then</h1>
<p align="center"><strong>Know what you can spend until payday.</strong><br>One amount. One deadline. No guessing.</p>
<p align="center"><img src="docs/today-preview.png" width="320" alt="Till Then Today screen using fictional sample-plan data"></p>
<p align="center"><strong>Android 8+ · Offline-first · No account · ₹ INR</strong></p>

## What Till Then does

Till Then is a personal payday budget planner, not a bank-balance tracker. It calculates how much you can spend through your next planned spending deadline using the income, set-asides and transactions you record.

- Log salary and other received income; choose a monthly, four-week or custom payday.
- Plan savings, investments and fixed bills as set-asides. No money is moved.
- Set cumulative spending limits by date, with a single bucket, weekly checkpoints or daily allowances.
- Preview a purchase's impact before saving it. Edit, delete or correct an earlier expense.
- Keep completed cycles in history. Optionally add a positive closing amount once to the new cycle.

Calm Money. Clear Decisions. The welcome screen and Today share a calm, premium visual system. Pine is the default; Tide, Iris and Clay are optional accents. Appearance follows the device or can be set manually. Navigation, sheet and screen transitions respect reduced motion. Card artwork can be turned off. A single 12-second animated walkthrough explains rollover on the first launch; pause, skip or replay it. Reduced motion offers a static summary.

## Screens

| Screen | What it does |
| --- | --- |
| Today | Safe-to-spend figure, deadline, payday countdown, daily pace, calculation and recent activity. |
| Plan | Income, set-asides, spending checkpoints, cumulative limits and cycle details. |
| Activity | Search and filter the ledger, edit or backdate records. |
| Insights | Spending pace, category breakdown and past cycle comparisons. |
| Settings & Vault | System/light/dark, Pine/Tide/Iris/Clay accents, optional artwork, reduced motion, encrypted backup and restore. |

The goal tracker, recurring commitments and manual investment contributions are planned extensions, not existing features.

## Rollover example

Plan ₹1,000 through the 7th and ₹4,000 for the 8th–15th. The latter stretch absorbs the earlier surplus or shortfall within the same cycle.

| Spent through the 7th | Available on the 8th |
| ---: | ---: |
| ₹800 | ₹4,200 |
| ₹1,000 | ₹4,000 |
| ₹1,200 | ₹3,800 |

A new cycle starts with its confirmed opening funds. Past records remain available.

## Privacy and backups

No internet permission, bank connection or account is required. Budget data stays on your device. Export an encrypted backup with a passphrase; restore previews the replacement before applying it. A forgotten passphrase cannot be recovered. Clearing app data or uninstalling deletes local records. Browser and Android storage are separate.

## Try the app

Clone the canonical repository:

```sh
git clone https://github.com/Sam06002/tillthen.git
cd tillthen
```

Open `app/src/main/assets/index.html` in Chrome or Brave, choose **Explore a sample plan**, and experiment without saving personal records. Or serve a loopback-only preview:

```sh
python3 tools/phone-preview.py --bind 127.0.0.1
```

Visit [127.0.0.1:8787](http://127.0.0.1:8787) on the same computer.

## Build for Android

Install JDK 17, Android SDK Platform 36 and Build Tools 35.0.0. Set `ANDROID_HOME`, then:

```sh
./gradlew assembleDebug
./gradlew installDebug
```

The debug APK is at `app/build/outputs/apk/debug/app-debug.apk`. It installs as **Till Then Preview** (`app.finco.local.preview`), separate from the release app identity. Android 8 (SDK 26) and newer are supported; physical device and release signing validation remain required before distribution.

## Development and tests

The repository's canonical branch is `main`. Validate each change before integrating it; keep personal financial records, credentials and signing keys out of Git.

```sh
node --test tests/*.test.cjs
npm ci
npx playwright install chromium
npm run test:browser
./gradlew assembleDebug
```

The UI and budget logic are bundled in `app/src/main/assets/` and reused by the Android WebView and browser preview. GitHub Actions runs tests and publishes a debug APK artifact for successful builds.

[Production design checkpoint](docs/production-design.md) · [V1 plan](docs/v1-plan.md) · [Backup format](docs/backup-format.md)
