import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatOptions, { type ChatOptionsProps } from "../ChatOptions";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { ThinkingLevel } from "@/types/modelConfig";

const fastModels = [
  { id: "flash", name: "Flash", providerName: "Google" },
  { id: "mini", name: "Mini", providerName: "OpenAI" },
];
const qualityModels = [{ id: "pro", name: "Pro", providerName: "Google" }];
const bestModels = { current: [{ id: "opus", name: "Claude Opus", providerName: "AWS Bedrock" }] };

jest.mock("@/hooks/useModelConfig", () => ({
  useModelConfig: () => ({
    getFastModels: () => fastModels,
    getQualityModels: () => qualityModels,
    getBestModels: () => bestModels.current,
    getModelById: (id: string) => [...fastModels, ...qualityModels, ...bestModels.current].find((model) => model.id === id),
  }),
}));

const thinking = {
  levels: ["off", "low", "medium", "high", "xhigh", "max"] as ThinkingLevel[],
  default: "high" as ThinkingLevel,
};

const renderOptions = (props: Partial<ChatOptionsProps> = {}) => {
  const handlers = {
    onModelGroupChange: jest.fn(),
    onModelChange: jest.fn(),
    onThinkingLevelChange: jest.fn(),
  };
  const all: ChatOptionsProps = {
    disabled: false,
    selectedModelGroup: "fast",
    activeModelId: "flash",
    thinking,
    ...handlers,
    ...props,
  };
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatOptions {...all} />
    </ThemeProvider>
  );
  return handlers;
};

const trigger = () => screen.getByRole("button", { name: /^Chat options:/ });
const openPanel = () => fireEvent.click(trigger());
const panel = () => screen.getByRole("group", { name: "Chat options" });
const meter = () => within(panel()).getByRole("radiogroup", { name: "Thinking" });

