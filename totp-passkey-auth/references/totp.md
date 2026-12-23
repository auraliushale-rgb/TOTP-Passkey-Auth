# Authenticator app (TOTP)

## Enrollment pattern

A verified, signed-in user requests a purpose-bound email verification code for enrollment. The server generates a 160-bit random seed, returns the setup QR/manual seed over HTTPS, and stores only the encrypted pending seed. The pending setup is tied to the current session and expires after 15 minutes as a configurable default. The user scans the QR, enters the current 6-digit code, and the server verifies it before activation. Resetting replaces the old authenticator; generate fresh recovery codes and notify the account owner.

## Implementation

- RFC 4226 HOTP: HMAC-SHA1 of an 8-byte, big-endian counter, dynamic truncation, modulo 1,000,000, padded to six digits. RFC 6238 uses counter = floor(unix_seconds / 30).
- Use a cryptographically random unique 20-byte seed. Base32 encode it; generate an `otpauth://totp/` URI with an encoded issuer/account label, `algorithm=SHA1&digits=6&period=30`. A QR image is only a visual representation of that URI. Avoid third-party QR generators for secrets.
- Compare codes as fixed-length strings with constant-time equality, including leading zeroes. Accommodate clock skew conservatively (the included helper supports ±1 step). Reject any matching step at or below the credential's last accepted step. Check format and rate limits before verification.
- Encrypt the seed with AES-256-GCM; use a fresh 12-byte IV and 16-byte authentication tag per encryption. Use a dedicated, externally provisioned 32-byte key and a versioned envelope. Bind ciphertext to the credential/owner context with authenticated additional data. Keep key versions and migrate safely; do not derive from a public or shared service credential.
- The helper returns a matched step, not an authenticated session. Persist it using a conditional update on the same credential/owner with last_step < matched_step (or null), and check that exactly one row was affected. If the update loses a race, reject/retry with a new code. For a JSON credential list use an optimistic version or transaction across all affected state.
- Activate a pending setup only after a matching code, verified session/purpose and expiry. In one transaction, consume pending setup, replace or append according to policy, store last_step and rotate recovery codes. Require fresh verification to disable or replace factors; preserve current valid factor if replacement fails.
- The existing application's session middleware must require a server-side proof after primary login if TOTP is enabled. Record proof against user + exact session + security revision.

Use `assets/totp.cjs` to prototype; run `node --test assets/totp.test.cjs` from the skill folder. Tests use RFC-derived examples and synthetic seeds.

Standards: https://datatracker.ietf.org/doc/html/rfc6238 and https://datatracker.ietf.org/doc/html/rfc4226
