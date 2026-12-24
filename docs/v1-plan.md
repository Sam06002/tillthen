# Till Then Android v1 release plan

**Revised after Claude review · 8 December 2026.** Owner approved Phases 0–2 with amendments. The first implementation change is a budget regression fixture and a reproducible Android build.

## What a complete first release should do

A person who has just been paid can set aside savings, choose spending limits for dates they care about, and answer “Can I spend ₹350 today?” They can understand the answer, correct a mistake, finish the cycle, start the next one, and recover their history on a replacement phone. These are the release outcomes.

Use this example throughout design and testing. A user plans ₹1,000 through the 7th and ₹5,000 in total through the 15th. They spend ₹800 before the first deadline. On the 7th they have ₹200 left. On the 8th they have ₹4,200 through the 15th. A ₹350 purchase on the 8th leaves ₹3,850. Spending power depends on the expenses the user has logged. The interface must make that basis clear.

## December 24 beta implementation

The owner approved the Calm Money design board. Preserve the existing four-tab navigation, offline engine, sample isolation and encrypted backup format. The first increment updates the welcome and optional first-launch walkthrough, Today purchase check and reusable visual tokens. The single 12-second live intro holds the four rollover beats; existing cycles, setup drafts and storage recovery bypass it. Activity filters, Insights and named set-asides already ship in the beta. Future Goals and recurring commitments remain out of scope until the beta is stable. Physical Android testing and signing are separate release gates.

## Historical starting point

The reviewed main branch is Android v0.6, commit a45984c. It already has manual income and expenses, savings and investing set-asides, daily and weekly suggestions, custom deadlines, rollover, monthly/four-week/custom payday schedules, closed-cycle expense correction, a sample plan, and an offline Android WebView. Plan already displays both stretch amounts and cumulative totals. Early-payday edits have an adjustment preview, and the sample now has an explicit final allocation. Cover these behaviors with regression tests.

The welcome sequence already has tap-to-pause/resume, Skip, replay, background pause, live text, reduced-motion fallback, and an entry point to setup. The renderer targets 1080 × 1920 at 30 fps. The README describes a 16.8-second sequence. The checked-in WebM is 1,908,195 bytes. The delivery goal is a crisp, interactive 10–15 second experience. A live animation is proposed below. A range-request playback defect has not been reproduced.

Activity currently lists expenses. Extra income is managed from Plan. Data lives in local WebView storage. Clearing the app or losing the phone can remove the user's history. The repository contains no checked-in automated test suite or CI workflow at this revision. This planning review used source inspection. Phase 1 establishes build and device evidence.

