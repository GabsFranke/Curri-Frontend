import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import { listSavedJobs, type SavedJob } from "@/lib/api/applications";
import { hidePosting, markSeen, savePosting, unhidePosting, unmarkApplied, unsavePosting } from "@/lib/api/jobs";
import { useJobStateActions } from "@/components/dashboard/views/jobs-for-you/hooks/useJobStateActions";
import { useSavedJobs } from "../useSavedJobs";

jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  listSavedJobs: jest.fn(),
}));
jest.mock("@/lib/api/jobs", () => ({
  savePosting: jest.fn(),
  unsavePosting: jest.fn(),
  hidePosting: jest.fn(),
  unhidePosting: jest.fn(),
  markSeen: jest.fn(),
  markApplied: jest.fn(),
  unmarkApplied: jest.fn(),
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const mockList = listSavedJobs as jest.MockedFunction<typeof listSavedJobs>;
const mockUnsave = unsavePosting as jest.MockedFunction<typeof unsavePosting>;

const makeJob = (postingId: string, company: string): SavedJob => ({
  posting_id: postingId,
  title: "Frontend Engineer",
  company,
  location: "Remote",
  is_remote: true,
  url: `https://jobs.example.com/${postingId}`,
  saved_at: "2026-10-12T10:00:00.000Z",
  match_tier: null,
  match_overall: null,
  tailored_cv_id: null,
});

const STRIPE = makeJob("p1", "Stripe");
const LINEAR = makeJob("p2", "Linear");

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

/** A Jobs For You feed page and a posting's detail, as Jobs For You keys them. */
const loadFeed = jest.fn();
const loadPosting = jest.fn();

/** The saved jobs, Jobs For You's state actions, a feed page and p1's detail, on one cache. */
const setup = () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
  );
  return renderHook(
    () => ({
      saved: useSavedJobs(),
      actions: useJobStateActions(),
      feed: useSWR(["jobs-feed", "{}"], loadFeed),
      posting: useSWR(["jobs-posting", "p1"], loadPosting),
    }),
    { wrapper }
  ).result;
};

const companies = (result: ReturnType<typeof setup>) => result.current.saved.savedJobs.map((job) => job.company);

beforeEach(() => {
  jest.resetAllMocks();
  mockList.mockResolvedValue([STRIPE, LINEAR]);
  // Shaped as a feed page and a posting's detail: the state actions patch them.
  loadFeed.mockResolvedValue({ items: [], total: 0 });
  loadPosting.mockResolvedValue({
    postingId: "p1",
    isNew: false,
    state: { seenAt: null, savedAt: "2026-10-12T10:00:00.000Z", hiddenAt: null, appliedAt: null },
  });
});

describe("useSavedJobs", () => {
  it("loads the saved jobs", async () => {
    const result = setup();
    expect(result.current.saved.isLoading).toBe(true);

    await waitFor(() => expect(companies(result)).toEqual(["Stripe", "Linear"]));
    expect(result.current.saved.isLoading).toBe(false);
  });

  it("takes a job out at once when it is removed from the saved jobs, and keeps it out", async () => {
    const result = setup();
    await waitFor(() => expect(companies(result)).toEqual(["Stripe", "Linear"]));
    const request = deferred<Awaited<ReturnType<typeof unsavePosting>>>();
    mockUnsave.mockReturnValue(request.promise);

    let removed!: Promise<boolean>;
    act(() => {
      removed = result.current.saved.unsave(STRIPE);
    });
    expect(companies(result)).toEqual(["Linear"]);
    expect(mockUnsave).toHaveBeenCalledWith("p1");

    await act(async () => {
      request.resolve({ postingId: "p1", state: {} as never });
      await expect(removed).resolves.toBe(true);
    });
    expect(companies(result)).toEqual(["Linear"]);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    // Jobs For You shows the job unsaved.
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadPosting).toHaveBeenCalledTimes(2));
  });

  it("brings the job back and says so when removing it fails", async () => {
    const result = setup();
    await waitFor(() => expect(companies(result)).toEqual(["Stripe", "Linear"]));
    mockUnsave.mockRejectedValue(new Error("500"));

    let removed = true;
    await act(async () => {
      removed = await result.current.saved.unsave(STRIPE);
    });

    expect(removed).toBe(false);
    expect(companies(result)).toEqual(["Stripe", "Linear"]);
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      "Could not remove Stripe from your saved jobs. Please try again.",
      "error"
    );
  });

  it("loads again when Jobs For You saves or hides a job, not when it only marks one seen", async () => {
    (savePosting as jest.Mock).mockResolvedValue({ postingId: "p3", state: {} });
    (hidePosting as jest.Mock).mockResolvedValue({ postingId: "p2", state: {} });
    (markSeen as jest.Mock).mockResolvedValue({ postingId: "p2", state: {} });
    const result = setup();
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(1));

    act(() => result.current.actions.markSeen("p2"));
    await waitFor(() => expect(markSeen).toHaveBeenCalledTimes(1));
    await act(async () => undefined);
    expect(mockList).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.actions.save("p3");
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));

    await act(async () => {
      await result.current.actions.hide("p2");
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(3));
  });

  it("loads again when Jobs For You unsaves, unhides or marks a job not applied, and when the apply panel marks it applied", async () => {
    (unsavePosting as jest.Mock).mockResolvedValue({ postingId: "p1", state: {} });
    (unhidePosting as jest.Mock).mockResolvedValue({ postingId: "p3", state: {} });
    (unmarkApplied as jest.Mock).mockResolvedValue({ postingId: "p3", state: {} });
    const result = setup();
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(1));

    await act(async () => {
      await result.current.actions.unsave("p1");
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));

    await act(async () => {
      await result.current.actions.unhide("p3");
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(3));

    await act(async () => {
      await result.current.actions.unmarkApplied("p3");
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(4));

    await act(async () => {
      await result.current.actions.applyState("p3", {
        firstFoundAt: null,
        lastFoundAt: null,
        seenAt: null,
        savedAt: "2026-10-12T10:00:00.000Z",
        hiddenAt: null,
        appliedAt: "2026-10-20T10:00:00.000Z",
        tailoredCvId: null,
      } as never);
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(5));
  });
});
