# TOTP & Passkey Auth

[English](README.md) | [简体中文](README.zh-CN.md)

A reusable Agent Skill and Node.js reference package for integrating time-based one-time passwords (TOTP), WebAuthn passkeys, and account recovery into a web application.

The project is independent of any deployed application. Each integrating application uses its own user accounts, relying-party configuration, credential store, secret keys and session system. The package does not connect to anyone else's production database, and the examples and tests contain synthetic data only.

## Features

| Capability | Description |
| --- | --- |
| TOTP | Authenticator-app enrollment, Base32 seeds, standard six-digit SHA-1 / 30-second verification, clock-skew tolerance and replay-aware matching. |
| Passkeys | WebAuthn registration and signed assertion verification through a maintained library, including configurable RP ID, trusted origins and required user verification. |
| Credential management | Guidance for encrypted TOTP seeds, single-use challenges, credential replacement, revocation and server-enforced authentication gates. |
| Recovery | Random one-time recovery codes and account-bound keyed hashes, with guidance for atomic consumption and scoped recovery sessions. |
| Agent Skill | Self-contained instructions and implementation references that coding assistants can reuse across projects. |

## 1. Install the Agent Skill

For Codex, run the following from your target project's root:

```bash
git clone https://github.com/auraliushale-rgb/TOTP-Passkey-Auth.git
mkdir -p .agents/skills
cp -R TOTP-Passkey-Auth/totp-passkey-auth .agents/skills/
```

On Windows PowerShell:

```powershell
git clone https://github.com/auraliushale-rgb/TOTP-Passkey-Auth.git
New-Item -ItemType Directory -Force .agents/skills | Out-Null
Copy-Item -Recurse TOTP-Passkey-Auth/totp-passkey-auth .agents/skills/
```

For user-wide installation, copy the **inner** `totp-passkey-auth` directory (containing `SKILL.md`) into `~/.agents/skills/`. In Codex, invoke:

```text
$totp-passkey-auth
```

Example request: “Use the totp-passkey-auth skill to add authenticator-app verification and passkey login to this project. Reuse its existing account and session system.”

Other agents supporting the Agent Skills directory format can import the same folder according to their own installation instructions. The skill is a workflow for coding and review, not a remotely hosted identity provider.

## 2. Call the runtime from another application

Requirements: Node.js 22 or newer, npm, and a server-side execution environment.

```bash
npm install github:auraliushale-rgb/TOTP-Passkey-Auth
```

Alternatively, clone the repository and install it using `npm install /path/to/TOTP-Passkey-Auth`. For CommonJS, use `require('totp-passkey-auth/totp')`.

### TOTP enrollment and verification

```js
import totp from 'totp-passkey-auth/totp';

const seed = totp.generateSeed();
const uri = totp.otpAuthUri({
  seed,
  issuer: 'Example App',
  account: 'synthetic-user@example.test'
});

// Present the URI as a QR code only during authorized enrollment.
// Persist the seed encrypted with your own protected 32-byte key.
// After the user submits a six-digit code:
const result = totp.verifyTotp({
  seed,
  code: submittedCode,
  lastStep: storedLastStep ?? -1
});

// If valid, atomically advance last_step in your database
// before granting any additional authentication privileges.
```

Available helpers: `generateSeed`, `encodeBase32`, `decodeBase32`, `hotp`, `verifyTotp`, `otpAuthUri`, `encryptSeed`, `decryptSeed`, `generateRecoveryCodes` and `hashRecoveryCode`.

`encryptSeed(seed, key, context)` requires a dedicated 32-byte key and a stable credential context. `verifyTotp` returns `{ valid: true, step }` or `{ valid: false }`; it does not update state or create a session.

### WebAuthn passkeys

```js
import { createPasskeyAdapter } from 'totp-passkey-auth/passkey';

const passkeys = createPasskeyAdapter({
  rpID: 'example.test',
  rpName: 'Example App',
  origins: ['https://example.test']
});
```

The adapter exposes four asynchronous ceremony methods:

- `registrationOptions({ userHandle, userName, displayName })`
- `verifyRegistration(response, expectedChallenge)`
- `authenticationOptions(allowCredentials)`
- `verifyAuthentication(response, expectedChallenge, credential)`

Registration: authenticate the initiating user, generate options, persist a short-lived purpose-bound challenge, call the browser WebAuthn registration ceremony, consume the challenge atomically, verify the response, and store the credential's public key and metadata.

Authentication: generate and store a one-use challenge, obtain the browser assertion, retrieve the associated enabled credential, consume the challenge atomically, verify the assertion, update the credential counter and issue the appropriate session. Enforce any required additional factor before granting protected access.

Use the integrating application's own HTTPS RP ID and exact allowed origins; the example domain is only a placeholder. The user's private key and biometrics stay on the authenticator.

## 3. Security and integration boundaries

The reference modules verify cryptographic inputs. Your application is responsible for:

- Validated account identities and appropriate session/second-factor enforcement at protected APIs.
- Persistent, owner-scoped credential storage and server-only secret management.
- Atomic one-time challenge and recovery-code consumption, TOTP replay prevention, and concurrency-aware counters.
- Rate limiting, credential reset/revocation, secure notifications and recovery policies.
- HTTPS, explicit trusted origins, and testing against the actual browsers and authenticators used by your users.

Do not store real secrets in source control or log raw codes, seeds, or recovery tokens. These examples are not a turnkey authentication server and should be reviewed and tested before production use.

## 4. Repository structure

```text
totp-passkey-auth/
  SKILL.md
  agents/openai.yaml
  assets/
    totp.cjs
    totp.test.cjs
    passkey-adapter.mjs
    passkey-adapter.test.mjs
  references/
    totp.md
    passkeys.md
    lifecycle.md
    runtime.md
    verification.md
package.json
package-lock.json
README.md
README.zh-CN.md
```

See the [Skill](totp-passkey-auth/SKILL.md), [TOTP reference](totp-passkey-auth/references/totp.md), [WebAuthn reference](totp-passkey-auth/references/passkeys.md), [lifecycle and recovery](totp-passkey-auth/references/lifecycle.md), [runtime integration](totp-passkey-auth/references/runtime.md), and [verification checklist](totp-passkey-auth/references/verification.md).

## 5. Run tests

```bash
npm ci
npm test
```

The five included test cases cover RFC-derived TOTP values and time-window replay rejection, encryption and tamper detection, owner-bound recovery hashes, synthetic ES256 passkey registration and assertion (including failed challenge, origin and signature checks), and invalid RP configuration.

The tests use artificial credentials only. They do not certify a complete production integration or replace end-to-end tests for database transactions, accounts, sessions and real authenticators.

## Standards and dependencies

- [RFC 4226: HOTP](https://datatracker.ietf.org/doc/html/rfc4226)
- [RFC 6238: TOTP](https://datatracker.ietf.org/doc/html/rfc6238)
- [W3C Web Authentication](https://www.w3.org/TR/webauthn-3/)
- [SimpleWebAuthn](https://simplewebauthn.dev/docs/packages/server) — used for maintained WebAuthn verification.

## License

This project is available under the [MIT License](LICENSE). Third-party dependencies retain their respective licenses.
