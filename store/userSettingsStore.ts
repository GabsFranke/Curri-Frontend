import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UserSettingsState {
  fastModelId: string; // Selected model ID for fast mode
  qualityModelId: string; // Selected model ID for quality mode
  modelGroup: "fast" | "quality"; // Current active mode
}

interface UserSettingsActions {
  setFastModel: (modelId: string) => void;
  setQualityModel: (modelId: string) => void;
  setModelGroup: (modelGroup: "fast" | "quality") => void;
}

export const useUserSettingsStore = create<
  UserSettingsState & UserSettingsActions
>()(
  persist(
    (set) => ({
      fastModelId: "gemini-2.5-flash", // Default fast model
      qualityModelId: "gemini-2.5-pro", // Default quality model
      modelGroup: "quality", // Default model group
      setFastModel: (modelId) => set({ fastModelId: modelId }),
      setQualityModel: (modelId) => set({ qualityModelId: modelId }),
      setModelGroup: (modelGroup) => set({ modelGroup }),
    }),
    {
      name: "user-settings-storage",
    }
  )
);
