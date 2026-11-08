import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ModelGroup } from "@/lib/modelLevels";
import type { ThinkingLevel } from "@/types/modelConfig";

interface UserSettingsState {
  fastModelId: string; // Selected model ID for fast mode
  qualityModelId: string; // Selected model ID for quality mode
  bestModelId: string; // Selected model ID for best mode
  modelGroup: ModelGroup; // Current active mode
  advancedMode: boolean; // Enable advanced features (version comparison, detailed history, etc.)
  /** The thinking level chosen per model id (levels differ by model); a model with no entry uses its default. */
  thinkingLevels: Record<string, ThinkingLevel>;
}

interface UserSettingsActions {
  setFastModel: (modelId: string) => void;
  setQualityModel: (modelId: string) => void;
  setBestModel: (modelId: string) => void;
  setModelGroup: (modelGroup: ModelGroup) => void;
  setAdvancedMode: (enabled: boolean) => void;
  /** Undefined clears the choice: the model's default applies. */
  setThinkingLevel: (modelId: string, level: ThinkingLevel | undefined) => void;
}

export const useUserSettingsStore = create<
  UserSettingsState & UserSettingsActions
>()(
  persist(
    (set) => ({
      fastModelId: "", // Will be auto-selected from available models
      qualityModelId: "", // Will be auto-selected from available models
      bestModelId: "", // Will be auto-selected from available models
      modelGroup: "quality", // Default model group
      advancedMode: false, // Default to simple mode
      thinkingLevels: {},
      setFastModel: (modelId) => set({ fastModelId: modelId }),
      setQualityModel: (modelId) => set({ qualityModelId: modelId }),
      setBestModel: (modelId) => set({ bestModelId: modelId }),
      setModelGroup: (modelGroup) => set({ modelGroup }),
      setAdvancedMode: (enabled) => set({ advancedMode: enabled }),
      setThinkingLevel: (modelId, level) =>
        set((state) => {
          const { [modelId]: _previous, ...others } = state.thinkingLevels;
          return { thinkingLevels: level ? { ...others, [modelId]: level } : others };
        }),
    }),
    {
      name: "user-settings-storage",
      // v1 adds thinkingLevels and v2 bestModelId; the settings stored before each carry over as they are.
      version: 2,
      migrate: (persisted, version) => {
        const state = { ...(persisted as object) } as Partial<UserSettingsState>;
        if (version < 1) state.thinkingLevels = {};
        if (version < 2) state.bestModelId = "";
        return state as UserSettingsState & UserSettingsActions;
      },
    }
  )
);
