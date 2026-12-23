---
name: totp-passkey-auth
description: Implement, adapt, or review authenticator-app TOTP, WebAuthn passkeys, recovery codes, and server-enforced authentication gates in a web application. Use for adding or changing these authentication methods, not for bypassing login.
---

# TOTP and Passkey Authentication

Implement authentication entirely within the target application using its own accounts, credentials, data and server configuration. The skill is self-contained; it does not need to contact or reference any separate production project.

## Choose the flow

- Authenticator apps (Google Authenticator, Microsoft Authenticator, etc.): read [TOTP](references/totp.md). The portable Node.js helper in [assets/totp.cjs](assets/totp.cjs) implements Base32 seeds, standard 6-digit SHA-1 TOTP, time-window verification, authenticated encryption and one-time recovery-code hashing. Use the application's existing reviewed OTP library if it has one.
- Passkeys: read [WebAuthn](references/passkeys.md). Prefer a maintained standards-compliant browser/server library. Do not implement a bespoke CBOR/COSE parser when a maintained standards-compliant library is available. [assets/passkey-adapter.mjs](assets/passkey-adapter.mjs) illustrates a portable server adapter.
- Both methods, account recovery or disabling/replacing credentials: read [lifecycle](references/lifecycle.md). First-factor success must not bypass any required second-factor gate.
- Implementation and acceptance: read [verification checklist](references/verification.md). Run tests in an isolated development environment with synthetic identities and generated credentials.

## Integration invariants

1. Discover how the target app authenticates sessions and performs server-side authorization. Enforce required factors on every protected API, not merely the UI. Obtain user identity from verified session claims, never a submitted user ID.
2. Keep TOTP seeds encrypted, challenge/recovery secrets server-side, passkey private keys on authenticators, and all credential-changing endpoints authenticated and appropriately reverified. Never log raw codes, seeds, credential challenges, or tokens.
3. Apply a short expiry, purpose and actor binding, and atomic single-use consumption to challenges and recovery codes. For TOTP, atomically advance the stored accepted time step before granting access. Use transactions for credential replacement and recovery-code rotation.
4. Implement rate limits, safe generic errors, revocation/session invalidation, and audit events. Preserve existing stronger security policies and test concurrency, replay, and authorization failures.
5. Do not silently deploy, modify real credentials, or enable a new factor for existing users. Stage migration and test recovery first.

The portable code is a reference, not a standalone identity provider. Adapt to the target application's session and persistence infrastructure. Use the [runtime integration guide](references/runtime.md) when another application needs to call the supplied helpers directly.
