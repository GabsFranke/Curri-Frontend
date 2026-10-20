import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { listSavedJobs, type SavedJob } from "@/lib/api/applications";
import { hidePosting, markSeen, savePosting, unsavePosting } from "@/lib/api/jobs";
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

/** The saved jobs and Jobs For You's state actions, on one cache. */
const setup = () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
  );
  return renderHook(() => ({ saved: useSavedJobs(), actions: useJobStateActions() }), { wrapper }).result;
};

const companies = (result: ReturnType<typeof setup>) => result.current.saved.savedJobs.map((job) => job.company);

beforeEach(() => {
  jest.resetAllMocks();
  mockList.mockResolvedValue([STRIPE, LINEAR]);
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
});
