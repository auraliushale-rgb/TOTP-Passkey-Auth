# Direct application integration

The included JavaScript modules are portable server-side runtime building blocks, not a remote authentication service. Each application supplies its own accounts, sessions, secure storage and secret keys. Import the module from the skill folder or install the accompanying repository as a local Node.js package.

```js
// CommonJS, server only
const { generateSeed, otpAuthUri, encryptSeed, decryptSeed, verifyTotp } =
  require('totp-passkey-auth/totp');
```

Generate the seed and QR URI only in authorized enrollment; pass your own dedicated 32-byte encryption key and credential context into encryptSeed/decryptSeed. Verify the input with the decrypted seed. Commit the accepted step atomically before issuing a proof or session. The code cannot verify a login without the target application's stored seed and state.

```js
// ESM, server only
import {createPasskeyAdapter} from 'totp-passkey-auth/passkey';
const passkeys = createPasskeyAdapter({
  rpID: 'example.test', rpName: 'Example', origins: ['https://example.test']
});
```

Use `registrationOptions` and `authenticationOptions` to generate ceremonies. Store expected challenges in your own database, then call verification methods with a server-claimed one-use challenge. Bind results to the target account and persist credentials and counters in your own transaction. Use the target app's normal browser WebAuthn API or maintained browser helper. The private key stays on the user's authenticator.

See the corresponding skill reference for complete request sequencing and session gates. This package neither accesses another project's database nor contains any production credentials or endpoint. It is not a drop-in session server.
