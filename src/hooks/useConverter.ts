/**
 * React Query hooks for configuration conversion between CLI tools
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { converterApi, type CliTool } from "@/lib/api";
import { queryKeys } from "@/lib/query/client";

/**
 * Hook to get available CLI tools
 */
export function useAvailableCliTools() {
  return useQuery({
    queryKey: ["availableCliTools"],
    queryFn: () => converterApi.getAvailableTools(),
    staleTime: 60 * 1000, // 1 minute
  });
}

/**
 * Hook to export a single skill
 */
export function useExportSkill() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ skillName, source, target }: { 
      skillName: string; 
      source: CliTool; 
      target: CliTool;
    }) => converterApi.exportSkill(skillName, source, target),
    onSuccess: () => {
      // Invalidate scanner cache to reflect new exports
      queryClient.invalidateQueries({ queryKey: queryKeys.scanner.cachedSkills });
    },
  });
}

/**
 * Hook to export a single droid
 */
export function useExportDroid() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ droidName, source, target }: { 
      droidName: string; 
      source: CliTool; 
      target: CliTool;
    }) => converterApi.exportDroid(droidName, source, target),
    onSuccess: () => {
      // Invalidate scanner cache to reflect new exports
      queryClient.invalidateQueries({ queryKey: queryKeys.scanner.cachedDroids });
    },
  });
}

/**
 * Hook to batch export all skills
 */
export function useBatchExportSkills() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ source, target }: { source: CliTool; target: CliTool }) =>
      converterApi.batchExportSkills(source, target),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.scanner.cachedSkills });
    },
  });
}

/**
 * Hook to batch export all droids
 */
export function useBatchExportDroids() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ source, target }: { source: CliTool; target: CliTool }) =>
      converterApi.batchExportDroids(source, target),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.scanner.cachedDroids });
    },
  });
}
