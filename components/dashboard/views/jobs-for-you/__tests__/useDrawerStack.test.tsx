import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import type { FeedItem } from "@/types/jobs.types";
import type { FeedStackView } from "../hooks/useFeedStacks";
import { useDrawerStack, type DrawerStackInput } from "../hooks/useDrawerStack";

const JOB_A = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";
const JOB_B = "1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
const JOB_C = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";

const item = (postingId: string, title: string): FeedItem => ({
  postingId,
  job: {
    id: postingId,
    source: "fixture",
    title,
    company: "Acme",
    description: "Snippet",
    url: "https://example.com/job",
    location: "Berlin",
    postedDate: "2026-10-05T00:00:00.000Z",
  },
  state: {
    firstFoundAt: "2026-10-01T00:00:00.000Z",
    lastFoundAt: "2026-10-01T00:00:00.000Z",
    seenAt: null,
    savedAt: null,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
  },
  isNew: false,
  isStale: false,
  providerLastSeenAt: "2026-10-07T00:00:00.000Z",
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
});

const A = item(JOB_A, "Engineer A");
const B = item(JOB_B, "Engineer B");
const C = item(JOB_C, "Engineer C");

const stackOf = (items: FeedItem[], index = 0): FeedStackView => ({
  key: "acme",
  company: "Acme",
  total: items.length,
  items,
  index,
  loadingMore: false,
  loadMoreFailed: false,
});

/** The hook's drawer job, and its stack bar as the drawer shows it. */
function Harness(input: DrawerStackInput) {
  const { drawerJob, drawerFallback, renderStackBar } = useDrawerStack(input);
  return (
    <>
      <output aria-label="Drawer job">{drawerJob ?? "none"}</output>
      <output aria-label="Fallback">{drawerFallback?.job.title ?? "none"}</output>
      {renderStackBar()}
    </>
  );
}

const setup = (job: string | null, stacks: FeedStackView[], replaceJobIfShowing = jest.fn(() => true)) => {
  const show = jest.fn();
  const loadMore = jest.fn();
  const inputFor = (nextJob: string | null, nextStacks: FeedStackView[]): DrawerStackInput => ({
    job: nextJob,
    replaceJobIfShowing,
    results: {
      stacks: nextStacks,
      items: nextStacks.flatMap((stack) => stack.items),
      feedStacks: { show, loadMore },
      stackListId: "list",
    },
  });
  const view = render(<Harness {...inputFor(job, stacks)} />);
  const rerenderWith = (nextJob: string | null, nextStacks: FeedStackView[] = stacks) =>
    view.rerender(<Harness {...inputFor(nextJob, nextStacks)} />);
  return { show, loadMore, replaceJobIfShowing, rerenderWith };
};

const drawerJob = () => screen.getByRole("status", { name: "Drawer job" }).textContent;
const next = () => fireEvent.click(screen.getByRole("button", { name: "Next job at Acme" }));

describe("useDrawerStack", () => {
  it("without keep shows the live stack: the bar goes once the job leaves the list", () => {
    const { rerenderWith } = setup(JOB_B, [stackOf([A, B, C])]);
    expect(screen.getByText(/2 of 3 jobs at/)).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Fallback" })).toHaveTextContent("Engineer B");

    // B left the list (e.g. Hide viewed): no kept stack without `keep`, so no bar.
    rerenderWith(JOB_B, [stackOf([A, C])]);
    expect(screen.queryByText(/of \d+ jobs at/)).not.toBeInTheDocument();
    expect(drawerJob()).toBe(JOB_B);
  });

  it("builds a quick second press on the first before the URL catches up", () => {
    const { show, replaceJobIfShowing, rerenderWith } = setup(JOB_A, [stackOf([A, B, C])]);

    next();
    expect(replaceJobIfShowing).toHaveBeenLastCalledWith(JOB_A, JOB_B);
    expect(drawerJob()).toBe(JOB_B);
    expect(show).toHaveBeenLastCalledWith("acme", 1);

    // The URL still shows A: the second press moves on from B.
    next();
    expect(replaceJobIfShowing).toHaveBeenLastCalledWith(JOB_B, JOB_C);
    expect(drawerJob()).toBe(JOB_C);
    expect(show).toHaveBeenLastCalledWith("acme", 2);
    expect(screen.getByText(/3 of 3 jobs at/)).toBeInTheDocument();

    // The URL shows the first move, then the second: the drawer stays on C throughout.
    rerenderWith(JOB_B);
    expect(drawerJob()).toBe(JOB_C);
    rerenderWith(JOB_C);
    expect(drawerJob()).toBe(JOB_C);
  });

  it("does nothing for a move once the drawer closed", () => {
    // The drawer closed meanwhile: the URL no longer shows A, so the move is refused.
    const { show, replaceJobIfShowing, rerenderWith } = setup(
      JOB_A,
      [stackOf([A, B, C])],
      jest.fn(() => false)
    );

    next();
    expect(replaceJobIfShowing).toHaveBeenCalledWith(JOB_A, JOB_B);
    expect(drawerJob()).toBe(JOB_A);
    expect(show).not.toHaveBeenCalled();

    rerenderWith(null);
    expect(drawerJob()).toBe("none");
    expect(screen.queryByText(/of \d+ jobs at/)).not.toBeInTheDocument();
  });
});
