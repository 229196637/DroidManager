/**
 * React Query hooks for AGENTS.md files
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { agentsApi } from "@/lib/api";

export function useAgentsFiles() {
  return useQuery({
    queryKey: queryKeys.agents.list(),
    queryFn: agentsApi.list,
  });
}

export function useAgentsContent(path: string) {
  return useQuery({
    queryKey: queryKeys.agents.content(path),
    queryFn: () => agentsApi.getContent(path),
    enabled: !!path,
  });
}

export function useSaveAgentsContent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ path, content }: { path: string; content: string }) =>
      agentsApi.saveContent(path, content),
    onSuccess: (_, { path }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.content(path) });
      queryClient.invalidateQueries({ queryKey: queryKeys.agents.list() });
    },
  });
}
