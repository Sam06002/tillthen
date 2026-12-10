<h1 align="center">≋ Till Then</h1>

<p align="center"><strong>How much can I spend till payday?</strong><br>One number. One date. No guessing.</p>

<p align="center">
  <img src="docs/today-preview.png" width="320" alt="Till Then Today screen with sample data: ₹4,200 left through 15 December, including ₹200 carried over">
</p>

<p align="center"><strong>Android 8+ · Works offline · No account · Budgets in ₹</strong></p>
<p align="center"><a href="#how-it-works">How it works</a> · <a href="#try-it-in-your-browser">Try it</a> · <a href="#build-the-android-app">Build it</a></p>

## How it works

1. **Log your income.** Add money you’ve received and enter your next payday. Choose a monthly, four-week or custom payday schedule.
2. **Set some aside.** Pick how much to save or invest. These are planning amounts; Till Then doesn’t move your money.
3. **Plan the rest.** Use daily or weekly suggestions, then adjust amounts and deadlines. Today shows what you can spend through your next deadline, with a daily pace.
4. **Log expenses as you go.** Type an amount to preview what would be left through your next deadline. Nothing is recorded until you save. You can also add extra income or log a missed expense in a closed cycle by choosing the actual date.

The 16.8-second welcome intro walks through an example: **₹50,000 received → ₹10,000 set aside → ₹40,000 to plan**. Tap the animation to pause or resume, or skip it. A reduced-motion summary is available.

### What rolls forward?

Say you plan ₹1,000 through the 7th and ₹4,000 for the 8th–15th. Within the same pay cycle, leftovers boost the next budget and overspending reduces it.

| Spent through the 7th | Available on the 8th |
| ---: | ---: |
| ₹800 | **₹4,200** (₹200 carried over) |
| ₹1,000 | **₹4,000** |
| ₹1,200 | **₹3,800** (₹200 less) |

On payday, the old plan and its expenses stay saved, and the new allowance resets. You can add a positive leftover once as a labeled opening amount.

| Screen | What it does |
| --- | --- |
| **Today** | See what’s left, check the daily pace and open the calculation behind the balance. Log an expense or extra income. |
| **Plan** | Review income and set-asides, edit spending amounts and dates, or split an existing budget for an earlier deadline. |
| **Activity** | Review expenses, correct old entries or log a missed expense in the right cycle. |

## Private by design

The Android app works offline with no internet permission, bank connection or account. Plans stay on the device. Use Export backup to save an encrypted copy with a passphrase you enter twice. Restore backup previews the replacement, including from the recovery screen. A forgotten passphrase makes a backup unrecoverable. Clearing app data or uninstalling removes the on-device copy. Browser and Android data are stored separately.

## Try it in your browser

```sh
git clone https://github.com/Sam06002/tillthen.git
cd tillthen
```

Open `app/src/main/assets/index.html` in Chrome, skip the intro and choose **Explore a sample plan**. Changes to the sample are temporary.

For a local preview server on the **same computer**:

```sh
python3 tools/phone-preview.py --bind 127.0.0.1
```

Open [the local preview](http://127.0.0.1:8787) on that computer. This address isn’t reachable from another device.

## Build the Android app

Use **JDK 17**, **Android SDK Platform 36** and **Build Tools 35.0.0**. Open the project in Android Studio, or set `ANDROID_HOME` and run:

```sh
./gradlew assembleDebug
./gradlew installDebug
```

The APK is generated at `app/build/outputs/apk/debug/app-debug.apk`. Use an Android 8+ emulator or a device with USB debugging for `installDebug`.

- [App interface and budget logic](app/src/main/assets)
- [Android entry point](app/src/main/java/app/finco/local/MainActivity.java)
- [Preview server and intro renderer](tools)


## Development checks

Run `node --test tests/*.test.cjs` with Node 20 or later. For the browser checks, run `npm ci`, `npx playwright install chromium`, and `npm run test:browser`. The Android build uses JDK 17, Platform 36, Build Tools 35.0.0, AGP 8.10.1 and Gradle 8.11.1. The wrapper verifies the distribution checksum.

[Approved phased plan](docs/v1-plan.md) · [Encrypted backup format](docs/backup-format.md)
