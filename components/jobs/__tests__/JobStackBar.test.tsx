import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import JobStackBar, { type JobStackBarProps } from "../JobStackBar";

const LOCKED = 'Answer "Did you apply?" first';

const renderBar = (props: Partial<JobStackBarProps> = {}) => {
  const all: JobStackBarProps = {
    total: 58,
    index: 1,
    company: "Mercado Libre",
    title: "Engineer 2",
    onIndexChange: jest.fn(),
    ...props,
  };
  return { ...render(<JobStackBar {...all} />), props: all };
};

const bar = () => screen.getByRole("group", { name: /jobs at Mercado Libre$/ });
const previous = () => screen.getByRole("button", { name: "Previous job at Mercado Libre" });
const next = () => screen.getByRole("button", { name: "Next job at Mercado Libre" });

describe("JobStackBar", () => {
  it("says the position, the stack's total and the company, with both arrows between the ends", () => {
    renderBar();

    expect(bar()).toHaveAccessibleName("2 of 58 jobs at Mercado Libre");
    expect(previous()).toBeEnabled();
    expect(next()).toBeEnabled();
    // No tooltip name or description leaks onto the arrows while nothing locks them.
    for (const arrow of [previous(), next()]) {
      expect(arrow).not.toHaveAttribute("aria-describedby");
      expect(arrow.parentElement).not.toHaveAttribute("aria-label");
      expect(arrow.parentElement).not.toHaveAttribute("title");
    }
  });

  it("with a lock disables both arrows, ignores the keys and says why in the arrows' tooltip", async () => {
    const onIndexChange = jest.fn();
    renderBar({ lockedReason: LOCKED, onIndexChange });

    expect(previous()).toBeDisabled();
    expect(next()).toBeDisabled();
    expect(previous()).toHaveAccessibleDescription(LOCKED);
    expect(next()).toHaveAccessibleDescription(LOCKED);
    fireEvent.keyDown(bar(), { key: "ArrowRight" });
    fireEvent.keyDown(bar(), { key: "ArrowLeft" });
    fireEvent.click(next());
    expect(onIndexChange).not.toHaveBeenCalled();

    fireEvent.mouseOver(next().parentElement as HTMLElement);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(LOCKED);
  });

  it("drops a › press waiting for more jobs when a lock comes, and moves again once it is lifted", () => {
    const onIndexChange = jest.fn();
    const onLoadMore = jest.fn();
    const props = { index: 4, loaded: 5, title: "Engineer 5", onIndexChange, onLoadMore };
    const { rerender } = renderBar(props);
    fireEvent.click(next());
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    expect(next()).toHaveAttribute("aria-busy", "true");

    const bars = (extra: Partial<JobStackBarProps>) => (
      <JobStackBar total={58} company="Mercado Libre" {...props} {...extra} />
    );
    rerender(bars({ lockedReason: LOCKED }));
    expect(next()).not.toHaveAttribute("aria-busy");
    rerender(bars({ lockedReason: LOCKED, loaded: 20 }));
    expect(onIndexChange).not.toHaveBeenCalled();

    // Unlocked: no move comes by itself; a new press moves at once.
    rerender(bars({ loaded: 20 }));
    expect(onIndexChange).not.toHaveBeenCalled();
    fireEvent.click(next());
    expect(onIndexChange).toHaveBeenCalledWith(5);
  });
});
