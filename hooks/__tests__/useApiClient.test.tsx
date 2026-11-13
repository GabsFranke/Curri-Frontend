import { renderHook } from "@testing-library/react";
import { useApiClient } from "../useApiClient";

let mockAuth: { user: unknown; error?: unknown; isLoading: boolean };
jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => mockAuth }));

const mockGetCvDownloadUrl = jest.fn();
jest.mock("@/lib/api", () => ({
  getCvDownloadUrl: (...args: unknown[]) => mockGetCvDownloadUrl(...args),
  updateCvContent: jest.fn(),
}));
jest.mock("@/lib/logger", () => ({ __esModule: true, default: { debug: jest.fn(), error: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth = { user: undefined, isLoading: true };
});

describe("useApiClient", () => {
  it("refuses a call while auth loads and while signed out", async () => {
    const { result, rerender } = renderHook(() => useApiClient());

    await expect(result.current.getCvDownloadUrl("cv-1")).rejects.toThrow("AuthLoading");

    mockAuth = { user: undefined, isLoading: false };
    rerender();
    await expect(result.current.getCvDownloadUrl("cv-1")).rejects.toThrow("UserNotAuthenticated");
    expect(mockGetCvDownloadUrl).not.toHaveBeenCalled();
  });

  it("lets a method kept from the first render work once auth has resolved", async () => {
    mockGetCvDownloadUrl.mockResolvedValue({ data: { url: "u" } });
    const { result, rerender } = renderHook(() => useApiClient());
    const kept = result.current.getCvDownloadUrl;

    mockAuth = { user: { sub: "auth0|1" }, isLoading: false };
    rerender();

    await expect(kept("cv-1")).resolves.toEqual({ data: { url: "u" } });
    expect(mockGetCvDownloadUrl).toHaveBeenCalledWith("cv-1");
  });

  it("keeps the identity of its methods across auth changes", () => {
    const { result, rerender } = renderHook(() => useApiClient());
    const first = result.current;

    mockAuth = { user: { sub: "auth0|1" }, isLoading: false };
    rerender();

    expect(result.current.getCvDownloadUrl).toBe(first.getCvDownloadUrl);
    expect(result.current.getBalance).toBe(first.getBalance);
    expect(result.current.isAuthenticated).toBe(true);
    expect(first.isAuthenticated).toBe(false);
  });
});
