import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ModelConfig } from "@/types/modelConfig";
import ModelChoice from "../ModelChoice";

const MODELS: ModelConfig[] = [
  { id: "GLM-4.7-Flash", name: "GLM Flash", provider: "zai", providerName: "Z.AI", description: "Fast", costLabel: "Very Cheap", category: "fast", isDefault: true },
  { id: "GLM-5.1", name: "GLM", provider: "zai", providerName: "Z.AI", description: "Quality", costLabel: "Cheap", category: "quality" },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", provider: "anthropic", providerName: "Anthropic Claude", description: "Fast", costLabel: "Moderate", category: "fast" },
  { id: "claude-sonnet-5-5", name: "Sonnet 5.5", provider: "anthropic", providerName: "Anthropic Claude", description: "Quality", costLabel: "Expensive", category: "quality" },
];

const modelConfig = { models: MODELS, isLoading: false, error: undefined as unknown };

jest.mock("@/hooks/useModelConfig", () => ({
  useModelConfig: () => {
    const models = modelConfig.models;
    return {
      models,
      isLoading: modelConfig.isLoading,
      error: modelConfig.error,
      getFastModels: () => models.filter((m) => m.category === "fast"),
      getQualityModels: () => models.filter((m) => m.category === "quality"),
      getDefaultFastModel: () => models.find((m) => m.category === "fast" && m.isDefault),
      getDefaultQualityModel: () => models.find((m) => m.category === "quality" && m.isDefault),
    };
  },
}));

const renderChoice = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ModelChoice />
    </ThemeProvider>
  );

const qualityChoice = () => screen.getByRole("radiogroup", { name: "Quality model" });

