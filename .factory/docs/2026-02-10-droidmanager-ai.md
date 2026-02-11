## 修复计划

### 问题 1: dashboard.droidsScopeDesc 翻译缺失
**文件**: `src/i18n/locales/en.json` 和 `src/i18n/locales/zh.json`

添加缺失的翻译键：
- **en.json**: `"droidsScopeDesc": "{{global}} global, {{project}} project"`
- **zh.json**: `"droidsScopeDesc": "{{global}} 个全局, {{project}} 个项目"`

### 问题 2: start-dev.bat 脚本问题
已修复（改为 `npx tauri dev`），但如果仍有问题需要进一步检查。

### 问题 3: 创建技能报错 "Unexpected token '<', "<!doctype "... is not valid JSON"
这个错误表明 AI API 返回了 HTML 页面而不是 JSON，通常原因：
1. API Base URL 配置错误（指向了网页而非 API 端点）
2. API Key 无效导致返回错误页面
3. 网络代理问题

需要检查 `src/services/ai.ts` 中的 API 调用逻辑。

---

**确认后我将执行这些修复。**