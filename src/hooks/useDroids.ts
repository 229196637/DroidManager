/**
 * React Query hooks for Droids
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { droidsApi } from "@/lib/api";
import type { ConfigScope, Droid } from "@/types";

export function useDroids(scope?: ConfigScope) {
  const scopeKey = scope ? (scope.type === "global" ? "global" : scope.path) : undefined;
  
  return useQuery({
    queryKey: queryKeys.droids.list(scopeKey),
    queryFn: () => droidsApi.list(scope),
  });
}

export function useDroid(scope: ConfigScope, name: string) {
  const scopeKey = scope.type === "global" ? "global" : scope.path;
  
  return useQuery({
    queryKey: queryKeys.droids.detail(scopeKey, name),
    queryFn: () => droidsApi.get(scope, name),
    enabled: !!name,
  });
}

export function useSaveDroid() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (droid: Droid) => droidsApi.save(droid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.droids.all });
    },
  });
}

export function useDeleteDroid() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scope, name }: { scope: ConfigScope; name: string }) =>
      droidsApi.delete(scope, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.droids.all });
    },
  });
}
