# Session gates, recovery and database lifecycle

## Logical entities (adapt to existing identity store)

- authenticator: owner, ID, encrypted TOTP seed, last accepted step, enabled state, created/revoked time, revision;
- pending enrollment: owner, exact verified session, purpose, encrypted pending seed, expiration, consumed state;
- passkey: owner, unique credential ID, public key, sign counter, transports, backup flags when supported, enabled/revoked state;
- challenge: secure random ID/value, purpose, optionally owner, session/RP context as appropriate, expiration and consumed time;
- recovery code: owner, keyed digest, creation/used time and group/version;
- session proof: verified subject, exact session ID, factor status and credential/security revision;
- audit: actor, action, target credential ID, result, time and non-sensitive reason.

Make auth tables inaccessible to ordinary client writes; only verified backend operations may read/update credentials and proofs. Use RLS, service access restricted to backends, and explicit owner restrictions. Never use a client-controlled flag or session ID without first verifying its authenticated claims.

## Recovery

This design defaults to eight 16-character randomly generated offline codes, displayed/downloadable once, with HMAC-SHA256 digests bound to the account. In a new implementation use dedicated recovery keys and domain separation; do not store plaintext codes. Normalize case and separators strictly and consume the digest atomically where used_at is null, after rate limiting.

A successful recovery code may issue a narrowly scoped, short-lived recovery session instead of granting unrestricted access. Bind it to the account and recovery purpose; store only a digest of a random reset token, enforce expiry and one-time use. Allow setup of the replacement method, then invalidate old credentials and recovery codes, record a new verified session, and notify the account owner. Do not grant access merely because the recovery dialog was opened.

Use one transaction for replacement/rotation, preserve a working factor if an operation fails, and invalidate existing session proofs on factor changes where policy requires. A fresh login must always satisfy the current factor policy. An administrator's enrollment and authentication policy should be distinct from that of ordinary users; Apply passkey plus TOTP and restricted enrollment if the target admin policy requires both.

## UI & notices

Show QR and manual seed only during the authorized setup; don't persist them in browser storage. Use accessible OTP input, explicit WebAuthn support/errors, user-initiated passkey ceremonies, recovery code display once, and short actionable error states. Send security notifications on binding, reset, removal and disable, never send the actual seed or recovery codes by email. A current target session policy, not the existence of a button, decides whether a user is fully authenticated.
