// Projects
export { useProjects, useAddProject, useRemoveProject, useScanWorkspace } from "./useProjects";

// Droids
export { useDroids, useDroid, useSaveDroid, useDeleteDroid } from "./useDroids";

// Skills
export {
  useSkills,
  useSkill,
  useSkillFiles,
  useSaveSkill,
  useDeleteSkill,
  useSaveSkillFile,
} from "./useSkills";

// Commands
export { useCommands, useCommand, useSaveCommand, useDeleteCommand } from "./useCommands";

// Hooks
export { useHooks, useHooksDisabled, useSaveHooks, useSetHooksDisabled } from "./useHooks";

// Agents
export { useAgentsFiles, useAgentsContent, useSaveAgentsContent } from "./useAgents";

// Models
export {
  useModels,
  useDroidModels,
  useModelDefaults,
  useSaveModel,
  useDeleteModel,
  useTestModelConnection,
  useSaveModelDefaults,
} from "./useModels";

// Settings
export { useSettings, useSaveSettings } from "./useSettings";

// Scanner (unified skill/droid scanning from all sources)
export {
  useCachedSkills,
  useCachedDroids,
  useCachedSkillsBySource,
  useCachedDroidsBySource,
  useScanAll,
  useScanProject,
  type CachedSkill,
  type CachedDroid,
  type ScanResult,
} from "./useScanner";

// Converter (multi-CLI integration)
export {
  useAvailableCliTools,
  useExportSkill,
  useExportDroid,
  useBatchExportSkills,
  useBatchExportDroids,
} from "./useConverter";

// Installer (CLI download & installation)
export {
  useSystemInfo,
  useCliTools,
  usePackageManagers,
  useInstallCli,
  useUpdateCli,
} from "./useInstaller";

// Similarity (RAG-like duplicate detection)
export {
  useFindSimilarSkills,
  useFindSimilarDroids,
  useCheckSkillNameConflicts,
  useCheckDroidNameConflicts,
} from "./useSimilarity";
