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
  description: string;
  model: string;
  reasoningEffort: string;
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
  description: string;
  allowedTools: string[];
  argumentHint: string;
  body: string;
  scope: ConfigScope;
  dirPath: string;
  supportingFiles: string[];
}

// ============================================================
// SlashCommand
// ============================================================
export type CommandType = "prompt" | "tool";

export interface SlashCommand {
  name: string;
  filename: string;
  description: string;
  argumentHint: string;
  commandType: CommandType;
  body: string;
  scope: ConfigScope;
  filePath: string;
}

// ============================================================
// Hooks
// ============================================================
export type HookEventType =
  | "on-session-start"
  | "on-session-end"
  | "on-tool-start"
  | "on-tool-end"
  | "on-model-output"
  | "on-model-error"
  | "on-subagent-start"
  | "on-subagent-end"
  | "on-file-change";

export interface HookMatcher {
  toolName?: string;
  filePath?: string;
  errorType?: string;
}

export interface HookCommand {
  event: HookEventType;
  matcher: HookMatcher | null;
  command: string;
  description: string;
}

export interface HooksConfig {
  hooks: HookCommand[];
  scope: ConfigScope;
  filePath: string;
}

// ============================================================
// AgentsFile
// ============================================================
export interface AgentsFile {
  path: string;
  scope: ConfigScope;
  content: string;
  lastModified: string;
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
  id: string;
  index: number;
  displayName: string;
  baseUrl: string;
  apiKey: string;
  provider: Provider;
  maxOutputTokens: number;
  noImageSupport: boolean;
  supportsImages: boolean;
  extraArgs: Record<string, unknown>;
  extraHeaders: Record<string, string>;
}

// ============================================================
// Session Settings
// ============================================================
export type AutonomyMode = "full" | "semi" | "manual";
export type ReasoningEffort = "low" | "medium" | "high";

export interface SessionDefaultSettings {
  model: string;
  reasoningEffort: ReasoningEffort;
  autonomyMode: AutonomyMode;
  specModeReasoningEffort: ReasoningEffort;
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
