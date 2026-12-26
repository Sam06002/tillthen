# Till Then customer V1 preview

The current preview is maintained on `main`. Debug APKs use `app.finco.local.preview`, distinct from
the earlier `app.finco.local` builds, so testing does not replace the previous
app or its on-device data. There are no internet permissions or runtime CDN
dependencies. Don’t uninstall a budget-bearing build to install a preview. Separate build machines may use different debug signing keys; export an encrypted backup before attempting an update.

## Verification

- `node --test tests/*.test.cjs`: budget behavior, legacy plan fixtures, backup crypto.
- `npm ci && npx playwright install chromium && npm run test:browser`: shared web
  UI, sample isolation, live preview, Activity and Insights, encrypted backup
  review, local write failures, and screens without a network connection.
- `./gradlew assembleDebug`: Android SDK 36, min SDK 26. CI also checks the debug
  package ID and merged manifest for internet permission.

## Before shipping

Test a physical Android 8 device with a supported Android System WebView and a
current Android device with gesture and three-button navigation. Check the camera
cutout, both system themes, large system font, keyboard, back, overnight resume,
and exporting/restoring an encrypted backup from the Android file picker. Keep
that test data synthetic. Release signing and a data-preserving in-place upgrade
test are separate from this debug preview. Compare a representative v0.6 backup
before and after any release migration.
