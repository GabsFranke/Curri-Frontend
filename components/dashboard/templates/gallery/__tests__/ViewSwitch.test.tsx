import React from "react";
import { act, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ViewSwitch, { useLoadGate } from "../ViewSwitch";

/** A view: its name, shown as a skeleton while `loading`. */
function View({ name, loading }: { name: string; loading: boolean }) {
  useLoadGate(loading);
  return <div>{loading ? `loading ${name}` : `view ${name}`}</div>;
}

const tree = (viewKey: string, loading: boolean, scrollKey = "all") => (
  <ThemeProvider theme={createAppTheme()}>
    <ViewSwitch viewKey={viewKey} scrollKey={scrollKey} homeKey="all" columns="1fr">
      <View name={viewKey} loading={loading} />
    </ViewSwitch>
  </ThemeProvider>
);

const settle = () => act(() => Promise.resolve());

describe("ViewSwitch", () => {
  it("shows a first view as it loads, skeleton and all", async () => {
    const { rerender } = render(tree("rows", true));
    await settle();
    expect(screen.getByText("loading rows")).toBeVisible();

    rerender(tree("rows", false));
    await settle();
    expect(screen.getByText("view rows")).toBeVisible();
  });

  it("keeps the previous view on screen while the next one loads, then swaps", async () => {
    const { rerender } = render(tree("rows", false));
    await settle();
    expect(screen.getByText("view rows")).toBeVisible();

    rerender(tree("grid", true));
    await settle();
    // the previous view stays, and the one that is loading is out of sight
    expect(screen.getByText("view rows")).toBeVisible();
    expect(screen.getByText("loading grid")).not.toBeVisible();

    rerender(tree("grid", false));
    await settle();
    expect(screen.queryByText("view rows")).not.toBeInTheDocument();
    expect(screen.getByText("view grid")).toBeVisible();
  });

  it("swaps at once when the next view has nothing to load", async () => {
    const { rerender } = render(tree("rows", false));
    await settle();

    rerender(tree("grid", false));
    await settle();

    expect(screen.queryByText("view rows")).not.toBeInTheDocument();
    expect(screen.getByText("view grid")).toBeVisible();
  });

  it("does not let the previous view be reached while the next loads", async () => {
    const { rerender } = render(tree("rows", false));
    await settle();
    rerender(tree("grid", true));
    await settle();

    expect(screen.getByText("view rows").parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("starts a new group at the top of the scrolling page, and keeps the place for a sort or filter", async () => {
    const scroller = document.createElement("div");
    scroller.style.overflowY = "auto";
    Object.defineProperty(scroller, "scrollHeight", { value: 2000, configurable: true });
    Object.defineProperty(scroller, "clientHeight", { value: 500, configurable: true });
    const scrollTo = jest.fn();
    scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
    document.body.appendChild(scroller);
    const { rerender } = render(tree("rows", false, "all"), { container: scroller.appendChild(document.createElement("div")) });
    await settle();

    rerender(tree("rows|sorted", false, "all"));
    await settle();
    expect(scrollTo).not.toHaveBeenCalled();

    rerender(tree("ats", false, "ats"));
    await settle();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    scroller.remove();
  });

  it("comes back to the rows at the place they were left, not at the top", async () => {
    const scroller = document.createElement("div");
    scroller.style.overflowY = "auto";
    Object.defineProperty(scroller, "scrollHeight", { value: 4000, configurable: true });
    Object.defineProperty(scroller, "clientHeight", { value: 500, configurable: true });
    const scrollTo = jest.fn();
    scroller.scrollTo = scrollTo as unknown as typeof scroller.scrollTo;
    document.body.appendChild(scroller);
    const { rerender } = render(tree("rows", false, "all"), { container: scroller.appendChild(document.createElement("div")) });
    await settle();

    // See all from a row far down the page
    scroller.scrollTop = 3200;
    rerender(tree("ats", true, "ats"));
    await settle();
    expect(scrollTo).not.toHaveBeenCalled();
    scroller.scrollTop = 0;
    rerender(tree("ats", false, "ats"));
    await settle();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0 });

    // A grid starts at the top, wherever the last grid was
    scroller.scrollTop = 150;
    rerender(tree("modern", false, "modern"));
    await settle();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 0 });

    rerender(tree("rows", false, "all"));
    await settle();
    expect(scrollTo).toHaveBeenLastCalledWith({ top: 3200 });
    scroller.remove();
  });
});
