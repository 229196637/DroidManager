# DroidManager

Factory CLI 的桌面管理工具，基于 Tauri 2.x + React + TypeScript 构建。

## 功能特性

- **Skills 管理** - 查看、创建、编辑、删除 Skills
- **Droids 管理** - 查看、创建、编辑、删除 Droids
- **Commands 管理** - 查看、创建、编辑、删除 Slash Commands
- **Hooks 管理** - 配置 Hook 触发器
- **Agents 管理** - 管理 AGENTS.md 文件
- **Models 管理** - BYOK (Bring Your Own Key) 自定义模型配置
- **AI 生成** - 通过 AI API 自动生成 Skills/Droids/Commands 配置
- **CLI 状态监控** - 检测已安装的 CLI 工具 (Factory CLI, Claude Code, OpenCode)
- **多语言支持** - 中文/英文界面切换

## 技术栈

- **前端**: React 18 + TypeScript + Vite + TailwindCSS + shadcn/ui
- **后端**: Rust + Tauri 2.x
- **状态管理**: TanStack Query (React Query)
- **国际化**: i18next

## 开发

```bash
# 安装依赖
npm install

# 启动开发环境
npm run tauri dev

# 构建生产版本
npm run tauri build
```

## 项目结构

```
src/
├── components/       # React 组件
│   ├── ui/          # shadcn/ui 基础组件
│   └── AiGenerateDialog.tsx  # AI 生成对话框
├── hooks/           # React Query hooks
├── lib/
│   ├── ai/          # AI API 客户端
│   ├── api/         # Tauri IPC 调用封装
│   └── query/       # React Query 配置
├── pages/           # 页面组件
├── i18n/            # 国际化配置
└── types/           # TypeScript 类型定义

src-tauri/
├── src/
│   ├── commands/    # Tauri 命令
│   ├── managers/    # 业务逻辑管理器
│   ├── models/      # 数据模型
│   └── services/    # 服务层
└── Cargo.toml
```

## 已知问题 / 待修复 Bug

### 🔴 高优先级

1. **API 代理服务兼容性问题**
   - 问题：使用 `provider: "anthropic"` 配置代理服务（如 duojie.games）时，部分端点格式不兼容
   - 现象：API 返回 HTML 错误页面而非 JSON
   - 临时解决方案：
     - 使用 `provider: "openai"` 或 `"generic-chat-completion-api"`
     - 确保 baseUrl 包含正确的路径前缀（如 `/v1`）
   - 状态：需要进一步优化 `client.ts` 的端点检测逻辑

### 🟡 中优先级

2. **模型列表缓存刷新**
   - 问题：在 Models 页面新增模型后，AiGenerateDialog 的模型列表可能不会立即更新
   - 状态：已添加 `invalidateQueries` 逻辑，待验证

3. **Rust 后端测试连接**
   - 问题：`model_manager.rs` 中的 `test_anthropic` 函数对代理服务的处理可能不完善
   - 状态：已添加代理服务检测逻辑，待验证

### 🟢 低优先级

4. **调试日志**
   - 当前 `client.ts` 包含调试日志（`console.log`），生产环境需要移除或条件化

## 配置说明

### AI 模型配置

在 `~/.factory/settings.json` 中配置自定义模型：

```json
{
  "customModels": [
    {
      "model": "glm-4.7",
      "baseUrl": "https://api.duojie.games/v1",
      "apiKey": "sk-xxx",
      "provider": "openai"
    }
  ]
}
```

**注意**：
- 代理服务通常使用 OpenAI 兼容格式，`provider` 应设为 `"openai"`
- `baseUrl` 需要包含正确的路径前缀（如 `/v1`）

## License

MIT
