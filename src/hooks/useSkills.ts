/**
 * React Query hooks for Skills
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query";
import { skillsApi } from "@/lib/api";
import type { ConfigScope, Skill } from "@/types";

export function useSkills(scope?: ConfigScope) {
  const scopeKey = scope ? (scope.type === "global" ? "global" : scope.path) : undefined;
  
  return useQuery({
    queryKey: queryKeys.skills.list(scopeKey),
    queryFn: () => skillsApi.list(scope),
  });
}

export function useSkill(scope: ConfigScope, name: string) {
  const scopeKey = scope.type === "global" ? "global" : scope.path;
  
  return useQuery({
    queryKey: queryKeys.skills.detail(scopeKey, name),
    queryFn: () => skillsApi.get(scope, name),
    enabled: !!name,
  });
}

export function useSkillFiles(scope: ConfigScope, skillName: string) {
  const scopeKey = scope.type === "global" ? "global" : scope.path;
  
  return useQuery({
    queryKey: queryKeys.skills.files(scopeKey, skillName),
    queryFn: () => skillsApi.listFiles(scope, skillName),
    enabled: !!skillName,
  });
}

export function useSaveSkill() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (skill: Skill) => skillsApi.save(skill),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.skills.all });
    },
  });
}

export function useDeleteSkill() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ scope, name }: { scope: ConfigScope; name: string }) =>
      skillsApi.delete(scope, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.skills.all });
    },
  });
}

export function useSaveSkillFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      scope,
      skillName,
      fileName,
      content,
    }: {
      scope: ConfigScope;
      skillName: string;
      fileName: string;
      content: string;
    }) => skillsApi.saveFile(scope, skillName, fileName, content),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.skills.all });
    },
  });
}
