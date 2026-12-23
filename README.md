# TOTP & Passkey Auth

A standalone, reusable Agent Skill and Node.js authentication reference package for authenticator-app codes (TOTP), WebAuthn passkeys, and secure recovery flows. It uses only the integrating application's own identities, credentials, session system and application configuration.

## Install and invoke the Skill

Clone the repository, then copy the entire `totp-passkey-auth/` folder into a Codex project's `.agents/skills/` (or `~/.agents/skills/` for user-wide installation).

```bash
git clone https://github.com/auraliushale-rgb/TOTP-Passkey-Auth.git
mkdir -p .agents/skills
cp -R TOTP-Passkey-Auth/totp-passkey-auth .agents/skills/
``` Invoke `$totp-passkey-auth` and ask Codex to integrate your authentication flows. Other Agent Skills-compatible assistants can import the same directory according to their installation workflow.

## Call from an application

From your own application, install directly from GitHub:

```bash
npm install github:auraliushale-rgb/TOTP-Passkey-Auth
```

Or install a local clone with `npm install /absolute/path/to/downloaded-repository`. Then import the runtime helpers:

```js
import { createPasskeyAdapter } from 'totp-passkey-auth/passkey';
import totp from 'totp-passkey-auth/totp';
```

For CommonJS: `const totp = require('totp-passkey-auth/totp');`

The modules provide cryptographic verification and registration/authentication options. Your app provides its own session authentication, per-user credential persistence, transactional replay prevention, recovery/rotation and rate limiting. See [runtime integration](totp-passkey-auth/references/runtime.md) and [SKILL.md](totp-passkey-auth/SKILL.md).

Test with `npm install` and `npm test`. The tests use synthetic credentials only.
