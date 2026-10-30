import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { axiosInstance } from "@/lib/api/client";
import { SAVED_GAPS_KEY, useSavedGaps } from "../useSavedGaps";

jest.mock("@/lib/api/client", () => ({ axiosInstance: { get: jest.fn() } }));

const get = axiosInstance.get as jest.Mock;
const GAP = { text: "Node.js", kind: "must", count: 1, jobs: [{ postingId: "p1", title: "Engineer", company: "Acme" }] };

// A fresh cache per test, no retries.
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false, dedupingInterval: 0 }}>{children}</SWRConfig>
);

describe("useSavedGaps", () => {
  it("reads the gaps of the saved jobs", async () => {
    get.mockResolvedValue({ data: [GAP] });

    const { result } = renderHook(() => useSavedGaps(), { wrapper });

    await waitFor(() => expect(result.current.gaps).toEqual([GAP]));
    expect(get).toHaveBeenCalledWith(SAVED_GAPS_KEY);
    expect(SAVED_GAPS_KEY).toBe("/api/v1/dashboard/jobs/saved/gaps");
  });

  it("reports a failure with no gaps, and Retry asks again", async () => {
    get.mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue({ data: [GAP] });

    const { result } = renderHook(() => useSavedGaps(), { wrapper });

    await waitFor(() => expect(result.current.error?.message).toBe("Network Error"));
    expect(result.current.gaps).toEqual([]);

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.gaps).toEqual([GAP]));
    expect(result.current.error).toBeUndefined();
  });
});
