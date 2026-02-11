## 修复 `https://api.duojie.games/chat/completions` API 问题

### 问题分析

用户使用 `provider: "anthropic"` + `baseUrl: "https://api.duojie.games"` 时，前端 `client.ts` 会尝试使用 Anthropic 原生格式（`/messages` 端点），但 duojie.games 是代理服务，只支持 OpenAI 兼容的 `/chat/completions` 端点，导致返回 HTML 错误页面。

### 修复方案

**方案 A：增强 `client.ts` 的智能检测（推荐）**

1. 在 `client.ts` 中已有 `isOfficialApi()` 函数，检测 baseUrl 是否为官方 API
2. **问题**：当前代码只对 Anthropic provider 做检测，OpenAI/Generic provider 没有检测逻辑
3. **修复**：确保所有非官方 API 都使用 OpenAI 兼容格式

**具体修改** (`src/lib/ai/client.ts`):
- 确认 `isOfficialApi()` 函数正确识别官方 API 域名
- 在 `chatCompletion()` 函数中，**所有非官方 API**（包括 Anthropic provider）都使用 OpenAI 兼容格式
- 只有官方 `api.anthropic.com` 才使用原生 `/messages` 格式

**方案 B：用户手动配置**

将 provider 改为 `"generic-chat-completion-api"`，这样代码会强制使用 OpenAI 格式。

### 推荐执行方案 A

修改 `src/lib/ai/client.ts`，确保：
1. `provider: "anthropic"` + 非 baseUrl → 使用 OpenAI 格式
2. `provider: "anthropic"` + `api.anthropic.com` → 使用 Anthropic 原生格式
3. 测试验证 duojie.games 能正常工作