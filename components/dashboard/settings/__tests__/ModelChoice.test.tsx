import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ModelConfig } from "@/types/modelConfig";
import ModelChoice from "../ModelChoice";

const MODELS: ModelConfig[] = [
  { id: "us.anthropic.claude-haiku-5-5", name: "Claude Haiku", provider: "bedrock", providerName: "AWS Bedrock", category: "fast", isDefault: true },
  { id: "zai.glm-4.7-flash", name: "GLM-4.7 Flash", provider: "bedrock", providerName: "AWS Bedrock", category: "fast" },
  { id: "us.anthropic.claude-sonnet-5-5", name: "Claude Sonnet", provider: "bedrock", providerName: "AWS Bedrock", category: "quality", isDefault: true },
  { id: "zai.glm-5", name: "GLM-5", provider: "bedrock", providerName: "AWS Bedrock", category: "quality" },
  { id: "us.anthropic.claude-opus-5-5", name: "Claude Opus", provider: "bedrock", providerName: "AWS Bedrock", category: "best", isDefault: true },
];
const NO_BEST = MODELS.filter((model) => model.category !== "best");

const modelConfig = { models: MODELS, isLoading: false, error: undefined as unknown };

jest.mock("@/hooks/useModelConfig", () => ({
  useModelConfig: () => ({
    models: modelConfig.models,
    isLoading: modelConfig.isLoading,
    error: modelConfig.error,
  }),
}));

const renderChoice = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ModelChoice />
    </ThemeProvider>
  );

const levels = () => screen.getByRole("radiogroup", { name: "Default level" });

describe("ModelChoice", () => {
  beforeEach(() => {
    modelConfig.models = MODELS;
    modelConfig.isLoading = false;
    modelConfig.error = undefined;
    useUserSettingsStore.setState({ fastModelId: "", qualityModelId: "", bestModelId: "", modelGroup: "quality", advancedMode: false });
  });

  it("lists the three levels with their descriptions and checks the default one", () => {
    renderChoice();

    const radios = within(levels()).getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(radios.map((radio) => (radio as HTMLInputElement).checked)).toEqual([false, true, false]);
    expect(radios[0]).toHaveAccessibleName(/^Fast Quickest and cheapest\./);
    expect(radios[1]).toHaveAccessibleName(/^Standard For most work: tailoring CVs/);
    expect(radios[2]).toHaveAccessibleName(/^Best Slowest and most thorough\./);
  });

  it("sets the default level on a click", () => {
    renderChoice();

    fireEvent.click(within(levels()).getByRole("radio", { name: /^Best/ }));
    expect(useUserSettingsStore.getState().modelGroup).toBe("best");
  });

  it("saves the default model of each level when none is stored", () => {
    renderChoice();

    const state = useUserSettingsStore.getState();
    expect(state.fastModelId).toBe("us.anthropic.claude-haiku-5-5");
    expect(state.qualityModelId).toBe("us.anthropic.claude-sonnet-5-5");
    expect(state.bestModelId).toBe("us.anthropic.claude-opus-5-5");
  });

  it("replaces a stored model the server no longer offers and keeps one it does", () => {
    useUserSettingsStore.setState({ fastModelId: "gone", qualityModelId: "zai.glm-5", bestModelId: "gone-too" });
    renderChoice();

    const state = useUserSettingsStore.getState();
    expect(state.fastModelId).toBe("us.anthropic.claude-haiku-5-5");
    expect(state.qualityModelId).toBe("zai.glm-5");
    expect(state.bestModelId).toBe("us.anthropic.claude-opus-5-5");
  });

  it("offers a select where a level has two models and changes that level's model", () => {
    renderChoice();

    const select = screen.getByRole("combobox", { name: "Standard model" });
    expect(select).toHaveTextContent("Claude Sonnet");
    fireEvent.mouseDown(select);
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /GLM-5/ }));

    expect(useUserSettingsStore.getState().qualityModelId).toBe("zai.glm-5");
    expect(screen.getByRole("combobox", { name: "Standard model" })).toHaveTextContent("GLM-5");
    expect(screen.queryByRole("combobox", { name: "Best model" })).not.toBeInTheDocument();
  });

  it("changes the Fast model from its select", () => {
    renderChoice();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Fast model" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /GLM-4.7 Flash/ }));
    expect(useUserSettingsStore.getState().fastModelId).toBe("zai.glm-4.7-flash");
  });

  it("shows a level with one model as plain text", () => {
    renderChoice();

    expect(screen.getByText("Claude Opus")).toBeInTheDocument();
  });

  it("shows the estimated price per CV of each level's chosen model", () => {
    renderChoice();

    expect(screen.getByText("about $0.05 per CV")).toBeInTheDocument();
    expect(screen.getByText("about $0.50 per CV")).toBeInTheDocument();
    expect(screen.getByText("about $1.00 per CV")).toBeInTheDocument();
  });

  it("follows the chosen model for the price", () => {
    useUserSettingsStore.setState({ qualityModelId: "zai.glm-5" });
    renderChoice();

    expect(screen.getByText("about $0.35 per CV")).toBeInTheDocument();
    expect(screen.queryByText("about $0.50 per CV")).not.toBeInTheDocument();
  });

  it("shows no price for a model without an estimate", () => {
    modelConfig.models = [{ id: "other", name: "Other", provider: "x", providerName: "X", category: "quality", isDefault: true }];
    renderChoice();

    expect(screen.getByText("Other")).toBeInTheDocument();
    expect(screen.queryByText(/per CV/)).not.toBeInTheDocument();
  });

  it("names the provider in the menu when two models share a name", () => {
    modelConfig.models = [
      { id: "a", name: "Same", provider: "p1", providerName: "Provider One", category: "quality", isDefault: true },
      { id: "b", name: "Same", provider: "p2", providerName: "Provider Two", category: "quality" },
    ];
    renderChoice();

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Standard model" }));
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["SameProvider One", "SameProvider Two"]);
  });

  it("hides Best when the server has no Best model, and moves a default of Best to Standard", () => {
    modelConfig.models = NO_BEST;
    useUserSettingsStore.setState({ modelGroup: "best" });
    renderChoice();

    expect(within(levels()).getAllByRole("radio")).toHaveLength(2);
    expect(screen.queryByText("Best")).not.toBeInTheDocument();
    expect(useUserSettingsStore.getState().modelGroup).toBe("quality");
    expect(useUserSettingsStore.getState().bestModelId).toBe("");
  });

  it("keeps a default of Best when the server has Best models", () => {
    useUserSettingsStore.setState({ modelGroup: "best" });
    renderChoice();

    expect(useUserSettingsStore.getState().modelGroup).toBe("best");
  });

  it("says what is always the same", () => {
    renderChoice();

    expect(
      screen.getByText("Always the same: rewriting a line in the CV editor uses your Fast model. Job search and matching run on Curri's own models.")
    ).toBeInTheDocument();
  });

  it("shows a spinner while loading, an error when the list failed and a notice when it is empty", () => {
    modelConfig.isLoading = true;
    const loading = renderChoice();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    loading.unmount();

    modelConfig.isLoading = false;
    modelConfig.error = new Error("boom");
    const failed = renderChoice();
    expect(screen.getByText("Failed to load model configuration. Please try again later.")).toBeInTheDocument();
    failed.unmount();

    modelConfig.error = undefined;
    modelConfig.models = [];
    renderChoice();
    expect(screen.getByText("No models are currently available. Please contact support.")).toBeInTheDocument();
  });
});
