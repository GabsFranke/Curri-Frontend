import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig, useSWRConfig } from "swr";
import { fetcherCvs } from "@/lib/swrFetchers";
import { CV_LIST_KEY, isCvListKey, useCvList } from "../useCvList";

jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const cv = (id: string) => ({
  id,
  auth0_user_id: "user-1",
  cv_name: `CV ${id}`,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig>
);

describe("isCvListKey", () => {
  it("matches the list and every key of a single CV", () => {
    expect(isCvListKey(CV_LIST_KEY)).toBe(true);
    expect(isCvListKey("/api/v1/cvs/cv-1/view")).toBe(true);
    expect(isCvListKey("/api/v1/cvs/cv-1/applications")).toBe(true);
  });

  it("ignores other keys", () => {
    expect(isCvListKey("/api/v1/templates")).toBe(false);
    expect(isCvListKey(["/api/v1/cvs", 1])).toBe(false);
    expect(isCvListKey(null)).toBe(false);
  });
});

describe("useCvList", () => {
  beforeEach(() => jest.clearAllMocks());

  it("fetches the CV list key", async () => {
    mockFetcherCvs.mockResolvedValue([cv("1")] as never);

    const { result } = renderHook(() => useCvList(), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(mockFetcherCvs).toHaveBeenCalledWith(CV_LIST_KEY);
  });

  it("keeps the cached list while mutate(isCvListKey) revalidates it", async () => {
    mockFetcherCvs.mockResolvedValueOnce([cv("1")] as never);
    let resolveSecond: (value: never) => void = () => undefined;
    mockFetcherCvs.mockImplementationOnce(
      () => new Promise((resolve) => (resolveSecond = resolve as (value: never) => void))
    );

    const { result } = renderHook(() => ({ list: useCvList(), config: useSWRConfig() }), { wrapper });
    await waitFor(() => expect(result.current.list.data).toHaveLength(1));

    act(() => {
      void result.current.config.mutate(isCvListKey);
    });

    await waitFor(() => expect(mockFetcherCvs).toHaveBeenCalledTimes(2));
    // No data argument: the old list stays until the new one arrives.
    expect(result.current.list.data).toHaveLength(1);

    await act(async () => resolveSecond([cv("1"), cv("2")] as never));
    await waitFor(() => expect(result.current.list.data).toHaveLength(2));
  });
});
