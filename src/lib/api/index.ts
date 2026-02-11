/**
 * Tauri API wrapper for type-safe IPC calls
 * Mirrors the structure of CC-Switch's lib/api
 */

import { invoke } from "@tauri-apps/api/core";
import type {
  ConfigScope,
  Droid,
  Skill,
  SlashCommand,
  HooksConfig,
  AgentsFile,
  CustomModel,
  Project,
  SessionDefaultSettings,
  TestResult,
} from "@/types";

// ============================================================
// Projects API
// ============================================================
export const projectsApi = {
  list: () => invoke<Project[]>("list_projects"),
  add: (path: string) => invoke<Project>("add_project", { path }),
  remove: (path: string) => invoke<void>("remove_project", { path }),
  scan: (workspacePath: string) => invoke<Project[]>("scan_workspace", { workspacePath }),
};

// ============================================================
// Droids API
// ============================================================
export const droidsApi = {
  list: (scope?: ConfigScope) => invoke<Droid[]>("list_droids", { scope }),
  get: (scope: ConfigScope, name: string) => invoke<Droid>("get_droid", { scope, name }),
  save: (droid: Droid) => invoke<void>("save_droid", { droid }),
  delete: (scope: ConfigScope, name: string) => invoke<void>("delete_droid", { scope, name }),
};

// ============================================================
// Skills API
// ============================================================
export const skillsApi = {
  list: (scope?: ConfigScope) => invoke<Skill[]>("list_skills", { scope }),
  get: (scope: ConfigScope, name: string) => invoke<Skill>("get_skill", { scope, name }),
  save: (skill: Skill) => invoke<void>("save_skill", { skill }),
  delete: (scope: ConfigScope, name: string) => invoke<void>("delete_skill", { scope, name }),
  listFiles: (scope: ConfigScope, skillName: string) => 
    invoke<string[]>("list_skill_files", { scope, skillName }),
  saveFile: (scope: ConfigScope, skillName: string, fileName: string, content: string) =>
    invoke<void>("save_skill_file", { scope, skillName, fileName, content }),
};

// ============================================================
// Commands API
// ============================================================
export const commandsApi = {
  list: (scope?: ConfigScope) => invoke<SlashCommand[]>("list_commands", { scope }),
  get: (scope: ConfigScope, name: string) => invoke<SlashCommand>("get_command", { scope, name }),
  save: (command: SlashCommand) => invoke<void>("save_command", { command }),
  delete: (scope: ConfigScope, name: string) => invoke<void>("delete_command", { scope, name }),
};

// ============================================================
// Hooks API
// ============================================================
export const hooksApi = {
  get: (scope: ConfigScope) => invoke<HooksConfig>("get_hooks", { scope }),
  save: (scope: ConfigScope, hooks: HooksConfig) => invoke<void>("save_hooks", { scope, hooks }),
  getDisabled: () => invoke<boolean>("get_hooks_disabled"),
  setDisabled: (disabled: boolean) => invoke<void>("set_hooks_disabled", { disabled }),
};

// ============================================================
// Agents API
// ============================================================
export const agentsApi = {
  list: () => invoke<AgentsFile[]>("list_agents_files"),
  getContent: (path: string) => invoke<string>("get_agents_content", { path }),
  saveContent: (path: string, content: string) => invoke<void>("save_agents_content", { path, content }),
};

// ============================================================
// Models API
// ============================================================
export const modelsApi = {
  list: () => invoke<CustomModel[]>("list_models"),
  /** Get models from droid's global settings (read-only, for AI generation) */
  getDroidModels: () => invoke<CustomModel[]>("get_droid_models"),
  save: (model: CustomModel) => invoke<void>("save_model", { model }),
  delete: (index: number) => invoke<void>("delete_model", { index }),
  testConnection: (model: CustomModel) => invoke<TestResult>("test_model_connection", { model }),
  getDefaults: () => invoke<SessionDefaultSettings>("get_default_model_settings"),
  saveDefaults: (settings: SessionDefaultSettings) => 
    invoke<void>("save_default_model_settings", { settings }),
};

// ============================================================
// Settings API
// ============================================================
export interface Settings {
  hooksDisabled?: boolean;
  [key: string]: unknown;
}

export const settingsApi = {
  get: () => invoke<Settings>("get_settings"),
  save: (settings: Settings) => invoke<void>("save_settings", { settings }),
};

// ============================================================
// Scanner API
// ============================================================
export interface ScanResult {
  skillsFound: number;
  droidsFound: number;
  sourcesScanned: string[];
  errors: string[];
}

