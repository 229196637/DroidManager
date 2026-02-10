// ============================================================
// ConfigScope
// ============================================================
export type ConfigScope =
  | { type: "global" }
  | { type: "project"; path: string };

// ============================================================
// ToolsConfig
// ============================================================
export type ToolsConfig =
  | { type: "all" }
  | { type: "category"; value: string }
  | { type: "explicit"; value: string[] };

// ============================================================
// Droid
// ============================================================
export interface Droid {
  name: string;
  description?: string;
  model: string;
  reasoningEffort?: string;
  tools: ToolsConfig;
  body: string;
  scope: ConfigScope;
  filePath: string;
}

// ============================================================
// Skill
// ============================================================
export interface Skill {
  name: string;
  description?: string;
  allowedTools?: string[];
  argumentHint?: string;
  body: string;
  scope: ConfigScope;
  dirPath: string;
  supportingFiles: string[];
}

// ============================================================
// SlashCommand
// ============================================================
export type CommandType = "markdown" | "executable";

export interface SlashCommand {
  name: string;
  filename: string;
  description?: string;
  argumentHint?: string;
  commandType: CommandType;
  body: string;
  scope: ConfigScope;
  filePath: string;
}

// ============================================================
// Hooks
// ============================================================
export type HookEventName =
  | "PreToolUse"
  | "PostToolUse"
  | "Notification"
  | "UserPromptSubmit"
  | "Stop"
  | "SubagentStop"
  | "PreCompact"
  | "SessionStart"
  | "SessionEnd";

export interface HookCommand {
  type: string;
  command: string;
  timeout?: number;
}

export interface HookMatcher {
  matcher?: string;
  hooks: HookCommand[];
}

export interface HooksConfig {
  PreToolUse?: HookMatcher[];
  PostToolUse?: HookMatcher[];
  Notification?: HookMatcher[];
  UserPromptSubmit?: HookMatcher[];
  Stop?: HookMatcher[];
  SubagentStop?: HookMatcher[];
  PreCompact?: HookMatcher[];
  SessionStart?: HookMatcher[];
  SessionEnd?: HookMatcher[];
}

export const HOOK_EVENT_NAMES: HookEventName[] = [
  "PreToolUse",
  "PostToolUse",
  "Notification",
  "UserPromptSubmit",
  "Stop",
  "SubagentStop",
  "PreCompact",
  "SessionStart",
  "SessionEnd",
];

// ============================================================
// AgentsFile
// ============================================================
export interface AgentsFile {
  path: string;
  scope: ConfigScope;
  content: string;
  lastModified?: string;
}

// ============================================================
// Models & Providers
// ============================================================
export type Provider =
  | "anthropic"
  | "openai"
  | "generic-chat-completion-api";

export interface CustomModel {
  model: string;
  id?: string;
  index?: number;
  displayName?: string;
  baseUrl: string;
  apiKey: string;
  provider: Provider;
  maxOutputTokens?: number;
  noImageSupport?: boolean;
  supportsImages?: boolean;
  extraArgs?: Record<string, unknown>;
  extraHeaders?: Record<string, string>;
}

// ============================================================
// Test Result (for model connection testing)
// ============================================================
export interface TestResult {
  success: boolean;
  message: string;
  latencyMs?: number;
}

// ============================================================
// Session Settings
// ============================================================
export interface SessionDefaultSettings {
  model?: string;
  reasoningEffort?: string;
  autonomyMode?: string;
  specModeReasoningEffort?: string;
}

// ============================================================
// Project
// ============================================================
export interface Project {
  path: string;
  name: string;
  hasFactoryDir: boolean;
  hasAgentsMd: boolean;
  droidCount: number;
  skillCount: number;
  commandCount: number;
}

// ============================================================
// Dashboard
// ============================================================
export interface DashboardStats {
  globalDroids: number;
  globalSkills: number;
  globalCommands: number;
  globalHooksCount: number;
  modelsCount: number;
  projects: Project[];
}
