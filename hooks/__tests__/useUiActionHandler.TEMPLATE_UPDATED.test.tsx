/**
 * TEMPLATE_UPDATED: revalidates the template and its composed form without emptying them, then replaces the
 * editing store's copy with the fresh one as the new baseline (Curri changed it). It runs against the real
 * SWR cache with the template's hooks mounted: a mocked `mutate` hides what lands in the cache.
 */

import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR from "swr";
import { useUiActionHandler } from "../useUiActionHandler";
import { templateKey } from "../useTemplateData";
import { composedKey } from "../useComposedTemplate";
import { useUiStore } from "@/store/uiStore";
import { UiAction } from "@/lib/api/agent";

jest.mock("@/store/uiStore");
const mockGetDocumentState = jest.fn();
const mockRefreshDocument = jest.fn();
const mockInitializeDocument = jest.fn();
jest.mock("@/store/documentEditingStore/documentEditingStore", () => ({
  useDocumentEditingStore: Object.assign(jest.fn(), {
    getState: () => ({
      updateDocument: jest.fn(),
      getDocumentState: mockGetDocumentState,
      refreshDocument: mockRefreshDocument,
      initializeDocument: mockInitializeDocument,
    }),
  }),
}));
jest.mock("@/store/cvViewStore", () => ({
  useCvViewStore: Object.assign(jest.fn(), { getState: () => ({ optimisticallyUpdateCvData: jest.fn() }) }),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const OLD = { id: "tpl-1", style_variables: { colors: { primary: "#000000" } } };
const FRESH = { id: "tpl-1", style_variables: { colors: { primary: "#111111" } } };
const action: UiAction = { id: "tpl-update-1", type: "TEMPLATE_UPDATED", payload: { templateId: "tpl-1" } };

/** Mounts the hooks an open template workspace has on the template and returns what each rendered. */
const mountTemplateHooks = (fetcher: jest.Mock) => {
  const seen: unknown[] = [];
  const hook = renderHook(() => {
    const template = useSWR(templateKey("tpl-1"), fetcher, { dedupingInterval: 0 });
    useSWR(composedKey("tpl-1"), fetcher, { dedupingInterval: 0 });
    seen.push(template.data);
    return template;
  });
  return { hook, seen };
};

describe("useUiActionHandler - TEMPLATE_UPDATED", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const showSnackbar = jest.fn();
    (useUiStore as unknown as jest.Mock).mockImplementation((select: (state: unknown) => unknown) => select({ showSnackbar }));
  });

  it("keeps the template in the cache while it refetches and replaces the editing copy as the new baseline", async () => {
    mockGetDocumentState.mockReturnValue({ id: "tpl-1" });
    const fetcher = jest.fn().mockResolvedValueOnce(OLD).mockResolvedValueOnce(OLD).mockResolvedValue(FRESH);
    const { hook, seen } = mountTemplateHooks(fetcher);
    await waitFor(() => expect(hook.result.current.data).toEqual(OLD));
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    act(() => {
      expect(result.current.processUiAction(action)).toBe(true);
    });

    await waitFor(() => expect(mockRefreshDocument).toHaveBeenCalledTimes(1));
    expect(mockRefreshDocument).toHaveBeenCalledWith("tpl-1", FRESH, { rebase: true });
    await waitFor(() => expect(hook.result.current.data).toEqual(FRESH));
    // From its first load on, the template never rendered as empty.
    expect(seen.slice(seen.indexOf(OLD)).every((data) => data !== undefined)).toBe(true);
    expect(mockInitializeDocument).not.toHaveBeenCalled();
  });

  it("leaves the editing store alone when the template is not open there", async () => {
    mockGetDocumentState.mockReturnValue(undefined);
    const fetcher = jest.fn().mockResolvedValue(FRESH);
    const { hook } = mountTemplateHooks(fetcher);
    await waitFor(() => expect(hook.result.current.data).toEqual(FRESH));
    const { result } = renderHook(() => useUiActionHandler("test-session"));

    act(() => {
      result.current.processUiAction(action);
    });

    await waitFor(() => expect(mockGetDocumentState).toHaveBeenCalledWith("tpl-1"));
    expect(mockRefreshDocument).not.toHaveBeenCalled();
    expect(mockInitializeDocument).not.toHaveBeenCalled();
  });
});