export interface CachedSkill {
  id: string;
  name: string;
  description?: string;
  source: string;
  scopeType: string;
  scopePath?: string;
  dirPath: string;
  contentHash: string;
  lastScanned: string;
}

export interface CachedDroid {
  id: string;
  name: string;
  description?: string;
  model: string;
  source: string;
  scopeType: string;
  scopePath?: string;
  filePath: string;
  contentHash: string;
  lastScanned: string;
}

export const scannerApi = {
  scanAll: () => invoke<ScanResult>("scan_all_configs"),
  scanProject: (projectPath: string) => invoke<ScanResult>("scan_project_configs", { projectPath }),
  getCachedSkills: () => invoke<CachedSkill[]>("get_cached_skills"),
  getCachedDroids: () => invoke<CachedDroid[]>("get_cached_droids"),
  getCachedSkillsBySource: (source: string) => invoke<CachedSkill[]>("get_cached_skills_by_source", { source }),
  getCachedDroidsBySource: (source: string) => invoke<CachedDroid[]>("get_cached_droids_by_source", { source }),
};

// ============================================================
// Converter API (Multi-CLI Integration)
// ============================================================
export type CliTool = "factory" | "claude" | "opencode";

export interface ConversionResult {
  success: boolean;
  sourcePath: string;
  targetPath: string;
  message: string;
}

export const converterApi = {
  /** Export a single skill to another CLI tool */
  exportSkill: (skillName: string, source: CliTool, target: CliTool) =>
    invoke<ConversionResult>("export_skill", { skillName, source, target }),
  
  /** Export a single droid to another CLI tool */
  exportDroid: (droidName: string, source: CliTool, target: CliTool) =>
    invoke<ConversionResult>("export_droid", { droidName, source, target }),
  
  /** Batch export all skills from one source to another */
  batchExportSkills: (source: CliTool, target: CliTool) =>
    invoke<ConversionResult[]>("batch_export_all_skills", { source, target }),
  
  /** Batch export all droids from one source to another */
  batchExportDroids: (source: CliTool, target: CliTool) =>
    invoke<ConversionResult[]>("batch_export_all_droids", { source, target }),
  
  /** Get list of available CLI tools (based on existing directories) */
  getAvailableTools: () => invoke<string[]>("get_available_cli_tools"),
};

// ============================================================
// Installer API (CLI Download & Installation)
// ============================================================
export interface CliToolInfo {
  name: string;
  installed: boolean;
  version?: string;
  path?: string;
}

export interface SystemInfo {
  os: string;
  arch: string;
  availablePackageManagers: string[];
  recommendedPackageManager?: string;
  cliTools: CliToolInfo[];
}

export const installerApi = {
  /** Get system information including available package managers */
  getSystemInfo: () => invoke<SystemInfo>("get_installer_system_info"),
  
  /** Check which CLI tools are installed */
  checkCliTools: () => invoke<CliToolInfo[]>("check_installed_cli_tools"),
  
  /** Get list of available package managers */
  getPackageManagers: () => invoke<string[]>("get_available_package_managers"),
  
  /** Install Factory CLI using specified package manager */
  installCli: (packageManager: string) => invoke<string>("install_factory_cli", { packageManager }),
  
  /** Update Factory CLI using specified package manager */
  updateCli: (packageManager: string) => invoke<string>("update_factory_cli", { packageManager }),
};

// ============================================================
// Similarity API (RAG-like duplicate detection)
// ============================================================
export interface SimilarityResult {
  id: string;
  name: string;
  source: string;
  score: number;
  matchType: string;
}

export const similarityApi = {
  /** Find similar skills to a given skill */
  findSimilarSkills: (name: string, description: string, content: string, threshold?: number) =>
    invoke<SimilarityResult[]>("find_similar_skills", { name, description, content, threshold }),
  
  /** Find similar droids to a given droid */
  findSimilarDroids: (name: string, description: string, content: string, threshold?: number) =>
    invoke<SimilarityResult[]>("find_similar_droids", { name, description, content, threshold }),
  
  /** Check if a skill name conflicts with existing skills */
  checkSkillNameConflicts: (name: string, threshold?: number) =>
    invoke<[string, number][]>("check_skill_name_conflicts", { name, threshold }),
  
  /** Check if a droid name conflicts with existing droids */
  checkDroidNameConflicts: (name: string, threshold?: number) =>
    invoke<[string, number][]>("check_droid_name_conflicts", { name, threshold }),
};
