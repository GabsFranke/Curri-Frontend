import React from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type { BoardStats } from "@/types/jobs.types";
import { useBoardStats } from "../hooks/useBoardStats";

jest.mock("@/lib/api/jobs");

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const STATS: BoardStats = {
  jobs: 21509,
  companies: 1966,
  checkedAt: "2026-10-15T06:30:00.000Z",
  computedAt: "2026-10-15T20:00:00.000Z",
};

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

beforeEach(() => {
  jest.clearAllMocks();
});

describe("useBoardStats", () => {
  it("gives the board's stats once they load", async () => {
    api.getBoardStats.mockResolvedValue(STATS);

    const { result } = renderHook(() => useBoardStats(), { wrapper });

    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toEqual(STATS));
  });

  it.each([
    ["an answer with no companies count", { jobs: 3, checkedAt: null, computedAt: STATS.computedAt }],
    ["a count as text", { ...STATS, jobs: "21509" }],
    ["an empty board", { ...STATS, jobs: 0, companies: 0 }],
  ])("gives nothing for %s", async (_label, body) => {
    api.getBoardStats.mockResolvedValue(body as unknown as BoardStats);

    const { result } = renderHook(() => useBoardStats(), { wrapper });

    await waitFor(() => expect(api.getBoardStats).toHaveBeenCalledTimes(1));
    // The answer has been read (and refused) by the time SWR settles.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current).toBeUndefined();
  });

  it("asks for nothing when it is off", async () => {
    api.getBoardStats.mockResolvedValue(STATS);

    const { result } = renderHook(() => useBoardStats(false), { wrapper });

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(api.getBoardStats).not.toHaveBeenCalled();
    expect(result.current).toBeUndefined();
  });

  it("gives nothing when the request fails, and does not ask again by itself", async () => {
    api.getBoardStats.mockRejectedValue(Object.assign(new Error("503"), { statusCode: 503 }));

    const { result } = renderHook(() => useBoardStats(), { wrapper });

    await waitFor(() => expect(api.getBoardStats).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current).toBeUndefined();
    expect(api.getBoardStats).toHaveBeenCalledTimes(1);
  });
});
