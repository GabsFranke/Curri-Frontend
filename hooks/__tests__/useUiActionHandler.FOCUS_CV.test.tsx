/**
 * FOCUS_CV: revalidates every CV key without emptying the cache, then opens the CV.
 */

import { renderHook } from "@testing-library/react";
import { mutate } from "swr";
import { useUiActionHandler } from "../useUiActionHandler";
import { isCvListKey } from "../useCvList";
import { useUiStore } from "@/store/uiStore";
import { UiAction } from "@/lib/api/agent";

jest.mock("swr", () => ({ ...jest.requireActual("swr"), mutate: jest.fn() }));
jest.mock("@/store/uiStore");
jest.mock("@/store/documentEditingStore/documentEditingStore", () => ({
  useDocumentEditingStore: jest.fn(() => ({
    updateDocument: jest.fn(),
    getDocumentState: jest.fn(),
  })),
}));
jest.mock("@/store/cvViewStore", () => ({
  useCvViewStore: jest.fn(() => ({ optimisticallyUpdateCvData: jest.fn() })),
}));
jest.mock("../useChatSessionState", () => ({
  useChatSessionState: jest.fn(() => ({ setActiveAgentId: jest.fn() })),
}));
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));

const mockMutate = mutate as jest.Mock;

describe("useUiActionHandler - FOCUS_CV", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useUiStore as unknown as jest.Mock).mockReturnValue({ showSnackbar: jest.fn() });
  });

  it("revalidates the CV keys with no data argument and opens the CV", () => {
    const { result } = renderHook(() => useUiActionHandler("test-session"));
    const uiAction: UiAction = { id: "focus-1", type: "FOCUS_CV", payload: { cvId: "cv-1" } };

    expect(result.current.processUiAction(uiAction)).toBe(true);

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate.mock.calls[0]).toEqual([isCvListKey]);
    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-1");
  });
});
