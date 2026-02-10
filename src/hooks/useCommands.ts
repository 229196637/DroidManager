/**
 * React Query hooks for Slash Commands
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { commandsApi } from "@/lib/api";
import type { ConfigScope, SlashCommand } from "@/types";

export function useCommands(scope?: ConfigScope) {
  const scopeKey = scope ? (scope.type === "global" ? "global" : scope.path) : undefined;
  
  return useQuery({
    queryKey: queryKeys.commands.list(scopeKey),
    queryFn: () => commandsApi.list(scope),
  });
}

export function useCommand(scope: ConfigScope, name: string) {
  const scopeKey = scope.type === "global" ? "global" : scope.path;
  
  return useQuery({
    queryKey: queryKeys.commands.detail(scopeKey, name),
    queryFn: () => commandsApi.get(scope, name),
    enabled: !!name,
  });
}

export function useSaveCommand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (command: SlashCommand) => commandsApi.save(command),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.commands.all });
    },
  });
}

export function useDeleteCommand() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scope, name }: { scope: ConfigScope; name: string }) =>
      commandsApi.delete(scope, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.commands.all });
    },
  });
}
