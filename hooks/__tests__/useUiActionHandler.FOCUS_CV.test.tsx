/**
 * FOCUS_CV: revalidates every CV key without emptying the cache, then opens the CV.
 * An open CV is also read again and its language and section titles synced into the editor.
 */

import { renderHook, waitFor } from "@testing-library/react";
import { mutate } from "swr";
import { useUiActionHandler } from "../useUiActionHandler";
import { isCvListKey } from "../useCvList";
import { useUiStore } from "@/store/uiStore";
import { UiAction } from "@/lib/api/agent";
import logger from "@/lib/logger";

jest.mock("swr", () => ({ ...jest.requireActual("swr"), mutate: jest.fn() }));
jest.mock("@/store/uiStore");
jest.mock("@/lib/logger", () => ({ __esModule: true, default: { debug: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
const mockGetDocumentState = jest.fn();
const mockSyncServerFields = jest.fn();
jest.mock("@/store/documentEditingStore/documentEditingStore", () => ({
  useDocumentEditingStore: Object.assign(jest.fn(), {
    getState: () => ({
      updateDocument: jest.fn(),
      getDocumentState: mockGetDocumentState,
      syncServerFields: mockSyncServerFields,
    }),
  }),
}));
jest.mock("@/store/cvViewStore", () => ({
  useCvViewStore: jest.fn(() => ({ optimisticallyUpdateCvData: jest.fn() })),
}));
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));

const mockMutate = mutate as jest.Mock;

describe("useUiActionHandler - FOCUS_CV", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMutate.mockReset();
    mockGetDocumentState.mockReset();
    const showSnackbar = jest.fn();
    (useUiStore as unknown as jest.Mock).mockImplementation((select: (state: unknown) => unknown) => select({ showSnackbar }));
  });

  it("revalidates the CV keys with no data argument and opens the CV", () => {
    const { result } = renderHook(() => useUiActionHandler("test-session"));
    const uiAction: UiAction = { id: "focus-1", type: "FOCUS_CV", payload: { cvId: "cv-1" } };

    expect(result.current.processUiAction(uiAction)).toBe(true);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0]).toEqual([isCvListKey]);
    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1");
  });

  it("revalidates an open CV and syncs the fresh copy into the editor", async () => {
    const fresh = { id: "cv-1", language: "es", updated_at: "2026-11-14T10:00:00.000Z" };
    mockGetDocumentState.mockReturnValue({ id: "cv-1" });
    mockMutate.mockResolvedValue(fresh);
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    expect(result.current.processUiAction({ id: "focus-2", type: "FOCUS_CV", payload: { cvId: "cv-1" } })).toBe(true);

    expect(mockMutate).toHaveBeenCalledWith("/api/v1/cvs/cv-1/view");
    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1");
    await waitFor(() => expect(mockSyncServerFields).toHaveBeenCalledWith("cv-1", fresh));
  });

  it("syncs nothing when the revalidation gives no data, and survives a failure", async () => {
    mockGetDocumentState.mockReturnValue({ id: "cv-1" });
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    mockMutate.mockImplementation((key: unknown) => (typeof key === "string" ? Promise.resolve(undefined) : undefined));
    result.current.processUiAction({ id: "focus-3", type: "FOCUS_CV", payload: { cvId: "cv-1" } });
    mockMutate.mockImplementation((key: unknown) => (typeof key === "string" ? Promise.reject(new Error("offline")) : undefined));
    expect(result.current.processUiAction({ id: "focus-4", type: "FOCUS_CV", payload: { cvId: "cv-1" } })).toBe(true);

    await waitFor(() => expect(logger.error).toHaveBeenCalledTimes(1));
    expect(mockSyncServerFields).not.toHaveBeenCalled();
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it("does not read a CV again when it is not open in the editor", () => {
    mockGetDocumentState.mockReturnValue(undefined);
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    result.current.processUiAction({ id: "focus-5", type: "FOCUS_CV", payload: { cvId: "cv-1" } });

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0]).toEqual([isCvListKey]);
    expect(mockSyncServerFields).not.toHaveBeenCalled();
  });
});
