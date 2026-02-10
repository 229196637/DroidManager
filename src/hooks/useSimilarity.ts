/**
 * React Query hooks for similarity detection (RAG-like duplicate detection)
 */

import { useMutation } from "@tanstack/react-query";
import { similarityApi } from "@/lib/api";

/**
 * Hook to find similar skills
 */
export function useFindSimilarSkills() {
  return useMutation({
    mutationFn: ({ name, description, content, threshold }: {
      name: string;
      description: string;
      content: string;
      threshold?: number;
    }) => similarityApi.findSimilarSkills(name, description, content, threshold),
  });
}

/**
 * Hook to find similar droids
 */
export function useFindSimilarDroids() {
  return useMutation({
    mutationFn: ({ name, description, content, threshold }: {
      name: string;
      description: string;
      content: string;
      threshold?: number;
    }) => similarityApi.findSimilarDroids(name, description, content, threshold),
  });
}

/**
 * Hook to check skill name conflicts
 */
export function useCheckSkillNameConflicts() {
  return useMutation({
    mutationFn: ({ name, threshold }: { name: string; threshold?: number }) =>
      similarityApi.checkSkillNameConflicts(name, threshold),
  });
}

/**
 * Hook to check droid name conflicts
 */
export function useCheckDroidNameConflicts() {
  return useMutation({
    mutationFn: ({ name, threshold }: { name: string; threshold?: number }) =>
      similarityApi.checkDroidNameConflicts(name, threshold),
  });
}
