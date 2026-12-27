<h1 align="center">Till Then</h1>
<p align="center"><strong>Know what you can spend until payday.</strong><br>One amount. One deadline. No guessing.</p>
<p align="center">
  <a href="https://github.com/Sam06002/tillthen/actions/workflows/android.yml"><img src="https://github.com/Sam06002/tillthen/actions/workflows/android.yml/badge.svg?branch=main" alt="Android and budget checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/Android-8%2B-green" alt="Android 8 and above">
</p>
<p align="center"><a href="https://github.com/Sam06002/tillthen/releases/download/v1.0.4-preview/Till-Then-v1.0.4-preview.apk"><strong>Download Android APK (v1.0.4 preview)</strong></a> · <a href="https://github.com/Sam06002/tillthen/releases/tag/v1.0.4-preview">Release notes and checksum</a></p>
<p align="center"><img src="docs/today-preview.png" width="320" alt="Till Then Today screen using fictional sample-plan data"></p>

Till Then is an offline-first, manual-entry personal finance planner for the time between paydays. It is not a bank-balance tracker: the safe-to-spend calculation depends on the income, planned set-asides and expenses you record.

**Status:** v1.0.4 preview. The Android debug build, budget unit tests and browser regression suite run in CI. Physical-device compatibility and release signing remain release gates; this is not yet a production-signed app.

## Features

- Plan monthly, four-week or custom pay cycles, and record extra income.
- Ring-fence savings, investments and bills without moving money.
- Set cumulative spending limits by date; unused money or overspending carries into the next stretch of the same pay cycle.
- Preview a purchase before saving it, search the ledger, correct past expenses, and review spending insights.
- Start a new cycle while preserving history; optionally include a confirmed positive leftover once.
- Pick System, Light or Dark appearance and one of four accent palettes. Motion and decorative artwork can be reduced or disabled.
- Export an encrypted local backup and review its contents before restoring.

No accounts, bank connections, analytics or runtime network permission.

## Try it

To explore the interface without installing Android Studio, clone the repository and run a loopback-only preview (Python 3):

```sh
git clone https://github.com/Sam06002/tillthen.git
cd tillthen
python3 tools/phone-preview.py --bind 127.0.0.1
```

Open [http://127.0.0.1:8787](http://127.0.0.1:8787) in a modern browser, skip the optional walkthrough, then select **Explore a sample plan**. The example data is fictional and isolated from personal plans. Browser and Android data are separate.

### Android preview

**[Download the Android APK directly](https://github.com/Sam06002/tillthen/releases/download/v1.0.4-preview/Till-Then-v1.0.4-preview.apk)** or visit the [public preview release](https://github.com/Sam06002/tillthen/releases/tag/v1.0.4-preview) for release notes and SHA-256 verification. No GitHub login is required. The installed launcher name is **Till Then**. Open the downloaded APK on an Android 8+ device; Android may ask you to allow installation from the app that opened the file. Use sample data for initial testing.

Development builds are also attached to successful runs of [Android and budget checks](https://github.com/Sam06002/tillthen/actions/workflows/android.yml) for 14 days. iOS is not yet supported.

Debug builds are intended for testing. Different machines and CI runs may use different debug signing keys, so they may not install over an existing copy. **Export an encrypted backup first; do not uninstall a build containing important records just to resolve a signature mismatch.**

### Build locally

Requirements: JDK 17, Android SDK Platform 36, Build Tools 35.0.0, Android SDK command-line tools and an up-to-date Android System WebView on the device. Set `ANDROID_HOME` to your SDK directory. On Linux/macOS:

```sh
./gradlew assembleDebug
./gradlew installDebug  # connected device or emulator
```

The APK is at `app/build/outputs/apk/debug/app-debug.apk`. The debug package is `app.finco.local.preview`, separate from the intended release package `app.finco.local`. Minimum SDK: 26; compile and target SDK: 36.

Building and installing development dependencies requires internet access on the development computer. The installed app itself does not request internet permission.

## How the budget works

Plan ₹1,000 through the 7th and an additional ₹4,000 through the 15th. The latter stretch absorbs the earlier surplus or shortfall.

| Spent through the 7th | Available on the 8th |
| ---: | ---: |
| ₹800 | ₹4,200 |
| ₹1,000 | ₹4,000 |
| ₹1,200 | ₹3,800 |

Amounts are stored as integer paise. A new cycle begins with confirmed opening funds; past records remain available. Till Then is a budgeting tool, not a substitute for checking your actual account balance.

## Architecture

The Android Java shell uses a WebView to serve bundled HTML, CSS and JavaScript from a local HTTPS origin. The same UI runs in the browser preview; there is no separate frontend build pipeline.

| Path | Responsibility |
| --- | --- |
| `app/src/main/assets/core.js` | Budget calculations, dates, validation and storage schema |
| `app/src/main/assets/backup.js` | Versioned, authenticated encryption using Web Crypto |
| `app/src/main/assets/` | UI, setup, activity, insights, appearance and walkthrough |
| `app/src/main/java/` | Android lifecycle, insets, Back navigation and file picker |
| `tests/` | Node tests, synthetic legacy fixtures and Playwright regression tests |
| `tools/phone-preview.py` | Local-only preview server |
| `.github/workflows/android.yml` | CI and debug APK artifact |

## Privacy and backup

Budget records are stored locally in WebView/browser storage. The Android app disables automatic application backup and remote resource requests. Backups are encrypted using a passphrase with PBKDF2-HMAC-SHA-256 and AES-256-GCM. Local app storage itself is not separately encrypted by Till Then. A forgotten passphrase cannot be recovered; clearing data or uninstalling removes local records. The document provider you choose for an exported encrypted file may synchronize it independently.

See [backup format](docs/backup-format.md) and [security guidance](SECURITY.md).

## Development

Use Node.js 22 (as in CI). Tests do not require any real financial data.

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
./gradlew assembleDebug
```

On Linux, install Playwright's documented system dependencies if needed (or use `npx playwright install --with-deps chromium`).

## Contributing and license

Contributions and feedback are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), the [current roadmap and release checklist](docs/v1-plan.md), [design checkpoint](docs/production-design.md) and [changelog](CHANGELOG.md).

Original Till Then project code and documentation are licensed under the [MIT License](LICENSE). Bundled upstream Gradle wrapper files retain their [Apache-2.0 license](licenses/Apache-2.0.txt); third-party dependencies retain their own licenses.
