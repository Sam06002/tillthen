# Till Then backup version 1

A UTF-8 JSON envelope contains a header string and base64 ciphertext. The exact UTF-8 header bytes are AES-GCM additional authenticated data. Version 1 specifies a random 16-byte salt, PBKDF2-HMAC-SHA-256 at 600,000 iterations, a non-extractable 256-bit AES key, a fresh 12-byte IV and a 128-bit authentication tag. Salt, IV and parameter identifiers appear in the header. Unsupported parameter sets fail before key derivation. Each export uses fresh randomness. The envelope limit is 12 MiB.

Normal plaintext contains schema 2 and all saved cycles. Opening amounts are separate from receipts. Recovery exports of unreadable records contain a rescue flag and the original raw storage string. They preserve evidence for manual recovery and require repair before import as cycles.

The passphrase is entered twice for export, is used on-device, and is never saved. Losing it prevents decryption. The Android system document picker lets the user choose the provider and destination. A chosen provider may synchronize the encrypted document outside the app. A successful restore validates the entire payload, shows counts, and replaces the existing records in one storage write after confirmation.
