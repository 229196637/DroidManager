## 问题分析

当前 `client.ts` 的问题：
- 当 `provider === 'anthropic'` 时，代码发送请求到 `/messages` 端点，使用 Anthropic 原生格式
- 但用户使用的是 newapi 代理服务（`https://api.duojie.games`），它期望所有请求都使用 **OpenAI 兼容格式**（`/v1/chat/completions`）
- 结果：请求发送到 `https://api.duojie.games/messages`，返回 HTML 错误页面

## 修复方案

### 核心思路
newapi 等代理服务的特点是：**无论后端是什么模型，前端都统一使用 OpenAI 格式**。因此需要：

1. **新增 `generic-chat-completion-api` provider 的正确处理** - 始终使用 OpenAI 格式
2. **修改 `anthropic` provider 的逻辑** - 仅当 Base URL 是官方 API 时才使用原生格式
3. **智能检测代理服务** - 如果 Base URL 不是官方 API，自动使用 OpenAI 兼容格式

### 代码修改 (`src/lib/ai/client.ts`)

```typescript
// 检测是否为官方 API
function isOfficialApi(provider: AIProvider, baseUrl: string): boolean {
  const officialUrls: Record<AIProvider, string[]> = {
    anthropic: ['api.anthropic.com'],
    openai: ['api.openai.com'],
    generic: [],
  };
  return officialUrls[provider]?.some(url => baseUrl.includes(url)) ?? false;
}

// 在 chatCompletion 函数中：
// - 如果是官方 Anthropic API → 使用原生 /messages 格式
// - 如果是代理服务（非官方 URL）→ 统一使用 OpenAI /chat/completions 格式
```

### 修改点

1. **`chatCompletion` 函数**：
   - 添加官方 API 检测逻辑
   - 非官方 API 时，强制使用 OpenAI 格式
   - 保留对官方 Anthropic API 的原生支持

2. **URL 构建逻辑**：
   - 代理服务：`{baseUrl}/v1/chat/completions` 或 `{baseUrl}/chat/completions`
   - 官方 Anthropic：`{baseUrl}/messages`

3. **请求体格式**：
   - 代理服务：OpenAI 格式 `{ model, messages, ... }`
   - 官方 Anthropic：原生格式 `{ model, system, messages, ... }`

### 测试计划

修改完成后，使用 ModelsPage 的"测试连接"功能验证：
- 代理服务（如 `https://api.duojie.games`）能正常工作
- 官方 API（如 `https://api.anthropic.com/v1`）仍然正常