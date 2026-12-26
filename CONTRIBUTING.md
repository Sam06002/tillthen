# Contributing to Till Then

Thank you for helping improve Till Then. The project is a manual-entry, offline payday planner, not a connected banking app.

## Getting started

1. Fork the repository and create a focused branch from `main` in your fork.
2. Follow the setup instructions in the [README](README.md).
3. Make the smallest change that solves the problem. Add regression coverage for changed budget math, saved data or UI behavior.
4. Run `npm test`, `npm run test:browser`, and `./gradlew assembleDebug` before submitting a pull request.
5. Explain the problem, the change and how it was verified. Include synthetic screenshots for visual changes and note any checks you could not run.

## Design and engineering constraints

- Preserve Android SDK 26+ compatibility and the shared, bundled WebView/browser UI.
- No internet permission, runtime remote resources, account requirement, analytics or bank integration.
- Store money as integer paise; preserve date and rollover semantics, sample isolation and compatible backup/restore.
- Save a validated candidate before publishing it to the UI. Never silently discard financial history.
- Keep plain-English copy, readable typography, accessible controls, reduced motion and narrow-screen layouts.
- Use deterministic synthetic fixtures in tests. Do not commit real transactions, exported backups, signing keys, credentials, personal data or private work material.

## Reporting issues

Use [GitHub Issues](https://github.com/Sam06002/tillthen/issues) for reproducible non-security problems and feature ideas. Include the app version, Android and WebView version (or browser), steps, expected result and actual result. Use fictional amounts and redact all personal information.

For security vulnerabilities, see [SECURITY.md](SECURITY.md) before reporting. Check the [roadmap](docs/v1-plan.md) before proposing a large new feature.