[Repository snapshot](https://github.com/Sam06002/tillthen/tree/a45984c2d3d4e7db802c428f55784f7e409a3a7f) · [Budget and activity logic](https://github.com/Sam06002/tillthen/blob/a45984c/app/src/main/assets/app.js) · [Setup and payday changes](https://github.com/Sam06002/tillthen/blob/a45984c/app/src/main/assets/setup.js) · [Intro player](https://github.com/Sam06002/tillthen/blob/a45984c/app/src/main/assets/intro.js)

## Scope decisions for review

| Decision | Proposed v1 choice | Why it matters |
| --- | --- | --- |
| Audience and platform | Android, INR, manual entry, offline, for people budgeting between salary or allowance dates | A student receiving family support can use the same flow as someone receiving a salary. |
| Technology | Keep the WebView interface and Java shell. Isolate budget calculations and persistence where testing or recovery requires it. | Preserves existing behavior and lets us ship improvements in small increments. |
| Milestone entry | Use one editable number, “Total I can spend by this date.” Store consecutive differences in integer paise and display the derived stretch amount. | A user who means ₹5,000 total must not accidentally allocate ₹6,000. |
| End of cycle | Reset the planned spending allowance on payday. Keep the actual prior closing figures in history. Offer one tap to include a positive closing amount as a labeled opening amount. Overspending stays in the prior summary. Offer to reuse the plan after the user reviews new dates and amounts. | Copying a plan must never create a salary receipt or duplicate a transaction. |
| Data recovery | Ship a versioned full backup and restore through the Android file picker. Proposed first restore mode is replace-with-preview and rollback on failure. | A readable spending report alone cannot reconstruct a plan. Require a passphrase from the first version. |
| Distribution | Start with a private Android beta. Decide intended public distribution and confirm the existing app ID and signing continuity before a signed public build. | Existing installations must have a tested update path. |

## Phase 0 — Owner decisions and beta preparation

Confirm the payday reset and cumulative entry rules above. Confirm the intended distribution channel, Play account type and creation date, availability of a signed v0.6 test build and its signing identity, and the devices available for release checks. Keep private signing material out of source control. Build the live CSS intro late in Phase 3. December 23 owner refinement: show one animated walkthrough only; the legacy original-video fallback is removed, while the reduced-motion static summary and pause/skip/replay controls remain. Record decisions before implementation.

For personal Play accounts created after 13 November 2023, plan recruitment early. At application for production access, at least 12 testers must have remained opted in continuously for the preceding 14 days. Recruitment can start before the build is ready. The clock depends on actual closed-track opt-in. Budget separately for Google's review. [Play Console testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)

## Phase 1 — Protect the budget engine and saved data

Upgrade compile and target SDK to API 36 and establish the compatible pinned build first. Extract date and amount validation, migration, and balance calculation into a DOM-independent module shared by the app and Node. Run its fixtures with `node --test`. First fixture: ₹800 spent by the 7th gives ₹200 left that evening and ₹4,200 on the 8th. Repeat with ₹1,000 and ₹1,200 spent, fractional rupees, zero available, dated extra income, and backdated corrections. Cover month ends, leap years, early payday, sample edits, and legacy data loaded twice.

Replace mutate-then-save paths with one commit operation. Validate the candidate state, write it, then publish it to memory and show success. On failure, retain the previous committed records, keep the editable draft, and explain how to retry. Apply this to edits, deletes, setup, and imports.

**Exit.** Inject a storage failure during an expense, deletion, and cycle setup. Reopening shows the previous good budget, retry saves once, and sample actions never change real data. CI runs the core tests, a browser smoke test, and a reproducible debug build.

## Phase 2 — Complete the Android shell and recovery flow

The module declares target and compile SDK 35, minimum SDK 26, version code 6 and version name 0.6. Phase 1 advances compile and target to API 36. Verify the platform Back callback on the new target. Verify the existing app ID and signing identity before release testing. Add an adaptive launcher icon. Test gesture and button Back, insets, keyboard, orientation and process recreation. Preserve the setup step, draft fields, and selected cycle. Back should close the keyboard, sheet, or intro before leaving the main screen. [Android build configuration](https://github.com/Sam06002/tillthen/blob/a45984c/app/build.gradle) · [Google Play target API requirements](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)

Implement user-initiated export and import using Android's document picker with `ACTION_CREATE_DOCUMENT` and `ACTION_OPEN_DOCUMENT`. Keep the bridge scoped to the bundled app origin and those file operations. The user chooses the document. Validate the complete versioned backup, preview counts and replacement consequences, and commit through Phase 1's save path only after confirmation. Make Restore available directly from the corrupt-data screen. If the original bytes are readable, offer to export them before replacement. Use WebCrypto PBKDF2-SHA-256 with a fresh salt and AES-256-GCM with a fresh IV. Store KDF parameters in the authenticated versioned header. Require matching passphrase entries. Explain at export that forgetting the passphrase makes recovery impossible. Test wrong passphrase, truncation and tampering without changing records.

**Exit.** Rotate and recreate the activity on setup step two. Verify the draft survives and salary is recorded once. Exercise Back from a sheet and the intro on a physical phone. Export two cycles and restore on a clean install. Verify all amounts, entries, set-asides, and dates. Exercise cancelled, corrupt, unsupported, interrupted, repeated, and failed-write imports. A failed restore preserves the pre-import data. Establish a signed upgrade test or document which earlier install and signing key the owner still needs to provide.

## Phase 3 — Give Today, Plan, and the intro one visual identity

**Deliverable.** Use cream for reading surfaces, forest green for the balance card, lime for the main amount, and a distinct text-and-color treatment for overspending. Set shared type, spacing, corner, and currency rules. Use the intro's orbit line as the connecting line between dated milestones. Produce phone layouts for an empty plan, an active plan, an over-budget plan, and a closed cycle before polishing individual controls.

**Today.** Give the amount and deadline the strongest visual weight. Put the daily pace beneath them, retain the expandable calculation, and keep Log expense reachable with one thumb. **Plan.** Show each stretch on a dated timeline. Mark the current stretch using words and shape as well as color. **Navigation.** Defer the bottom-navigation and Settings restructure.

**Intro.** Late in Phase 3, prototype a 12-second live CSS sequence with semantic text and one pauseable timeline. Compare it on a phone with the existing video before choosing the shipped implementation. Use approximately 0–3 seconds for the first deadline, 3–6 for spending ₹800 of ₹1,000, 6–10 for carrying ₹200 into the ₹4,000 stretch, and 10–12 for the held ₹4,200 result and Create my plan. Keep amount and date text live. Synchronize the visual sequence, paused state, static summary, and first-run button.

**Exit.** Measure 10–15 seconds of unpaused playback. Verify pause/resume at the tapped frame, Skip from the first scene, replay, background pause, and reduced-motion entry to setup. Compare text edges, gradient banding, and dropped frames on a physical phone. Check the main flows at narrow width, enlarged text, and with TalkBack. Back dismisses the keyboard or sheet in the expected order. Save screenshots and a short screen recording.

## Phase 4 — Make planning and daily logging quick

**Deliverable.** Implement one cumulative input with a derived stretch preview. Preserve later cumulative targets when an intermediate cap changes. If caps would decrease along the timeline or exceed available funds, explain the conflict before saving. The plan editor supports add, rename, move, split, delete, and redistribution of unassigned money. Explain what happens to neighboring stretches before saving a change. Keep expense entry amount-first with an optional note. Add explicit save feedback and Undo. Combine dated expenses, salary receipts, and extra income in Activity with a route to the correct editor. Count each underlying transaction once. Defer transaction filters.

**Exit.** For cumulative targets of ₹1,000, ₹5,000 and ₹8,000, editing the middle target to ₹4,500 must produce stretches of ₹1,000, ₹3,500 and ₹3,500. The last target remains ₹8,000 after reload. From a fresh install, a user can enter ₹1,000 through the 7th and ₹5,000 total through the 15th without doing subtraction. With the fixture on the 8th, logging ₹350 shows ₹3,850 and Undo restores ₹4,200. Changing a deadline previews its effect on the next stretch. A double tap on Save produces one entry. Filtering, editing, cancelling, and relaunching all preserve agreement between Today, Plan, and Activity.

## Phase 5 — Finish and restart the pay cycle

Show income received, expenses logged, planned savings and investing, and the closing balance. Distinguish a savings goal from a confirmed transfer. Offer to reuse dates and cumulative limits, previewing month-end adjustments. Ask for actual opening funds.

**Exit.** Start with ₹10,000 available to budget in the new cycle. Whether the prior cycle closed ₹500 under budget or ₹300 over budget, the new allowance starts at ₹10,000. Reusing the plan creates no historical expenses or duplicate receipts. A later correction affects the old cycle summary only.

## Phase 6 — Run a private Android beta

**Deliverable.** Distribute a signed test build and provide a short feedback route. Test a small phone, a current Android phone, and the oldest Android/WebView combination the release will claim to support. Cover installation, update, offline launch, background/resume, keyboard and Back, large text, TalkBack, and restoring after reinstall.

**User trial.** Select five participants from the 12 closed-track testers when that track applies. Record how many of the five log at least one expense on five distinct days within seven days, using voluntary diary reports. Have them create a real-shaped plan using fictional amounts, enter an expense, explain tomorrow's balance, correct a missed payment, and find backup. Invite a subset to try it across a payday if timing permits. Record where people hesitate or enter the wrong type of limit.

**Exit.** Proposed threshold: at least four of five complete the core planning and logging tasks without coaching. Before Phase 7 draft the privacy policy and Play Data safety responses from the implemented data flows. Investigate every wrong-balance or data-loss report and retest the fix. Release blockers include reproducible balance errors, lost saved records, broken upgrades, and inability to finish the primary flow on a supported device.

## Phase 7 — Release and maintain v1

**Deliverable.** Prepare the signed release artifact for the chosen channel, verify signing-key custody and upgrade compatibility, write release notes and a short backup guide, and provide a support contact. If distributing through Google Play, check the then-current submission requirements, prepare the listing and accurate data disclosures, and test the release build through the intended distribution track.

**Exit.** Install the release build cleanly and as an update, verify the core example and restore test, and obtain owner approval for rollout. Assign someone to triage initial reports. For a serious release issue, pause distribution and ship a tested corrective update that can read data already saved by the affected version.

## Delivery order and trade-offs

Phase 1 establishes the trusted arithmetic and save path. Phase 2 uses that save path for recovery. Design sketches can proceed after owner approval, while full UI implementation follows the shell and recovery checks. Phases 4 and 5 complete the daily and payday journeys. Begin tester recruitment in Phase 0 if applicable. The five-person usability exercise in Phase 6 has a separate purpose from the Play closed-track requirement. Produce a signed AAB and test it through the intended Play track if Play distribution is chosen.

If time is tight, simplify animation effects, transaction filters, or cycle-summary graphics first. Preserve balance verification, history protection, restore, and the real-device journey. After v1, rank optional reminders, recurring bill planning, a private home-screen widget, and category trends using beta feedback. Bank connections, accounts, and multi-device sync would need a separate product and privacy decision.

## Prompt for Claude

Review this v1 plan against the linked repository commit and the intended Android audience. Please return:

1. Any features already implemented that the plan duplicates, with file evidence.
2. The three highest-impact gaps or assumptions. Give a concrete user scenario for each.
3. Any phase to split, combine, reorder, or defer. Explain what dependency changes.
4. Missing acceptance cases for budget math, upgrades, backup/restore, accessibility, and Android release.
5. A verdict of approve, approve with changes, or revise, followed by the specific decisions the owner must make before coding.

Keep this review at the planning stage. For each proposed addition, identify the user outcome and what could move later to keep v1 achievable.