describe("ModelChoice", () => {
  beforeEach(() => {
    modelConfig.models = MODELS;
    modelConfig.isLoading = false;
    modelConfig.error = undefined;
    useUserSettingsStore.setState({ fastModelId: "", qualityModelId: "", modelGroup: "quality", advancedMode: false });
  });

  it("offers Z.AI's and Anthropic's quality models by name, with the estimated prices from lib/pricing", () => {
    renderChoice();

    const radios = within(qualityChoice()).getAllByRole("radio");
    expect(radios).toHaveLength(2);
    expect(radios[0]).toHaveAccessibleName("GLM Z.AI about $0.46 per CV about $0.30 per profile import");
    expect(radios[1]).toHaveAccessibleName("Sonnet 5.5 Anthropic Claude about $1.56 per CV about $1.00 per profile import");
  });

  it("saves the default fast and quality models when none is stored, and checks the quality one", () => {
    renderChoice();

    expect(useUserSettingsStore.getState().fastModelId).toBe("GLM-4.7-Flash");
    expect(useUserSettingsStore.getState().qualityModelId).toBe("GLM-5.1");
    expect(screen.getByRole("radio", { name: /^GLM Z\.AI/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /^Sonnet 5\.5/ })).not.toBeChecked();
  });

  it("replaces stored models the server no longer offers with the defaults", () => {
    useUserSettingsStore.setState({ fastModelId: "gemini-flash-latest", qualityModelId: "claude-opus-4" });
    renderChoice();

    expect(useUserSettingsStore.getState().fastModelId).toBe("GLM-4.7-Flash");
    expect(useUserSettingsStore.getState().qualityModelId).toBe("GLM-5.1");
    expect(screen.getByRole("radio", { name: /^GLM Z\.AI/ })).toBeChecked();
  });

  it("keeps stored models the server offers", () => {
    useUserSettingsStore.setState({ fastModelId: "claude-haiku-5-5", qualityModelId: "claude-sonnet-5-5" });
    renderChoice();

    expect(useUserSettingsStore.getState().fastModelId).toBe("claude-haiku-5-5");
    expect(useUserSettingsStore.getState().qualityModelId).toBe("claude-sonnet-5-5");
    expect(screen.getByRole("radio", { name: /^Sonnet 5\.5/ })).toBeChecked();
  });

  it("makes the model chosen the quality model, and leaves the default mode as it was", () => {
    useUserSettingsStore.setState({ modelGroup: "fast" });
    renderChoice();

    fireEvent.click(screen.getByRole("radio", { name: /^Sonnet 5\.5/ }));

    expect(useUserSettingsStore.getState().qualityModelId).toBe("claude-sonnet-5-5");
    expect(useUserSettingsStore.getState().modelGroup).toBe("fast");
    expect(screen.getByRole("radio", { name: /^Sonnet 5\.5/ })).toBeChecked();
  });

  it("shows the default mode and changes it", () => {
    renderChoice();

    const mode = screen.getByRole("group", { name: "Default model type" });
    expect(within(mode).getByRole("button", { name: "Quality" })).toHaveAttribute("aria-pressed", "true");
    expect(within(mode).getByRole("button", { name: "Fast" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(within(mode).getByRole("button", { name: "Fast" }));

    expect(useUserSettingsStore.getState().modelGroup).toBe("fast");
    expect(within(mode).getByRole("button", { name: "Fast" })).toHaveAttribute("aria-pressed", "true");
  });

  it("matches each price to its provider's model, not the first Claude or GLM", () => {
    modelConfig.models = [
      { id: "zai-org/GLM-4.7-TEE", name: "GLM-4.7", provider: "chutes-glm", providerName: "Chutes (GLM)", description: "Quality", costLabel: "Cheap", category: "quality" },
      { id: "us.anthropic.claude-sonnet-5-5", name: "Claude Sonnet", provider: "bedrock", providerName: "AWS Bedrock", description: "Quality", costLabel: "Premium", category: "quality" },
      { id: "claude-sonnet-5-5", name: "Sonnet 5.5", provider: "anthropic", providerName: "Anthropic Claude", description: "Quality", costLabel: "Premium", category: "quality" },
      { id: "GLM-5.1", name: "GLM", provider: "zai", providerName: "Z.AI", description: "Quality", costLabel: "Cheap", category: "quality" },
    ];
    renderChoice();

    const radios = within(qualityChoice()).getAllByRole("radio");
    expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual(["GLM-5.1", "claude-sonnet-5-5"]);
    expect(radios[0]).toHaveAccessibleName("GLM Z.AI about $0.46 per CV about $0.30 per profile import");
    expect(radios[1]).toHaveAccessibleName("Sonnet 5.5 Anthropic Claude about $1.56 per CV about $1.00 per profile import");
  });

  it("shows a provider's other model by its name, without a price", () => {
    modelConfig.models = [
      MODELS[1],
      { id: "claude-opus-5", name: "Opus 5", provider: "anthropic", providerName: "Anthropic Claude", description: "Quality", costLabel: "Premium", category: "quality" },
    ];
    renderChoice();

    expect(screen.getByRole("radio", { name: /^GLM Z\.AI/ })).toHaveAccessibleName(/per CV/);
    expect(screen.getByRole("radio", { name: /^Opus 5/ })).toHaveAccessibleName("Opus 5 Anthropic Claude");
  });

  it("keeps the full model list out of the plain choice", () => {
    renderChoice();

    expect(screen.queryByRole("heading", { name: "All models" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Haiku 5\.5/ })).not.toBeInTheDocument();
  });

  it("lists every model below the plain choice in advanced mode, with one default mode control", () => {
    useUserSettingsStore.setState({ advancedMode: true });
    renderChoice();

    const all = screen.getByRole("region", { name: "All models" });
    expect(within(all).getByRole("radiogroup", { name: "Fast models" })).toBeInTheDocument();
    expect(within(all).getByRole("radio", { name: /Haiku 5\.5/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Fast" })).toHaveLength(1);
  });

  it("shows the full list on its own, with the default mode, when neither priced provider is available", () => {
    modelConfig.models = [
      { id: "gpt-5-mini", name: "GPT-5 Mini", provider: "openai", providerName: "OpenAI", description: "Fast", costLabel: "Cheap", category: "fast" },
      { id: "gpt-5", name: "GPT-5", provider: "openai", providerName: "OpenAI", description: "Quality", costLabel: "Premium", category: "quality" },
    ];
    renderChoice();

    expect(screen.queryByRole("radiogroup", { name: "Quality model" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /GPT-5 Mini/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Default model type" })).toBeInTheDocument();
    expect(useUserSettingsStore.getState().qualityModelId).toBe("gpt-5");
  });

  it("says when the models fail to load", () => {
    modelConfig.error = new Error("down");
    renderChoice();

    expect(screen.getByText("Failed to load model configuration. Please try again later.")).toBeInTheDocument();
  });
});
