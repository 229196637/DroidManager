import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { ConfigScope, Project } from "@/types";

interface ProjectState {
  projects: Project[];
  activeScope: ConfigScope;
  loading: boolean;
  error: string | null;

  setActiveScope: (scope: ConfigScope) => void;
  loadProjects: () => Promise<void>;
  addProject: (path: string) => Promise<void>;
  removeProject: (path: string) => Promise<void>;
  scanWorkspace: (root: string) => Promise<void>;
}

export const useProjectStore = create<ProjectState>((set, _get) => ({
  projects: [],
  activeScope: { type: "global" },
  loading: false,
  error: null,

  setActiveScope: (scope) => set({ activeScope: scope }),

  loadProjects: async () => {
    set({ loading: true, error: null });
    try {
      const projects = await invoke<Project[]>("list_projects");
      set({ projects, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  addProject: async (path) => {
    set({ loading: true, error: null });
    try {
      const project = await invoke<Project>("add_project", { path });
      set((state) => ({
        projects: [...state.projects, project],
        loading: false,
      }));
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  removeProject: async (path) => {
    set({ loading: true, error: null });
    try {
      await invoke("remove_project", { path });
      set((state) => {
        const new_projects = state.projects.filter((p) => p.path !== path);
        const new_scope =
          state.activeScope.type === "project" &&
          state.activeScope.path === path
            ? ({ type: "global" } as const)
            : state.activeScope;
        return { projects: new_projects, activeScope: new_scope, loading: false };
      });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  scanWorkspace: async (root) => {
    set({ loading: true, error: null });
    try {
      const projects = await invoke<Project[]>("scan_workspace", { root });
      set({ projects, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },
}));
