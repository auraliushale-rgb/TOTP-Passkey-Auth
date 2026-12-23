# Verification checklist

Run isolated development/synthetic tests. Do not use real accounts or secrets. A Skill cannot guarantee security; review integration and current dependency versions before production release.

## TOTP
- RFC 6238 known input/expected output, leading zero, invalid digits, expired/too-far windows.
- Valid code once; same and older steps rejected. Simultaneous valid submissions must produce one successful compare-and-set.
- Fresh seed and fresh IV; correct encryption context decrypts; altered ciphertext/tag/context and wrong key fail closed.
- Registration expiry, wrong user/session, wrong-purpose email code, repeat enrollment confirmation; active credential survives failed replacement.
- Rate limiter works under actual failures and concurrency; no bypass on store unavailable.

## Passkey
- Registration and assertion on real browser+authenticator or virtual synthetic authenticator, including ES256 and any other enabled algorithms.
- Wrong challenge, origin, RP ID, user handle, credential ID, clientData type, missing UV/UP, tampered signature, disabled/revoked keys each fail.
- Expired/purpose-mismatched/replayed challenge and two concurrent submissions cannot issue two proofs.
- Counters: zero accepted where the authenticator reports zero; positive regressions follow configured risk policy; updates cannot lose races.
- Login does not pass required TOTP gate prematurely. Admin and user RP/origin settings are tested separately.
- Access via every protected API tested, not only UI. Account A cannot mutate account B's credentials.

## Recovery
- One-time recovery codes consumed atomically; expiry, incorrect account and rate limit cases; failed reset doesn't remove the only working authenticator.
- Recovery scope cannot access protected data until required reset/proof completed. Old codes revoked after rotation, and previous session proofs rejected according to policy.
- No seeds, full recovery codes, keys or sensitive tokens appear in logs, analytics, frontend storage, API lists or error messages.

## Included reference tests
From the skill directory:
`node --test assets/totp.test.cjs`
`npm install @simplewebauthn/server@14.2.1` in an isolated test project, copy both passkey-adapter*.mjs files into that project, then run `node --test passkey-adapter.test.mjs`. This synthetic ES256 test verifies registration, valid assertion, wrong challenge, wrong origin and tampered signature. It does not replace database concurrency or real-browser testing.
