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

describe("ModelChoice", () => {
  beforeEach(() => {
    modelConfig.models = MODELS;
    modelConfig.isLoading = false;
    modelConfig.error = undefined;
    useUserSettingsStore.setState({ fastModelId: "", qualityModelId: "", modelGroup: "quality", advancedMode: false });
  });

  it("offers GLM and Claude Sonnet with the prices from lib/pricing", () => {
    renderChoice();

    const glm = screen.getByRole("radio", { name: /^GLM/ });
    const claude = screen.getByRole("radio", { name: /^Claude Sonnet/ });
    expect(glm).toHaveAccessibleName("GLM about $0.46 per CV $0.30 per profile import");
    expect(claude).toHaveAccessibleName("Claude Sonnet about $1.56 per CV $1.00 per profile import");
  });

  it("checks the quality model in use, the default one when none was chosen", () => {
    renderChoice();

    expect(screen.getByRole("radio", { name: /^GLM/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /^Claude Sonnet/ })).not.toBeChecked();
  });

  it("makes the model chosen the quality model, and quality the default mode", () => {
    useUserSettingsStore.setState({ modelGroup: "fast" });
    renderChoice();
    expect(screen.getByRole("radio", { name: /^GLM/ })).not.toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: /^Claude Sonnet/ }));

    expect(useUserSettingsStore.getState().qualityModelId).toBe("claude-sonnet-5-5");
    expect(useUserSettingsStore.getState().modelGroup).toBe("quality");
    expect(screen.getByRole("radio", { name: /^Claude Sonnet/ })).toBeChecked();
  });

  it("keeps the full model list out of the plain choice", () => {
    renderChoice();

    expect(screen.queryByRole("heading", { name: "All models" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /Haiku 5\.5/ })).not.toBeInTheDocument();
  });

  it("lists every model below the plain choice in advanced mode", () => {
    useUserSettingsStore.setState({ advancedMode: true });
    renderChoice();

    const all = screen.getByRole("region", { name: "All models" });
    expect(within(all).getByRole("radiogroup", { name: "Fast models" })).toBeInTheDocument();
    expect(within(all).getByRole("radio", { name: /Haiku 5\.5/ })).toBeInTheDocument();
  });

  it("shows the full list on its own when no priced model is available", () => {
    modelConfig.models = [
      { id: "gpt-5-mini", name: "GPT-5 Mini", provider: "openai", providerName: "OpenAI", description: "Fast", costLabel: "Cheap", category: "fast" },
      { id: "gpt-5", name: "GPT-5", provider: "openai", providerName: "OpenAI", description: "Quality", costLabel: "Premium", category: "quality" },
    ];
    renderChoice();

    expect(screen.queryByRole("radiogroup", { name: "Model" })).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /GPT-5 Mini/ })).toBeInTheDocument();
  });

  it("says when the models fail to load", () => {
    modelConfig.error = new Error("down");
    renderChoice();

    expect(screen.getByText("Failed to load model configuration. Please try again later.")).toBeInTheDocument();
  });
});
