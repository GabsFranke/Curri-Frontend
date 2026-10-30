import React, { useState } from "react";
import { act, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import JobCard from "../JobCard";
import JobCardStack, { type JobCardStackProps } from "../JobCardStack";
import type { JobListing } from "@/types/jobs.types";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

const jobAt = (index: number): JobListing => ({
  id: `job-${index}`,
  source: "fixture",
  title: `Engineer ${index + 1}`,
  company: "Mercado Libre",
  description: "Snippet",
  url: `https://example.com/jobs/${index}`,
  location: "Buenos Aires",
  postedDate: "2026-10-05T00:00:00.000Z",
});

type HarnessProps = Partial<Omit<JobCardStackProps, "children" | "index" | "onIndexChange">> & {
  start?: number;
  overlay?: React.ReactNode;
  onIndexChange?: (index: number) => void;
};

/** A stack of Mercado Libre jobs that moves when asked, like the view. */
function Harness({ start = 0, total = 58, overlay, onIndexChange, ...rest }: HarnessProps) {
  const [index, setIndex] = useState(start);
  return (
    <JobCardStack
      total={total}
      index={index}
      company="Mercado Libre"
      title={jobAt(index).title}
      onIndexChange={(next) => {
        onIndexChange?.(next);
        setIndex(next);
      }}
      {...rest}
    >
      {(header) => <JobCard job={jobAt(index)} header={header} onClick={jest.fn()} overlay={overlay} />}
    </JobCardStack>
  );
}

interface ControlledProps {
  index: number;
  loaded: number;
  shownKey: string;
  onIndexChange: (index: number) => void;
  overlay?: React.ReactNode;
}

/** A stack whose position and shown job only change from outside, as the view's do. */
const controlled = ({ index, loaded, shownKey, onIndexChange, overlay }: ControlledProps) => (
  <JobCardStack
    total={58}
    index={index}
    loaded={loaded}
    company="Mercado Libre"
    title={jobAt(index).title}
    shownKey={shownKey}
    onIndexChange={onIndexChange}
    onLoadMore={jest.fn()}
  >
    {(header) => <JobCard job={jobAt(index)} header={header} onClick={jest.fn()} overlay={overlay} />}
  </JobCardStack>
);

const liveRegion = () => document.querySelector("[aria-live='polite']") as HTMLElement;

const bar = () => screen.getByRole("group", { name: /jobs at Mercado Libre$/ });
const previous = () => screen.getByRole("button", { name: "Previous job at Mercado Libre" });
const next = () => screen.getByRole("button", { name: "Next job at Mercado Libre" });
const layers = (container: HTMLElement) => container.querySelectorAll("[data-stack-layer]");
/** The box around the shown card, which keeps the stack's height. */
const cardBox = () => screen.getByRole("article").parentElement as HTMLElement;

describe("JobCardStack", () => {
  it("renders one job as the plain card: no bar, no arrows, no cards behind", () => {
    const { container } = render(<Harness total={1} />);

    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /job at Mercado Libre/ })).not.toBeInTheDocument();
    expect(layers(container)).toHaveLength(0);
  });

  it("puts one card behind for 2 jobs and two for 3 or more", () => {
    const two = render(<Harness total={2} />);
    expect(layers(two.container)).toHaveLength(1);
    two.unmount();

    const three = render(<Harness total={3} />);
    expect(layers(three.container)).toHaveLength(2);
    three.unmount();

    const many = render(<Harness total={58} />);
    expect(layers(many.container)).toHaveLength(2);
    // The deepest (narrowest) first, so the nearer one paints over it: a deck seen from the front.
    const [deepest, nearer] = Array.from(layers(many.container));
    expect(deepest).toHaveStyle({ left: "24px", right: "24px", bottom: "0px" });
    expect(nearer).toHaveStyle({ left: "12px", right: "12px", bottom: "7px" });
  });

  it("keeps room for two cards behind at any count, so the cards' faces line up across a row", () => {
    for (const total of [1, 2, 58]) {
      const view = render(<Harness total={total} />);
      expect(cardBox().parentElement).toHaveStyle({ paddingBottom: "14px" });
      view.unmount();
    }
  });

  it("lays the page colour under a stacked card, so a dimmed (seen) card never shows the cards tucked behind it", () => {
    // The theme's page colour (`background.default`).
    const stacked = render(<Harness total={3} />);
    expect(cardBox()).toHaveStyle({ backgroundColor: appTheme.palette.background.default });
    stacked.unmount();

    // One job has no cards behind: the plain card keeps nothing under it.
    render(<Harness total={1} />);
    expect(cardBox()).not.toHaveStyle({ backgroundColor: "#fff" });
  });

  it("shows the bar on top of the card: the position, the stack's total and the company", () => {
    render(<Harness start={1} total={58} />);

    const card = screen.getByRole("article", { name: "Engineer 2" });
    expect(within(card).getByRole("group", { name: "2 of 58 jobs at Mercado Libre" })).toBeInTheDocument();
    // Above the title, so the arrows stay put whatever the card's height.
    const title = within(card).getByRole("heading", { name: "Engineer 2" });
    expect(bar().compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("disables the arrows at the ends (no wrap-around) and hands focus to the other arrow", () => {
    const onIndexChange = jest.fn();
    render(<Harness total={3} onIndexChange={onIndexChange} />);
    expect(previous()).toBeDisabled();
    expect(next()).toBeEnabled();

    next().focus();
    fireEvent.click(next());
    expect(screen.getByRole("group", { name: "2 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(next()).toHaveFocus();

    fireEvent.click(next());
    expect(screen.getByRole("group", { name: "3 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(next()).toBeDisabled();
    expect(previous()).toHaveFocus();
    expect(onIndexChange.mock.calls).toEqual([[1], [2]]);

    fireEvent.click(previous());
    fireEvent.click(previous());
    expect(previous()).toBeDisabled();
    expect(next()).toHaveFocus();
  });

  it("moves with the Left and Right keys while focus is in the bar", () => {
    const onIndexChange = jest.fn();
    render(<Harness total={3} onIndexChange={onIndexChange} />);

    fireEvent.keyDown(next(), { key: "ArrowRight" });
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    fireEvent.keyDown(bar(), { key: "ArrowRight" });
    expect(onIndexChange).toHaveBeenLastCalledWith(2);
    // At the end: nothing more to the right.
    fireEvent.keyDown(bar(), { key: "ArrowRight" });
    expect(onIndexChange).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(previous(), { key: "ArrowLeft" });
    expect(onIndexChange).toHaveBeenLastCalledWith(1);
    // Other keys are the browser's.
    fireEvent.keyDown(bar(), { key: "ArrowDown" });
    expect(onIndexChange).toHaveBeenCalledTimes(3);
  });

  it("leaves Left and Right with a modifier to the browser (Alt+Left is Back)", () => {
    const onIndexChange = jest.fn();
    render(<Harness start={1} total={3} onIndexChange={onIndexChange} />);

    for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"]) {
      // fireEvent returns false when the handler called preventDefault.
      expect(fireEvent.keyDown(next(), { key: "ArrowLeft", [modifier]: true })).toBe(true);
      expect(fireEvent.keyDown(next(), { key: "ArrowRight", [modifier]: true })).toBe(true);
    }
    expect(onIndexChange).not.toHaveBeenCalled();
    expect(bar()).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
  });

  it("says the new position and title in a polite live region after a move, and nothing before", () => {
    render(<Harness total={58} />);
    const region = liveRegion();
    expect(region).toHaveTextContent(/^$/);

    fireEvent.click(next());
    expect(region).toHaveTextContent("Job 2 of 58: Engineer 2");
  });

  it("says nothing when the shown job changes under the stack without a move here", () => {
    const onIndexChange = jest.fn();
    const { rerender } = render(controlled({ index: 0, loaded: 5, shownKey: "list-a|job-1", onIndexChange }));

    fireEvent.click(next());
    expect(onIndexChange).toHaveBeenCalledWith(1);
    rerender(controlled({ index: 1, loaded: 5, shownKey: "list-a|job-2", onIndexChange }));
    expect(liveRegion()).toHaveTextContent("Job 2 of 58: Engineer 2");

    // Another list: the stack starts over at its first job, silently.
    rerender(controlled({ index: 0, loaded: 5, shownKey: "list-b|job-1", onIndexChange }));
    expect(liveRegion()).toHaveTextContent(/^$/);
  });

  it("makes the bar inert under the card's overlay, so the panel never stays on a card that is not shown", () => {
    render(<Harness total={3} overlay={<div>Did you apply?</div>} />);

    expect(bar().closest("[inert]")).not.toBeNull();
    expect(screen.getByText("Did you apply?").closest("[inert]")).toBeNull();
  });

  it("does not shrink while flipping: it keeps the tallest card shown so far", () => {
    render(<Harness total={3} />);
    const box = cardBox();
    const setHeight = (height: number) => Object.defineProperty(box, "offsetHeight", { configurable: true, value: height });

    setHeight(320);
    fireEvent.click(next());
    expect(box).toHaveStyle({ minHeight: "320px" });

    // A shorter card next: the stack keeps its height.
    setHeight(200);
    fireEvent.click(next());
    expect(box).toHaveStyle({ minHeight: "320px" });

    setHeight(400);
    fireEvent.click(previous());
    expect(box).toHaveStyle({ minHeight: "400px" });
  });

  it("past the loaded jobs, › asks for more, waits with a spinner and moves once the next job comes", () => {
    const onLoadMore = jest.fn();
    const onIndexChange = jest.fn();
    const { rerender } = render(
      <Harness start={4} total={58} loaded={5} onLoadMore={onLoadMore} onIndexChange={onIndexChange} />
    );

    fireEvent.click(next());
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    expect(onIndexChange).not.toHaveBeenCalled();
    expect(next()).toHaveAttribute("aria-busy", "true");
    expect(within(next()).getByRole("progressbar")).toBeInTheDocument();
    // Still enabled (focus stays), and a second press only waits.
    expect(next()).toBeEnabled();
    fireEvent.click(next());
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    rerender(<Harness start={4} total={58} loaded={20} onLoadMore={onLoadMore} onIndexChange={onIndexChange} />);
    expect(onIndexChange).toHaveBeenCalledWith(5);
    expect(screen.getByRole("group", { name: "6 of 58 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(within(next()).queryByRole("progressbar")).not.toBeInTheDocument();
  });

  describe("a › press waiting for the next jobs applies only where it was made", () => {
    it("is dropped when another list comes and the stack starts over", () => {
      const onIndexChange = jest.fn();
      const { rerender } = render(controlled({ index: 4, loaded: 5, shownKey: "list-a|job-5", onIndexChange }));
      fireEvent.click(next());
      expect(next()).toHaveAttribute("aria-busy", "true");

      // New filters keep the cell mounted (the previous page shows while the next loads), at its first job.
      rerender(controlled({ index: 0, loaded: 5, shownKey: "list-b|job-1", onIndexChange }));
      rerender(controlled({ index: 0, loaded: 20, shownKey: "list-b|job-1", onIndexChange }));
      expect(onIndexChange).not.toHaveBeenCalled();
      expect(liveRegion()).toHaveTextContent(/^$/);
    });

    it("is dropped when the job it was made on goes (hidden) and another takes its place", () => {
      const onIndexChange = jest.fn();
      const { rerender } = render(controlled({ index: 4, loaded: 5, shownKey: "list-a|job-5", onIndexChange }));
      fireEvent.click(next());

      // Job 5 hidden: job 6 shows at the same position; then the batch lands.
      rerender(controlled({ index: 4, loaded: 5, shownKey: "list-a|job-6", onIndexChange }));
      expect(within(next()).queryByRole("progressbar")).not.toBeInTheDocument();
      rerender(controlled({ index: 4, loaded: 19, shownKey: "list-a|job-6", onIndexChange }));
      expect(onIndexChange).not.toHaveBeenCalled();
    });

    it("never moves the stack under the card's overlay (the Did you apply? panel)", () => {
      const onIndexChange = jest.fn();
      const panel = <div>Did you apply?</div>;
      const { rerender } = render(controlled({ index: 4, loaded: 5, shownKey: "list-a|job-5", onIndexChange }));
      fireEvent.click(next());

      // Apply opened the panel over the card while › waited; then the batch lands.
      rerender(controlled({ index: 4, loaded: 5, shownKey: "list-a|job-5", onIndexChange, overlay: panel }));
      rerender(controlled({ index: 4, loaded: 20, shownKey: "list-a|job-5", onIndexChange, overlay: panel }));
      expect(onIndexChange).not.toHaveBeenCalled();
      expect(screen.getByText("Did you apply?")).toBeInTheDocument();

      // Closed again: no move comes later either.
      rerender(controlled({ index: 4, loaded: 20, shownKey: "list-a|job-5", onIndexChange }));
      expect(onIndexChange).not.toHaveBeenCalled();
    });

    it("still moves when nothing changed while it waited", () => {
      const onIndexChange = jest.fn();
      const { rerender } = render(controlled({ index: 4, loaded: 5, shownKey: "list-a|job-5", onIndexChange }));
      fireEvent.click(next());

      rerender(controlled({ index: 4, loaded: 20, shownKey: "list-a|job-5", onIndexChange }));
      expect(onIndexChange).toHaveBeenCalledWith(5);
    });
  });

  it("says a failed load in the bar and lets › try again", () => {
    const onLoadMore = jest.fn();
    render(<Harness start={4} total={58} loaded={5} loadMoreFailed onLoadMore={onLoadMore} />);

    expect(within(bar()).getByRole("alert")).toHaveTextContent("Could not load more jobs from Mercado Libre.");
    expect(next()).toBeEnabled();
    expect(next()).not.toHaveAttribute("aria-busy");
    fireEvent.click(next());
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it("a press while the next jobs are on their way waits for them without asking again", () => {
    const onLoadMore = jest.fn();
    const onIndexChange = jest.fn();
    const { rerender } = render(
      <Harness start={4} total={58} loaded={5} loadingMore onLoadMore={onLoadMore} onIndexChange={onIndexChange} />
    );

    fireEvent.keyDown(next(), { key: "ArrowRight" });
    expect(onLoadMore).not.toHaveBeenCalled();
    expect(onIndexChange).not.toHaveBeenCalled();

    rerender(<Harness start={4} total={58} loaded={20} onLoadMore={onLoadMore} onIndexChange={onIndexChange} />);
    expect(onIndexChange).toHaveBeenCalledWith(5);
    expect(screen.getByRole("group", { name: "6 of 58 jobs at Mercado Libre" })).toBeInTheDocument();
  });

  it("shows the spinner on › while the next batch loads at the last loaded job", () => {
    render(<Harness start={4} total={58} loaded={5} loadingMore />);
    expect(within(next()).getByRole("progressbar")).toBeInTheDocument();
    act(() => previous().click());
    // One before the end of the loaded jobs: the next one is there.
    expect(within(next()).queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
