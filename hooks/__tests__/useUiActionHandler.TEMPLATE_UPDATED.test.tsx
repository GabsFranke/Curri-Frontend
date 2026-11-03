/**
 * TEMPLATE_UPDATED: revalidates the template, then replaces the editing store's copy with the fresh one as
 * the new baseline (Curri changed it), or opens it there when it is not in the store yet.
 */

import { renderHook, waitFor } from "@testing-library/react";
import { mutate } from "swr";
import { useUiActionHandler } from "../useUiActionHandler";
import { useUiStore } from "@/store/uiStore";
import { UiAction } from "@/lib/api/agent";

jest.mock("swr", () => ({ ...jest.requireActual("swr"), mutate: jest.fn() }));
jest.mock("@/store/uiStore");
const mockGetDocumentState = jest.fn();
const mockRefreshDocument = jest.fn();
const mockInitializeDocument = jest.fn();
jest.mock("@/store/documentEditingStore/documentEditingStore", () => ({
  useDocumentEditingStore: jest.fn(() => ({
    updateDocument: jest.fn(),
    getDocumentState: mockGetDocumentState,
    refreshDocument: mockRefreshDocument,
    initializeDocument: mockInitializeDocument,
  })),
}));
jest.mock("@/store/cvViewStore", () => ({
  useCvViewStore: jest.fn(() => ({ optimisticallyUpdateCvData: jest.fn() })),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const mockMutate = mutate as jest.Mock;
const FRESH = { id: "tpl-1", style_variables: { colors: { primary: "#111111" } } };
const action: UiAction = { id: "tpl-update-1", type: "TEMPLATE_UPDATED", payload: { templateId: "tpl-1" } };

describe("useUiActionHandler - TEMPLATE_UPDATED", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useUiStore as unknown as jest.Mock).mockReturnValue({ showSnackbar: jest.fn() });
    mockMutate.mockResolvedValue(FRESH);
  });

  it("replaces the template in the editing store as the new baseline", async () => {
    mockGetDocumentState.mockReturnValue({ id: "tpl-1" });
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    expect(result.current.processUiAction(action)).toBe(true);

    await waitFor(() => expect(mockRefreshDocument).toHaveBeenCalledTimes(1));
    expect(mockRefreshDocument).toHaveBeenCalledWith("tpl-1", FRESH, { rebase: true });
    expect(mockInitializeDocument).not.toHaveBeenCalled();
  });

  it("opens the template in the editing store when it is not there yet", async () => {
    mockGetDocumentState.mockReturnValue(undefined);
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    result.current.processUiAction(action);

    await waitFor(() => expect(mockInitializeDocument).toHaveBeenCalledWith("tpl-1", FRESH, "template"));
    expect(mockRefreshDocument).not.toHaveBeenCalled();
  });
});
