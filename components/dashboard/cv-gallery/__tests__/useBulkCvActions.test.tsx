import React from "react";
import { act, renderHook } from "@testing-library/react";
import { SWRConfig, useSWRConfig } from "swr";
import { bulkSummary, useBulkCvActions } from "../useBulkCvActions";
import { useSelection } from "@/hooks/useSelection";
import { isCvListKey } from "@/hooks/useCvList";
import { isApplicationsKey } from "@/hooks/useApplications";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCVManagementStore } from "@/store/cvManagementStore";

const mockBulkCvAction = jest.fn();
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ bulkCvAction: mockBulkCvAction }),
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const mockMutate = jest.fn();
jest.mock("swr", () => {
  const actual = jest.requireActual("swr");
  return { ...actual, useSWRConfig: jest.fn() };
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

/** The gallery's wiring: succeeded CVs leave the selection. */
const setup = (renderedIds: string[]) =>
  renderHook(
    () => {
      const selection = useSelection(renderedIds);
      const bulk = useBulkCvActions({ onSucceeded: (ids) => selection.setMany(ids, false) });
      return { selection, bulk };
    },
    { wrapper }
  ).result;

beforeEach(() => {
  jest.clearAllMocks();
  (useSWRConfig as jest.Mock).mockReturnValue({ mutate: mockMutate });
  useCvViewStore.setState({ openCvIds: ["a", "x"], tabHistory: ["x", "a"], cvGenerationStatus: {} });
  useActiveDocumentStore.setState({ activeDocument: { id: "a", type: "cv" } });
  useCVManagementStore.setState({ selectedCvId: "b" });
});

describe("useBulkCvActions", () => {
  it("makes one call, closes deleted tabs, clears the active document and the panel selection", async () => {
    mockBulkCvAction.mockResolvedValue({ succeeded: ["a", "b"], failed: [] });
    const result = setup(["a", "b"]);

    await act(() => result.current.bulk.run("delete", ["a", "b"]));

    expect(mockBulkCvAction).toHaveBeenCalledTimes(1);
    expect(mockBulkCvAction).toHaveBeenCalledWith("delete", ["a", "b"], undefined);
    expect(useCvViewStore.getState().openCvIds).toEqual(["x"]);
    expect(useActiveDocumentStore.getState().activeDocument).toBeNull();
    expect(useCVManagementStore.getState().selectedCvId).toBeNull();
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith("Deleted 2 CVs.", "success");
  });

  it("revalidates every CV key once, with no data argument", async () => {
    mockBulkCvAction.mockResolvedValue({ succeeded: ["a"], failed: [] });
    const result = setup(["a"]);

    await act(() => result.current.bulk.run("favorite", ["a"]));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(mockMutate).toHaveBeenCalledWith(isCvListKey);
    expect(mockMutate.mock.calls[0]).toHaveLength(1);
  });

  it("revalidates the applications after a delete only: they stay, without their CV", async () => {
    mockBulkCvAction.mockResolvedValue({ succeeded: ["a"], failed: [] });
    const result = setup(["a"]);

    await act(() => result.current.bulk.run("archive", ["a"]));
    expect(mockMutate).not.toHaveBeenCalledWith(isApplicationsKey);

    await act(() => result.current.bulk.run("delete", ["a"]));
    expect(mockMutate).toHaveBeenCalledWith(isApplicationsKey);
    expect(mockMutate.mock.calls.find(([key]) => key === isApplicationsKey)).toHaveLength(1);
  });

  it("archive closes tabs but keeps the panel selection; favorite touches neither", async () => {
    mockBulkCvAction.mockResolvedValue({ succeeded: ["a", "b"], failed: [] });
    const result = setup(["a", "b"]);

    await act(() => result.current.bulk.run("archive", ["a", "b"]));
    expect(useCvViewStore.getState().openCvIds).toEqual(["x"]);
    expect(useCVManagementStore.getState().selectedCvId).toBe("b");

    useCvViewStore.setState({ openCvIds: ["a"], tabHistory: ["a"] });
    useActiveDocumentStore.setState({ activeDocument: { id: "a", type: "cv" } });
    await act(() => result.current.bulk.run("favorite", ["a", "b"]));
    expect(useCvViewStore.getState().openCvIds).toEqual(["a"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "a", type: "cv" });
  });

  it("keeps the failed CVs selected and sums it up in one snackbar", async () => {
    mockBulkCvAction.mockResolvedValue({
      succeeded: ["a", "b"],
      failed: [{ id: "c", reason: "error" }],
    });
    const result = setup(["a", "b", "c"]);
    act(() => result.current.selection.selectAll());

    await act(() => result.current.bulk.run("delete", ["a", "b", "c"]));

    expect([...result.current.selection.selectedIds]).toEqual(["c"]);
    expect(useCvViewStore.getState().openCvIds).toEqual(["x"]);
    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith("Deleted 2 of 3 CVs. 1 failed.", "warning");
  });

  it("keeps everything selected and changes nothing when the request fails", async () => {
    mockBulkCvAction.mockRejectedValue(new Error("Network Error"));
    const result = setup(["a", "b"]);
    act(() => result.current.selection.selectAll());

    let response: unknown;
    await act(async () => {
      response = await result.current.bulk.run("delete", ["a", "b"]);
    });

    expect(response).toBeNull();
    expect([...result.current.selection.selectedIds].sort()).toEqual(["a", "b"]);
    expect(useCvViewStore.getState().openCvIds).toEqual(["a", "x"]);
    expect(mockMutate).not.toHaveBeenCalled();
    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not delete the CVs. Please try again.", "error");
    expect(result.current.bulk.running).toBe(false);
  });
});

describe("useBulkCvActions running", () => {
  it("sends more than 100 CVs in requests of 100, and counts a failed request's CVs as failed", async () => {
    const ids = Array.from({ length: 250 }, (_, index) => `cv-${index}`);
    mockBulkCvAction
      .mockImplementationOnce(async (_action: string, chunk: string[]) => ({ succeeded: chunk, failed: [] }))
      .mockRejectedValueOnce(new Error("500"))
      .mockImplementationOnce(async (_action: string, chunk: string[]) => ({ succeeded: chunk, failed: [] }));
    const result = setup(ids);
    act(() => result.current.selection.setMany(ids, true));

    let answer: Awaited<ReturnType<typeof result.current.bulk.run>> = null;
    await act(async () => {
      answer = await result.current.bulk.run("archive", ids);
    });

    expect(mockBulkCvAction.mock.calls.map(([, chunk]) => chunk)).toEqual([
      ids.slice(0, 100),
      ids.slice(100, 200),
      ids.slice(200),
    ]);
    expect(answer).toEqual({
      succeeded: [...ids.slice(0, 100), ...ids.slice(200)],
      failed: ids.slice(100, 200).map((id) => ({ id, reason: "error" })),
    });
    expect(mockShowSnackbar).toHaveBeenCalledWith("Archived 150 of 250 CVs. 100 failed.", "warning");
    // The failed CVs stay selected for a retry.
    expect([...result.current.selection.selectedIds]).toEqual(ids.slice(100, 200));
  });

  it("stays running until every overlapping request ends", async () => {
    let finishDelete: (value: unknown) => void = () => undefined;
    mockBulkCvAction
      .mockImplementationOnce(() => new Promise((resolve) => (finishDelete = resolve)))
      .mockResolvedValueOnce({ succeeded: ["c"], failed: [] });
    const result = setup(["a", "b", "c"]);

    let deleting: Promise<unknown> = Promise.resolve();
    act(() => {
      deleting = result.current.bulk.run("delete", ["a", "b"]);
    });
    expect(result.current.bulk.running).toBe(true);

    // A tile's Restore starts and ends while the delete still runs.
    await act(() => result.current.bulk.run("restore", ["c"]));
    expect(result.current.bulk.running).toBe(true);

    await act(async () => {
      finishDelete({ succeeded: ["a", "b"], failed: [] });
      await deleting;
    });
    expect(result.current.bulk.running).toBe(false);
  });
});

describe("bulkSummary", () => {
  it("says what happened to all, part or none of the CVs", () => {
    expect(bulkSummary("archive", 1, { succeeded: ["a"], failed: [] })).toBe("Archived 1 CV.");
    expect(bulkSummary("delete", 12, { succeeded: Array(10).fill("x"), failed: [{ id: "y", reason: "error" }, { id: "z", reason: "not_found" }] })).toBe(
      "Deleted 10 of 12 CVs. 2 failed."
    );
    expect(bulkSummary("favorite", 3, { succeeded: ["a", "b", "c"], failed: [] })).toBe("Added 3 CVs to favorites.");
    expect(bulkSummary("add_tags", 2, { succeeded: ["a"], failed: [{ id: "b", reason: "tag_limit" }] })).toBe(
      "Added tags to 1 of 2 CVs. 1 failed. A CV can have at most 30 tags."
    );
  });
});