describe("ChatOptions", () => {
  beforeEach(() => {
    bestModels.current = [{ id: "opus", name: "Claude Opus", providerName: "AWS Bedrock" }];
  });

  it("names the trigger with the group and the thinking level", () => {
    renderOptions({ selectedModelGroup: "quality", thinkingLevel: "high" });
    expect(screen.getByRole("button", { name: "Chat options: Standard, thinking High" })).toBeInTheDocument();
  });

  it("leaves the thinking level out of the name when the model has none", () => {
    renderOptions({ thinking: undefined });
    expect(screen.getByRole("button", { name: "Chat options: Fast" })).toBeInTheDocument();
  });

  it("opens in place, closes on Escape and puts focus back on the trigger", () => {
    renderOptions();
    expect(screen.queryByRole("group", { name: "Chat options" })).not.toBeInTheDocument();

    openPanel();
    expect(panel()).toBeInTheDocument();

    fireEvent.keyDown(panel(), { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Chat options" })).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it("closes on a click outside", async () => {
    renderOptions();
    openPanel();
    // The click-away listener arms itself on the next tick.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    fireEvent.click(document.body);
    expect(screen.queryByRole("group", { name: "Chat options" })).not.toBeInTheDocument();
  });

  it("switches Answer with", () => {
    const { onModelGroupChange } = renderOptions();
    openPanel();

    const group = within(panel()).getByRole("radiogroup", { name: "Answer with" });
    expect(within(group).getByRole("radio", { name: "Fast" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(within(group).getByRole("radio", { name: "Standard" }));
    expect(onModelGroupChange).toHaveBeenCalledWith("quality");
  });

  it("offers three levels and switches to Best", () => {
    const { onModelGroupChange } = renderOptions();
    openPanel();

    const group = within(panel()).getByRole("radiogroup", { name: "Answer with" });
    expect(within(group).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Fast", "Standard", "Best"]);
    fireEvent.click(within(group).getByRole("radio", { name: "Best" }));
    expect(onModelGroupChange).toHaveBeenCalledWith("best");
  });

  it("moves the level with the arrow keys through all three", () => {
    const { onModelGroupChange } = renderOptions({ selectedModelGroup: "quality" });
    openPanel();
    const radios = within(screen.getByRole("radiogroup", { name: "Answer with" })).getAllByRole("radio");

    fireEvent.keyDown(radios[1], { key: "ArrowRight" });
    expect(onModelGroupChange).toHaveBeenLastCalledWith("best");
    expect(radios[2]).toHaveFocus();
  });

  it("hides Best when the server has no Best model", () => {
    bestModels.current = [];
    renderOptions();
    openPanel();

    const group = within(panel()).getByRole("radiogroup", { name: "Answer with" });
    expect(within(group).getAllByRole("radio").map((radio) => radio.textContent)).toEqual(["Fast", "Standard"]);
  });

  it("says which model is active and what the level is for", () => {
    renderOptions({ selectedModelGroup: "best", activeModelId: "opus" });
    openPanel();
    expect(within(panel()).getByText("Claude Opus. Slowest, most thorough")).toBeInTheDocument();
  });

  it("leaves the model name out of the hint when the model is unknown", () => {
    renderOptions({ activeModelId: undefined });
    openPanel();
    expect(within(panel()).getByText("Quickest and cheapest")).toBeInTheDocument();
  });

  describe("Make this my default", () => {
    const NOTE = "Used for all new chats and actions that start Curri";
    const defaultSwitch = () => within(panel()).getByRole("switch", { name: "Make this my default" });

    beforeEach(() => {
      useUserSettingsStore.setState({
        modelGroup: "quality",
        fastModelId: "flash",
        qualityModelId: "pro",
        bestModelId: "opus",
      });
    });

    it("is off and enabled when the chat's level differs from the default; turning it on saves the level and its model", () => {
      renderOptions({ selectedModelGroup: "best", activeModelId: "opus" });
      openPanel();
      expect(defaultSwitch()).not.toBeChecked();
      expect(defaultSwitch()).toBeEnabled();

      fireEvent.click(defaultSwitch());
      expect(useUserSettingsStore.getState()).toMatchObject({ modelGroup: "best", bestModelId: "opus" });
    });

    it("is on and disabled when the chat already matches the default", () => {
      renderOptions({ selectedModelGroup: "quality", activeModelId: "pro" });
      openPanel();
      expect(defaultSwitch()).toBeChecked();
      expect(defaultSwitch()).toBeDisabled();
    });

    it("is off for the default level on a different model, and turning it on saves that model", () => {
      renderOptions({ selectedModelGroup: "quality", activeModelId: "pro-2" });
      openPanel();
      expect(defaultSwitch()).not.toBeChecked();

      fireEvent.click(defaultSwitch());
      expect(useUserSettingsStore.getState()).toMatchObject({ modelGroup: "quality", qualityModelId: "pro-2" });
    });

    it("saves only the level when the chat has no model yet", () => {
      renderOptions({ selectedModelGroup: "fast", activeModelId: undefined });
      openPanel();
      fireEvent.click(defaultSwitch());
      expect(useUserSettingsStore.getState()).toMatchObject({ modelGroup: "fast", fastModelId: "flash", qualityModelId: "pro" });
    });

    it("is disabled while Curri works", () => {
      renderOptions({ disabled: true, selectedModelGroup: "best", activeModelId: "opus" });
      openPanel();
      expect(defaultSwitch()).toBeDisabled();
    });

    it("carries the tooltip sentence as its description", () => {
      renderOptions({ selectedModelGroup: "best", activeModelId: "opus" });
      openPanel();
      expect(defaultSwitch()).toHaveAccessibleDescription(NOTE);
    });
  });

  describe("Thinking", () => {
    it("shows only when the model has a thinking control", () => {
      const { unmount } = render(
        <ThemeProvider theme={createAppTheme()}>
          <ChatOptions
            disabled={false}
            selectedModelGroup="fast"
            onModelGroupChange={jest.fn()}
            onModelChange={jest.fn()}
            onThinkingLevelChange={jest.fn()}
          />
        </ThemeProvider>
      );
      openPanel();
      expect(screen.queryByRole("radiogroup", { name: "Thinking" })).not.toBeInTheDocument();
      unmount();

      renderOptions();
      openPanel();
      expect(meter()).toBeInTheDocument();
    });

    it("has one bar per level, named by the level, and checks the chosen one", () => {
      renderOptions({ thinkingLevel: "low" });
      openPanel();

      const bars = within(meter()).getAllByRole("radio");
      expect(bars.map((bar) => bar.getAttribute("aria-label"))).toEqual(["Off", "Low", "Medium", "High", "Extra high", "Max"]);
      expect(bars.map((bar) => bar.getAttribute("aria-checked"))).toEqual(["false", "true", "false", "false", "false", "false"]);
      expect(bars.map((bar) => bar.getAttribute("tabindex"))).toEqual(["-1", "0", "-1", "-1", "-1", "-1"]);
      expect(screen.getByText("Higher levels think longer and cost more.")).toBeInTheDocument();
    });

    it("fills the bars up to the chosen level", () => {
      renderOptions({ thinkingLevel: "medium" });
      openPanel();

      const filled = within(meter())
        .getAllByRole("radio")
        .map((bar) => bar.querySelector("[data-filled]")?.getAttribute("data-filled"));
      expect(filled).toEqual(["true", "true", "true", "false", "false", "false"]);
    });

    it("shows the chosen level's name, with default marked on the model's default", () => {
      renderOptions({ thinkingLevel: "low" });
      openPanel();
      expect(within(panel()).getByText("Low")).toBeInTheDocument();
      expect(within(panel()).queryByText("default")).not.toBeInTheDocument();
    });

    it("reads the model's default level and says so until one is chosen", () => {
      renderOptions();
      openPanel();
      expect(within(panel()).getByText("High")).toBeInTheDocument();
      expect(within(panel()).getByText("default")).toBeInTheDocument();
    });

    it("calls onThinkingLevelChange on a click", () => {
      const { onThinkingLevelChange } = renderOptions();
      openPanel();
      fireEvent.click(within(meter()).getByRole("radio", { name: "Max" }));
      expect(onThinkingLevelChange).toHaveBeenCalledWith("max");
    });

    it("moves the choice with the arrow keys and wraps", () => {
      const { onThinkingLevelChange } = renderOptions({ thinkingLevel: "max" });
      openPanel();
      const bars = within(meter()).getAllByRole("radio");

      fireEvent.keyDown(bars[5], { key: "ArrowRight" });
      expect(onThinkingLevelChange).toHaveBeenLastCalledWith("off");
      expect(bars[0]).toHaveFocus();

      fireEvent.keyDown(bars[5], { key: "ArrowLeft" });
      expect(onThinkingLevelChange).toHaveBeenLastCalledWith("xhigh");
      expect(bars[4]).toHaveFocus();
    });

    it("works for a model whose levels are just off and on", () => {
      renderOptions({ thinking: { levels: ["off", "on"], default: "on" } });
      openPanel();
      expect(within(meter()).getAllByRole("radio").map((bar) => bar.getAttribute("aria-label"))).toEqual(["Off", "On"]);
    });

    it("leaves the level alone while Curri works", () => {
      const { onThinkingLevelChange } = renderOptions({ disabled: true });
      openPanel();
      const bars = within(meter()).getAllByRole("radio");
      expect(bars[0]).toBeDisabled();
      fireEvent.keyDown(bars[3], { key: "ArrowRight" });
      expect(onThinkingLevelChange).not.toHaveBeenCalled();
    });
  });

  describe("Model", () => {
    afterEach(() => useUserSettingsStore.setState({ advancedMode: false }));

    it("is hidden outside advanced mode", () => {
      renderOptions();
      openPanel();
      expect(screen.queryByRole("radiogroup", { name: "Model" })).not.toBeInTheDocument();
    });

    it("lists the group's models in advanced mode, checks the active one and calls onModelChange", () => {
      useUserSettingsStore.setState({ advancedMode: true });
      const { onModelChange } = renderOptions();
      openPanel();

      const list = within(panel()).getByRole("radiogroup", { name: "Model" });
      const rows = within(list).getAllByRole("radio");
      expect(rows.map((row) => row.textContent)).toEqual(["FlashGoogle", "MiniOpenAI"]);
      expect(rows.map((row) => row.getAttribute("aria-checked"))).toEqual(["true", "false"]);

      fireEvent.click(rows[1]);
      expect(onModelChange).toHaveBeenCalledWith("mini");
    });

    it("lists the Best models for the Best level", () => {
      useUserSettingsStore.setState({ advancedMode: true });
      renderOptions({ selectedModelGroup: "best", activeModelId: "opus" });
      openPanel();
      const rows = within(screen.getByRole("radiogroup", { name: "Model" })).getAllByRole("radio");
      expect(rows.map((row) => row.textContent)).toEqual(["Claude OpusAWS Bedrock"]);
    });

    it("moves the model with the arrow keys", () => {
      useUserSettingsStore.setState({ advancedMode: true });
      const { onModelChange } = renderOptions();
      openPanel();
      const rows = within(screen.getByRole("radiogroup", { name: "Model" })).getAllByRole("radio");

      fireEvent.keyDown(rows[0], { key: "ArrowDown" });
      expect(onModelChange).toHaveBeenCalledWith("mini");
      expect(rows[1]).toHaveFocus();
    });
  });
});
