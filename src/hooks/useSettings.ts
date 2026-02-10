/**
 * React Query hooks for Settings
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { settingsApi, type Settings } from "@/lib/api";

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings.global(),
    queryFn: settingsApi.get,
  });
}

export function useSaveSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: Settings) => settingsApi.save(settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.all });
    },
  });
}
