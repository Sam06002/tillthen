<h1 align="center">Till Then</h1>

<p align="center"><strong>Know what you can spend before payday.</strong></p>
<p align="center">An offline Android budget planner built around the dates that matter to you.</p>

<p align="center">
  <img src="app/src/main/assets/intro-poster.jpg" width="300" alt="Till Then welcome artwork with green orbital lines">
</p>

<p align="center"><strong>Android 8+ &nbsp;·&nbsp; Works offline &nbsp;·&nbsp; Budgets in ₹</strong></p>
<p align="center"><a href="#try-it">Try the sample plan</a> &nbsp;·&nbsp; <a href="#build-for-android">Build for Android</a></p>

---

The first-launch intro uses a short payday walkthrough with tappable playback, Skip, and a reduced-motion alternative. It uses an example of ₹50,000 received, ₹10,000 set aside, and ₹40,000 left to plan.

## One balance. One deadline.

Till Then shows how much you can spend through your next checkpoint. Start with the money you've received, set aside what you want to save or invest, and split the rest across daily, weekly, or custom dates.

| Screen | What you can do |
| --- | --- |
| **Today** | See what’s left through your next checkpoint, check your daily pace, and log an expense or extra income. |
| **Plan** | Edit income and set-asides, adjust checkpoints, and assign money that’s still unallocated. |
| **Activity** | Review expenses and correct or delete past entries. |

### How rollover works

Give yourself **₹1,000 through the 7th** and **₹4,000 from the 8th through the 15th**. What you spend through the 7th changes what you have on the 8th.

| Spent through the 7th | Available on the 8th |
| ---: | ---: |
| ₹800 | ₹4,200 |
| ₹1,000 | ₹4,000 |
| ₹1,200 | ₹3,800 |

Checkpoints include their end date. Payday begins the next cycle. One-off income becomes available on the date received and leaves the planned checkpoint amounts and set-asides intact. Savings and investing entries are planning amounts. All calculations use integer paise.

## Try it

Clone the repo, then open `app/src/main/assets/index.html` in Chrome. Continue past the welcome screen and choose **Explore a sample plan**. Changes to the sample are temporary.

```sh
git clone https://github.com/Sam06002/tillthen.git
cd tillthen
```

You can also serve the preview on your own computer with Python 3.

```sh
python3 tools/phone-preview.py --bind 127.0.0.1
```

Then open [the local preview](http://127.0.0.1:8787).

## Build for Android

Use **JDK 17**, **Android SDK Platform 35**, and **Android SDK Build Tools 35.0.0**. Open the project in Android Studio or set `ANDROID_HOME` to your SDK directory and run the Gradle wrapper from the project root.

```sh
./gradlew assembleDebug
```

The APK is generated at `app/build/outputs/apk/debug/app-debug.apk`. To install on an Android 8+ emulator or a connected device with USB debugging enabled, run `./gradlew installDebug`.

## Local by design

Till Then uses manual entry and stores plans and expenses in the app’s local WebView storage. The Android app has no Internet permission and requires no account. Browser and Android data are stored separately. Clearing app data or uninstalling removes the Android copy. Cloud backup and device sync are unavailable.

## Project layout

- **[Bundled interface](app/src/main/assets)** holds the HTML, CSS, and JavaScript for the dashboard, setup, and welcome intro.
- **[Android entry point](app/src/main/java/app/finco/local/MainActivity.java)** loads those assets in a Java WebView.
- **[Development tools](tools)** contains a local preview server and a Playwright script to regenerate the intro assets.
