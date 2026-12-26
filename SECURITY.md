# Security and privacy

Till Then is currently a development preview. Do not treat it as a bank statement or the sole copy of important financial records.

## Reporting a vulnerability

Please do not publish exploitable details, real transactions, backup files, passwords, credentials or signing material in a public GitHub issue. If private vulnerability reporting is available, use the repository's [Security advisories page](https://github.com/Sam06002/tillthen/security/advisories). Otherwise contact the maintainer through GitHub to arrange a private channel before sharing technical details.

Include the affected version, platform, reproduction steps using synthetic data, and the impact. Allow time for a fix before public disclosure. No formal response-time guarantee or security audit is claimed.

## Data handling

- The Android app has no INTERNET permission and disables automatic application backups.
- WebView requests are restricted to bundled assets. The file-picker message bridge is scoped to the local app origin and main frame.
- Local app records are not separately encrypted by Till Then. Exported backups are authenticated and encrypted with a user-provided passphrase; see the [backup format](docs/backup-format.md).
- A chosen system document provider can synchronize an encrypted export outside the app. Keep a copy of the backup and remember its passphrase.
- Debug APKs are for testing, not a production-signed distribution channel. Do not uninstall an existing installation with important data before backing it up.
