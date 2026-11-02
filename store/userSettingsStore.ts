import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UserSettingsState {
  fastModelId: string; // Selected model ID for fast mode
  qualityModelId: string; // Selected model ID for quality mode
  modelGroup: "fast" | "quality"; // Current active mode
  advancedMode: boolean; // Enable advanced features (version comparison, detailed history, etc.)
}

interface UserSettingsActions {
  setFastModel: (modelId: string) => void;
  setQualityModel: (modelId: string) => void;
  setModelGroup: (modelGroup: "fast" | "quality") => void;
  setAdvancedMode: (enabled: boolean) => void;
}

export const useUserSettingsStore = create<
  UserSettingsState & UserSettingsActions
>()(
  persist(
    (set) => ({
      fastModelId: "", // Will be auto-selected from available models
      qualityModelId: "", // Will be auto-selected from available models
      modelGroup: "quality", // Default model group
      advancedMode: false, // Default to simple mode
      setFastModel: (modelId) => set({ fastModelId: modelId }),
      setQualityModel: (modelId) => set({ qualityModelId: modelId }),
      setModelGroup: (modelGroup) => set({ modelGroup }),
      setAdvancedMode: (enabled) => set({ advancedMode: enabled }),
    }),
    {
      name: "user-settings-storage",
    }
  )
);
