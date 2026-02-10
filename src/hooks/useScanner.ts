/**
 * React Query hooks for Scanner (unified skill/droid scanning)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { scannerApi, type CachedSkill, type CachedDroid, type ScanResult } from "@/lib/api";

// Query keys
const scannerKeys = {
  all: ["scanner"] as const,
  cachedSkills: () => [...scannerKeys.all, "skills"] as const,
  cachedDroids: () => [...scannerKeys.all, "droids"] as const,
  skillsBySource: (source: string) => [...scannerKeys.all, "skills", source] as const,
  droidsBySource: (source: string) => [...scannerKeys.all, "droids", source] as const,
};

/**
 * Get all cached skills from all sources
 */
export function useCachedSkills() {
  return useQuery({
    queryKey: scannerKeys.cachedSkills(),
    queryFn: scannerApi.getCachedSkills,
  });
}

/**
 * Get all cached droids from all sources
 */
export function useCachedDroids() {
  return useQuery({
    queryKey: scannerKeys.cachedDroids(),
    queryFn: scannerApi.getCachedDroids,
  });
}

/**
 * Get cached skills by source (factory, claude, opencode)
 */
export function useCachedSkillsBySource(source: string) {
  return useQuery({
    queryKey: scannerKeys.skillsBySource(source),
    queryFn: () => scannerApi.getCachedSkillsBySource(source),
    enabled: !!source,
  });
}

/**
 * Get cached droids by source (factory, claude, opencode)
 */
export function useCachedDroidsBySource(source: string) {
  return useQuery({
    queryKey: scannerKeys.droidsBySource(source),
    queryFn: () => scannerApi.getCachedDroidsBySource(source),
    enabled: !!source,
  });
}

/**
 * Scan all configurations and update cache
 */
export function useScanAll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: scannerApi.scanAll,
    onSuccess: () => {
      // Invalidate all scanner queries to refresh data
      queryClient.invalidateQueries({ queryKey: scannerKeys.all });
    },
  });
}

/**
 * Scan a specific project's configurations
 */
export function useScanProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (projectPath: string) => scannerApi.scanProject(projectPath),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: scannerKeys.all });
    },
  });
}

// Re-export types
export type { CachedSkill, CachedDroid, ScanResult };
