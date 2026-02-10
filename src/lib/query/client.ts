import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      gcTime: 1000 * 60 * 5, // 5 minutes (formerly cacheTime)
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

// Query keys factory for type-safe query keys
export const queryKeys = {
  // Projects
  projects: {
    all: ["projects"] as const,
    list: () => [...queryKeys.projects.all, "list"] as const,
  },
  // Droids
  droids: {
    all: ["droids"] as const,
    list: (scope?: string) => [...queryKeys.droids.all, "list", scope] as const,
    detail: (scope: string, name: string) => [...queryKeys.droids.all, "detail", scope, name] as const,
  },
  // Skills
  skills: {
    all: ["skills"] as const,
    list: (scope?: string) => [...queryKeys.skills.all, "list", scope] as const,
    detail: (scope: string, name: string) => [...queryKeys.skills.all, "detail", scope, name] as const,
    files: (scope: string, name: string) => [...queryKeys.skills.all, "files", scope, name] as const,
  },
  // Commands
  commands: {
    all: ["commands"] as const,
    list: (scope?: string) => [...queryKeys.commands.all, "list", scope] as const,
    detail: (scope: string, name: string) => [...queryKeys.commands.all, "detail", scope, name] as const,
  },
  // Hooks
  hooks: {
    all: ["hooks"] as const,
    byScope: (scope: string) => [...queryKeys.hooks.all, scope] as const,
    disabled: () => [...queryKeys.hooks.all, "disabled"] as const,
  },
  // Agents
  agents: {
    all: ["agents"] as const,
    list: () => [...queryKeys.agents.all, "list"] as const,
    content: (path: string) => [...queryKeys.agents.all, "content", path] as const,
  },
  // Models
  models: {
    all: ["models"] as const,
    list: () => [...queryKeys.models.all, "list"] as const,
    defaults: () => [...queryKeys.models.all, "defaults"] as const,
  },
  // Settings
  settings: {
    all: ["settings"] as const,
    global: () => [...queryKeys.settings.all, "global"] as const,
  },
  // Scanner
  scanner: {
    all: ["scanner"] as const,
    cachedSkills: ["scanner", "cachedSkills"] as const,
    cachedDroids: ["scanner", "cachedDroids"] as const,
    cachedSkillsBySource: (source: string) => ["scanner", "cachedSkills", source] as const,
    cachedDroidsBySource: (source: string) => ["scanner", "cachedDroids", source] as const,
  },
} as const;
