import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { ConfigScope, Droid } from "@/types";

interface DroidStore {
  droids: Droid[];
  selectedDroid: Droid | null;
  loading: boolean;
  error: string | null;

  loadDroids: (scope?: ConfigScope) => Promise<void>;
  selectDroid: (droid: Droid | null) => void;
  saveDroid: (droid: Droid) => Promise<void>;
  deleteDroid: (scope: ConfigScope, name: string) => Promise<void>;
}

export const useDroidStore = create<DroidStore>((set, get) => ({
  droids: [],
  selectedDroid: null,
  loading: false,
  error: null,

  loadDroids: async (scope?: ConfigScope) => {
    set({ loading: true, error: null });
    try {
      const droids = await invoke<Droid[]>("list_droids", { scope });
      set({ droids, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  selectDroid: (droid) => {
    set({ selectedDroid: droid });
  },

  saveDroid: async (droid) => {
    set({ loading: true, error: null });
    try {
      await invoke("save_droid", { droid });
      await get().loadDroids();
      set({ selectedDroid: droid, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  deleteDroid: async (scope, name) => {
    set({ loading: true, error: null });
    try {
      await invoke("delete_droid", { scope, name });
      const current = get().selectedDroid;
      const deselect = current?.name === name;
      await get().loadDroids();
      if (deselect) {
        set({ selectedDroid: null });
      }
      set({ loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },
}));
