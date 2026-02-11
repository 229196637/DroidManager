/**
 * React Query hooks for Custom Models (BYOK)
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { modelsApi } from "@/lib/api";
import type { CustomModel, SessionDefaultSettings } from "@/types";

export function useModels() {
  return useQuery({
    queryKey: queryKeys.models.list(),
    queryFn: modelsApi.list,
  });
}

/**
 * Get models from droid's global settings (~/.factory/settings.json)
 * Read-only, used for AI generation dialogs
 */
export function useDroidModels() {
  return useQuery({
    queryKey: ["droidModels"],
    queryFn: modelsApi.getDroidModels,
  });
}

export function useModelDefaults() {
  return useQuery({
    queryKey: queryKeys.models.defaults(),
    queryFn: modelsApi.getDefaults,
  });
}

export function useSaveModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (model: CustomModel) => modelsApi.save(model),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.models.all });
      queryClient.invalidateQueries({ queryKey: ["droidModels"] });
    },
  });
}

export function useDeleteModel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (index: number) => modelsApi.delete(index),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.models.all });
      queryClient.invalidateQueries({ queryKey: ["droidModels"] });
    },
  });
}

export function useTestModelConnection() {
  return useMutation({
    mutationFn: (model: CustomModel) => modelsApi.testConnection(model),
  });
}

export function useSaveModelDefaults() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: SessionDefaultSettings) => modelsApi.saveDefaults(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.models.defaults() });
    },
  });
}
