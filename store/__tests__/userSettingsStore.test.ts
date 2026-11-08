import { useUserSettingsStore } from "../userSettingsStore";

beforeEach(() => {
  useUserSettingsStore.setState({ thinkingLevels: {} });
  localStorage.clear();
});

describe("userSettingsStore thinking levels", () => {
  it("starts with no choice for any model", () => {
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({});
  });

  it("keeps a level per model id", () => {
    useUserSettingsStore.getState().setThinkingLevel("model-a", "max");
    useUserSettingsStore.getState().setThinkingLevel("model-b", "low");
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({ "model-a": "max", "model-b": "low" });
  });

  it("clears one model's choice when set to undefined, leaving the others", () => {
    useUserSettingsStore.getState().setThinkingLevel("model-a", "max");
    useUserSettingsStore.getState().setThinkingLevel("model-b", "low");
    useUserSettingsStore.getState().setThinkingLevel("model-a", undefined);
    expect(useUserSettingsStore.getState().thinkingLevels).toEqual({ "model-b": "low" });
  });

  it("is written to storage", () => {
    useUserSettingsStore.getState().setThinkingLevel("model-a", "high");
    const stored = JSON.parse(localStorage.getItem("user-settings-storage") || "{}");
    expect(stored.state.thinkingLevels).toEqual({ "model-a": "high" });
    expect(stored.version).toBe(2);
  });

  it("keeps the settings stored before thinking levels existed", async () => {
    localStorage.setItem(
      "user-settings-storage",
      JSON.stringify({
        state: { fastModelId: "f1", qualityModelId: "q1", modelGroup: "fast", advancedMode: true },
        version: 0,
      })
    );
    await useUserSettingsStore.persist.rehydrate();
    expect(useUserSettingsStore.getState()).toMatchObject({
      fastModelId: "f1",
      qualityModelId: "q1",
      modelGroup: "fast",
      advancedMode: true,
      thinkingLevels: {},
      bestModelId: "",
    });
  });

  it("keeps a version 1 user's thinking levels and adds the Best model", async () => {
    localStorage.setItem(
      "user-settings-storage",
      JSON.stringify({
        state: { fastModelId: "f1", qualityModelId: "q1", modelGroup: "quality", advancedMode: false, thinkingLevels: { q1: "max" } },
        version: 1,
      })
    );
    await useUserSettingsStore.persist.rehydrate();
    expect(useUserSettingsStore.getState()).toMatchObject({
      qualityModelId: "q1",
      thinkingLevels: { q1: "max" },
      bestModelId: "",
    });
  });

  it("keeps the Best model of a version 2 user", async () => {
    localStorage.setItem(
      "user-settings-storage",
      JSON.stringify({ state: { bestModelId: "b1", modelGroup: "best", thinkingLevels: { b1: "low" } }, version: 2 })
    );
    await useUserSettingsStore.persist.rehydrate();
    expect(useUserSettingsStore.getState()).toMatchObject({ bestModelId: "b1", modelGroup: "best", thinkingLevels: { b1: "low" } });
  });
});
