# TOTP 与通行密钥认证

简体中文 · [English](README.en.md)

为网站提供动态验证器与通行密钥认证的设计与实现参考，涵盖基于时间的一次性密码（TOTP）、WebAuthn 注册与登录、恢复码及验证模块。既可以作为编程助手的 Skill 使用，也可以直接将 Node.js 模块接入应用。

本项目独立于任何已部署应用。接入者使用各自的用户账户、依赖方配置、凭证存储、密钥和会话系统。程序包不会连接其他人的生产数据库，示例和测试只包含合成数据。

## 功能

| 功能 | 说明 |
| --- | --- |
| TOTP | 动态验证器绑定、Base32 种子、标准六位 SHA-1 / 30 秒校验、时钟偏差容错及防重放时间步匹配。 |
| 通行密钥 | 通过维护中的库实现 WebAuthn 注册及签名断言验证，支持配置 RP ID、受信任来源及强制用户验证。 |
| 凭证管理 | 加密 TOTP 种子、一次性挑战、凭证更换及撤销、服务端强制认证的实施指南。 |
| 账户恢复 | 随机一次性恢复码及账户绑定的密钥哈希，并提供原子消费与限定用途恢复会话的指南。 |
| Agent Skill | 自包含的指令和实现参考，可供编程助手跨项目复用。 |

## 1. 安装 Agent Skill

使用 Codex 时，在目标项目根目录运行：

```bash
git clone https://github.com/auraliushale-rgb/TOTP-Passkey-Auth.git
mkdir -p .agents/skills
cp -R TOTP-Passkey-Auth/totp-passkey-auth .agents/skills/
```

Windows PowerShell：

```powershell
git clone https://github.com/auraliushale-rgb/TOTP-Passkey-Auth.git
New-Item -ItemType Directory -Force .agents/skills | Out-Null
Copy-Item -Recurse TOTP-Passkey-Auth/totp-passkey-auth .agents/skills/
```

若希望在所有项目中使用，请将**内层**包含 `SKILL.md` 的 `totp-passkey-auth` 文件夹复制到 `~/.agents/skills/`。在 Codex 中调用：

```text
$totp-passkey-auth
```

示例指令：“使用 totp-passkey-auth Skill 为当前项目添加动态验证器验证和通行密钥登录，复用已有的账户与会话系统。”

其他支持 Agent Skills 目录格式的助手可以按自身安装说明导入同一文件夹。Skill 是编程与代码审查工作流，并非远程托管的身份服务。

## 2. 从其他应用直接调用模块

环境要求：Node.js 22 或以上、npm 及服务端运行环境。

```bash
npm install github:auraliushale-rgb/TOTP-Passkey-Auth
```

也可以克隆仓库，然后使用 `npm install /path/to/TOTP-Passkey-Auth` 安装。CommonJS 使用 `require('totp-passkey-auth/totp')`。

### 动态验证器绑定与校验

```js
import totp from 'totp-passkey-auth/totp';

const seed = totp.generateSeed();
const uri = totp.otpAuthUri({
  seed,
  issuer: 'Example App',
  account: 'synthetic-user@example.test'
});

// 仅在经过授权的绑定流程中将 URI 展示为二维码。
// 使用自己的受保护 32 字节密钥加密种子后保存。
// 用户提交六位验证码后：
const result = totp.verifyTotp({
  seed,
  code: submittedCode,
  lastStep: storedLastStep ?? -1
});

// 验证成功后，先在数据库中原子更新 last_step，
// 再授予相应认证权限。
```

可用方法：`generateSeed`、`encodeBase32`、`decodeBase32`、`hotp`、`verifyTotp`、`otpAuthUri`、`encryptSeed`、`decryptSeed`、`generateRecoveryCodes` 和 `hashRecoveryCode`。

`encryptSeed(seed, key, context)` 需专用的 32 字节密钥以及稳定的凭证上下文。`verifyTotp` 返回 `{ valid: true, step }` 或 `{ valid: false }`，不更新状态或创建会话。

### WebAuthn 通行密钥

```js
import { createPasskeyAdapter } from 'totp-passkey-auth/passkey';

const passkeys = createPasskeyAdapter({
  rpID: 'example.test',
  rpName: 'Example App',
  origins: ['https://example.test']
});
```

适配器提供四个异步验证流程方法：

- `registrationOptions({ userHandle, userName, displayName })`
- `verifyRegistration(response, expectedChallenge)`
- `authenticationOptions(allowCredentials)`
- `verifyAuthentication(response, expectedChallenge, credential)`

注册：认证发起操作的用户，生成选项，保存短时且绑定用途的挑战，调用浏览器 WebAuthn 注册流程，原子消费挑战，验证响应，并存储凭证公钥及元数据。

登录：生成并保存一次性挑战，获取浏览器断言，检索关联的已启用凭证，原子消费挑战，验证断言，更新凭证计数器并签发适当会话。访问受保护内容前仍应完成任何必需的附加验证。

请使用接入应用自己的 HTTPS RP ID 和精确的受信任来源；示例域名仅为占位符。用户的私钥和生物识别信息始终留在认证器上。

## 3. 安全及集成边界

参考模块负责密码学输入验证。接入应用负责：

- 验证账户身份，并在受保护的 API 上实施会话及必要的第二因素认证。
- 持久化且按账户隔离的凭证存储，以及仅服务端可访问的密钥管理。
- 原子消费一次性挑战和恢复码、防止 TOTP 重放及并发安全的计数器更新。
- 请求限流、凭证重置及撤销、安全通知和账户恢复策略。
- HTTPS、明确的可信来源，以及真实浏览器及认证器测试。

不得将真实密钥提交到源码仓库，也不得记录原始验证码、种子或恢复令牌。这些示例不是开箱即用的完整认证服务器，生产使用前应进行审查与测试。

## 4. 仓库结构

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
README.en.md
README.zh-CN.md
```

详见 [Skill](totp-passkey-auth/SKILL.md)、[TOTP 参考](totp-passkey-auth/references/totp.md)、[WebAuthn 参考](totp-passkey-auth/references/passkeys.md)、[生命周期与恢复](totp-passkey-auth/references/lifecycle.md)、[运行时集成](totp-passkey-auth/references/runtime.md) 及[验证清单](totp-passkey-auth/references/verification.md)。

## 5. 运行测试

```bash
npm ci
npm test
```

内置五项测试覆盖 RFC 标准派生的 TOTP 值及时间步重放拒绝、加密及篡改检测、账户绑定的恢复码哈希、合成 ES256 通行密钥注册及断言（含错误挑战、来源和签名验证），以及无效 RP 配置。

测试仅使用人工生成的凭证，不代表完整生产集成已经通过认证，也不能替代数据库事务、账户、会话及真实认证器的端到端测试。

## 标准与依赖

- [RFC 4226：HOTP](https://datatracker.ietf.org/doc/html/rfc4226)
- [RFC 6238：TOTP](https://datatracker.ietf.org/doc/html/rfc6238)
- [W3C Web Authentication](https://www.w3.org/TR/webauthn-3/)
- [SimpleWebAuthn](https://simplewebauthn.dev/docs/packages/server)：用于维护中的 WebAuthn 验证库。

## 许可证

本项目采用 [MIT 许可证](LICENSE)。第三方依赖仍适用其各自的许可证。
