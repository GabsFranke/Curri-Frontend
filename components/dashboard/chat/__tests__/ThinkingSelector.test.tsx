import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { ThinkingSelector } from "../ThinkingSelector";
import type { ThinkingLevel } from "@/types/modelConfig";

const thinking = {
  levels: ["off", "low", "medium", "high", "xhigh", "max"] as ThinkingLevel[],
  default: "high" as ThinkingLevel,
};

const renderSelector = (props: Partial<React.ComponentProps<typeof ThinkingSelector>> = {}) => {
  const onChange = jest.fn();
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ThinkingSelector thinking={thinking} onChange={onChange} {...props} />
    </ThemeProvider>
  );
  return onChange;
};

const open = () => fireEvent.click(screen.getByRole("button", { name: /^Thinking/ }));

describe("ThinkingSelector", () => {
  it("is hidden when the model has no thinking control", () => {
    renderSelector({ thinking: undefined });
    expect(screen.queryByRole("button", { name: /Thinking/ })).not.toBeInTheDocument();
  });

  it("shows the model's default level until one is chosen", () => {
    renderSelector();
    expect(screen.getByRole("button", { name: "Thinking: High" })).toBeInTheDocument();
  });

  it("shows the chosen level", () => {
    renderSelector({ value: "xhigh" });
    expect(screen.getByRole("button", { name: "Thinking: Extra high" })).toBeInTheDocument();
  });

  it("reads Thinking off when the level is off", () => {
    renderSelector({ value: "off" });
    expect(screen.getByRole("button", { name: "Thinking off" })).toBeInTheDocument();
  });

  it("lists the model's levels, marks the current one and the default, and ends with the cost caption", () => {
    renderSelector({ value: "low" });
    open();

    const items = within(screen.getByRole("menu", { name: "Thinking level" })).getAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual([
      "Off",
      "Low",
      "Medium",
      "Highdefault",
      "Extra high",
      "Max",
    ]);
    expect(items.map((item) => item.getAttribute("aria-checked"))).toEqual(["false", "true", "false", "false", "false", "false"]);
    expect(screen.getByText("Higher levels think longer and cost more.")).toBeInTheDocument();
  });

  it("lists only the levels the model offers", () => {
    renderSelector({ thinking: { levels: ["off", "on"], default: "on" } });
    open();
    expect(screen.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual(["Off", "Ondefault"]);
  });

  it("calls onChange with the choice and closes", () => {
    const onChange = renderSelector();
    open();

    fireEvent.click(screen.getByRole("menuitemradio", { name: "Max" }));

    expect(onChange).toHaveBeenCalledWith("max");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("closes on Escape without choosing", () => {
    const onChange = renderSelector();
    open();

    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
