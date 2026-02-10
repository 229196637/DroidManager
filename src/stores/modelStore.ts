import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import type { CustomModel, SessionDefaultSettings } from "@/types";

interface TestResult {
  success: boolean;
  message: string;
  latencyMs?: number;
}

interface ModelStore {
  models: CustomModel[];
  defaultSettings: SessionDefaultSettings | null;
  loading: boolean;
  error: string | null;

  loadModels: () => Promise<void>;
  saveModel: (model: CustomModel) => Promise<void>;
  deleteModel: (index: number) => Promise<void>;
  testConnection: (model: CustomModel) => Promise<TestResult>;
  loadDefaultSettings: () => Promise<void>;
  saveDefaultSettings: (settings: SessionDefaultSettings) => Promise<void>;
}

export const useModelStore = create<ModelStore>((set, get) => ({
  models: [],
  defaultSettings: null,
  loading: false,
  error: null,

  loadModels: async () => {
    set({ loading: true, error: null });
    try {
      const models = await invoke<CustomModel[]>("list_models");
      set({ models, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  saveModel: async (model) => {
    set({ loading: true, error: null });
    try {
      await invoke("save_model", { model });
      await get().loadModels();
      set({ loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  deleteModel: async (index) => {
    set({ loading: true, error: null });
    try {
      await invoke("delete_model", { index });
      await get().loadModels();
      set({ loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },

  testConnection: async (model) => {
    try {
      const result = await invoke<TestResult>("test_model_connection", { model });
      return result;
    } catch (err) {
      return { success: false, message: String(err) };
    }
  },

  loadDefaultSettings: async () => {
    try {
      const settings = await invoke<SessionDefaultSettings>("get_default_model_settings");
      set({ defaultSettings: settings });
    } catch (err) {
      set({ error: String(err) });
    }
  },

  saveDefaultSettings: async (settings) => {
    set({ loading: true, error: null });
    try {
      await invoke("save_default_model_settings", { settings });
      set({ defaultSettings: settings, loading: false });
    } catch (err) {
      set({ error: String(err), loading: false });
    }
  },
}));
