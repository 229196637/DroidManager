/**
 * React Query hooks for Hooks configuration
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { hooksApi } from "@/lib/api";
import type { ConfigScope, HooksConfig } from "@/types";

export function useHooks(scope: ConfigScope) {
  const scopeKey = scope.type === "global" ? "global" : scope.path;
  
  return useQuery({
    queryKey: queryKeys.hooks.byScope(scopeKey),
    queryFn: () => hooksApi.get(scope),
  });
}

export function useHooksDisabled() {
  return useQuery({
    queryKey: queryKeys.hooks.disabled(),
    queryFn: hooksApi.getDisabled,
  });
}

export function useSaveHooks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scope, hooks }: { scope: ConfigScope; hooks: HooksConfig }) =>
      hooksApi.save(scope, hooks),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.hooks.all });
    },
  });
}

export function useSetHooksDisabled() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (disabled: boolean) => hooksApi.setDisabled(disabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.hooks.disabled() });
    },
  });
}
