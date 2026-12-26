# Till Then V1 roadmap and release gates

**Current baseline:** 1.0.3 preview. The purpose of V1 is to answer “How much can I safely spend before my next payday or spending checkpoint?” using only the money and expenses recorded by the user.

## Shipped in the preview

| Area | Current scope |
| --- | --- |
| Planning | Monthly, four-week and custom cycles; received income, extra income, set-asides, cumulative checkpoints and checkpoint splitting |
| Daily use | Safe-to-spend figure, transparent rollover, purchase preview, category/note/date, edit and delete with Undo where supported |
| History | Cycle ledger, search and filters, missed-expense entry and corrections to ended cycles |
| Payday | Explicit next-cycle setup, history preservation, optional positive opening leftover |
| Recovery | Versioned authenticated encrypted backups, validation, replacement preview and failure-safe save |
| UI | English welcome, one live walkthrough, four-tab navigation, four accents, light/dark/system, reduced motion |
| Build | Android min SDK 26, target SDK 36, Java shell with bundled WebView; unit, browser and Android CI checks |

## Next gates, in priority order

1. **Physical-device verification:** Android 8 with an up-to-date supported WebView and a current Android device; gesture and button Back, status/navigation bars, cutouts, rotation, background resume across midnight, keyboard, large font, TalkBack and file picker.
2. **Data safety:** exercise signed in-place updates, app/process recreation, legacy backup restore, wrong passphrase, truncated/tampered file, interrupted save and backup recovery. Test with synthetic records.
3. **Usability:** test onboarding, income setup, editing checkpoints, a purchase decision, historical correction and payday reset with a small group of people; prioritize confusing balances or failed saves over visual polish.
4. **Plan reuse and refinements:** validate date/amount handling when reusing a prior plan, backfilling older cycles and reviewing carried funds. Do not silently duplicate receipts or rewrite closed-cycle history.
5. **Distribution:** confirm intended package identity, signing-key custody and distribution channel. Produce a signed release only after tests and device checks; publish accurate privacy disclosures and release notes. Follow current store requirements if using Google Play.

## Regression criteria

- ₹1,000 through the 7th and ₹4,000 for the next stretch: ₹800 spent leaves ₹4,200 available on the 8th; a ₹350 purchase leaves ₹3,850.
- Zero or negative remaining money never produces a negative daily allowance or a divide-by-zero.
- An earlier correction recalculates the affected cycle; it does not silently alter unrelated cycles.
- Editing an intermediate cumulative checkpoint preserves later cumulative limits; preview changes before saving.
- Failed persistence leaves the previous records intact. Sample mode never changes real plans.
- Wrong passphrase, malformed/unsupported backup and failed restore leave existing records intact.
- Local date changes update pace on resume. Buttons remain reachable at narrow widths and with large text.

## Deferred

Goals, recurring commitments, and manual investment contribution tracking need a separate accounting model and tests. Accounts, bank integrations, cloud sync and analytics are outside the current offline-first scope.

See [production design](production-design.md), [preview verification](v1-preview.md), and [backup format](backup-format.md).
