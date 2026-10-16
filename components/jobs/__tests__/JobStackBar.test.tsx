import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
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

  it("with a lock the arrows do nothing, stay focusable and say why, as a description and a tooltip", async () => {
    const onIndexChange = jest.fn();
    renderBar({ lockedReason: LOCKED, onIndexChange });

    for (const arrow of [previous(), next()]) {
      expect(arrow).toHaveAttribute("aria-disabled", "true");
      // Not disabled: a keyboard user can reach it and hear why.
      expect(arrow).toBeEnabled();
      expect(arrow).toHaveAccessibleDescription(LOCKED);
    }
    fireEvent.keyDown(bar(), { key: "ArrowRight" });
    fireEvent.keyDown(bar(), { key: "ArrowLeft" });
    fireEvent.click(next());
    fireEvent.click(previous());
    expect(onIndexChange).not.toHaveBeenCalled();

    act(() => next().focus());
    expect(next()).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(LOCKED);
  });

  it("at an end the arrow is disabled outright, also with a lock", () => {
    renderBar({ index: 0, lockedReason: LOCKED });
    expect(previous()).toBeDisabled();
    expect(next()).toBeEnabled();
    expect(next()).toHaveAttribute("aria-disabled", "true");
  });

  it("never moves for a waiting › press while it is hidden under a dialog (aria-hidden)", () => {
    const onIndexChange = jest.fn();
    const props = { total: 58, company: "Mercado Libre", index: 4, loaded: 5, title: "Engineer 5", onIndexChange, onLoadMore: jest.fn() };
    const view = (hidden: boolean, loaded: number) => (
      <div aria-hidden={hidden ? "true" : undefined}>
        <JobStackBar {...props} loaded={loaded} />
      </div>
    );
    const { rerender } = render(view(false, 5));
    fireEvent.click(next());

    // A dialog opened over the drawer hides it from assistive technology; then the jobs come.
    rerender(view(true, 5));
    rerender(view(true, 20));
    expect(onIndexChange).not.toHaveBeenCalled();
    rerender(view(false, 20));
    expect(onIndexChange).not.toHaveBeenCalled();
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
