# Till Then production design checkpoint

The December 17 design concept is a visual reference, not an alternate budget engine. The shared bundled UI remains the source of truth for Android and the local preview.

## V1.0.3 animated preview

- Calm Money foundation with Pine (default), Tide, Iris and Clay accents; visual System/Light/Dark settings, optional decorative waves, offline system font, large tabular amounts, consistent surfaces and a floating icon navigation bar.
- A mounted navigation indicator slides over 310 ms, directional screens enter over 235 ms, and sheets lift over 255 ms. Device reduced motion takes precedence over app preference. Activity uses locally drawn category icons, and Insights charts dated cumulative spend against an even pace.
- Welcome example, a single animated walkthrough with reduced-motion summary, sample-mode isolation, setup, Today, Plan, Activity, Insights and Settings/Vault. The Today card separates the spending deadline from next payday and explains that the amount is based on logged activity.
- Current and upcoming checkpoint edits use cumulative limits; the persisted record still contains exact integer-paise stretches. Adjacent later cumulative limits remain fixed when a checkpoint changes. Closed checkpoints are read-only, and removal combines allocations with the following stretch with Undo.
- The existing encrypted backup format, stored balances, sample isolation, and Android application ID remain intact. The debug preview uses the existing isolated package suffix.

## Validation and next gates

Unit and Chromium regression checks cover saved legacy fixtures, budget arithmetic, rollover, cumulative checkpoint updates, 320-pixel layouts at large font scales, navigation clearance, dark setup actions, draft restoration and encrypted backup recovery.

Android CI builds the debug APK and verifies the preview package and absence of internet permission. Installation on physical Android devices, keyboard and gesture navigation, signed-update continuity and on-device encrypted import/export remain separate release gates.

Goals (reserve vs actual funding, payouts and release), manual investment contributions and recurring commitments remain an extension with a separate data-model and accounting acceptance suite. Do not ship the interactive concept’s fictional goal records or substitute them for real balances.
