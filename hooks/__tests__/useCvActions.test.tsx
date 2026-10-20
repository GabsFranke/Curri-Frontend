import React from "react";
import { act, renderHook } from "@testing-library/react";
import { SWRConfig } from "swr";
import { usePathname, useRouter } from "next/navigation";
import { useCvActions } from "../useCvActions";
import {
  APPLICATIONS_PATH,
  MY_CVS_PATH,
  cvPath,
} from "@/components/dashboard/cv-management/cvRoutes";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const mockApi = {
  deleteCv: jest.fn(() => Promise.resolve()),
  archiveCv: jest.fn(() => Promise.resolve()),
};
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => mockApi }));

const mockPush = jest.fn();

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
);

/** Open tabs in order; the last one is focused and active. */
const openTabs = (...ids: string[]) => {
  useCvViewStore.setState({ openCvIds: ids, tabHistory: ids, cvGenerationStatus: {} });
  const focused = ids[ids.length - 1];
  useActiveDocumentStore.setState({ activeDocument: focused ? { id: focused, type: "cv" } : null });
};

const setup = (pathname: string) => {
  (usePathname as jest.Mock).mockReturnValue(pathname);
  return renderHook(() => useCvActions(), { wrapper }).result;
};

beforeEach(() => {
  jest.clearAllMocks();
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
});

describe("useCvActions removal", () => {
  it("moves to the next tab when the deleted CV is the one on screen", async () => {
    openTabs("b", "a");
    const result = setup(cvPath("a"));

    await act(() => result.current.deleteCv("a"));

    expect(useCvViewStore.getState().openCvIds).toEqual(["b"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "b", type: "cv" });
    expect(mockPush).toHaveBeenCalledWith(cvPath("b"));
  });

  it("lands on All CVs when the CV on screen was the last tab", async () => {
    openTabs("a");
    const result = setup(cvPath("a"));

    await act(() => result.current.archiveCv("a"));

    expect(useCvViewStore.getState().openCvIds).toEqual([]);
    expect(useActiveDocumentStore.getState().activeDocument).toBeNull();
    expect(mockPush).toHaveBeenCalledWith(MY_CVS_PATH);
  });

  it.each([
    ["the All CVs gallery", MY_CVS_PATH],
    ["the Applications page", APPLICATIONS_PATH],
  ])("switches the active CV to the next tab without navigating from %s", async (_label, pathname) => {
    openTabs("b", "a");
    const result = setup(pathname);

    await act(() => result.current.deleteCv("a"));

    expect(useCvViewStore.getState().openCvIds).toEqual(["b"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "b", type: "cv" });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("stays on another CV's tab when the removed CV is not on screen", async () => {
    openTabs("a", "b");
    const result = setup(cvPath("b"));

    await act(() => result.current.archiveCv("a"));

    expect(useCvViewStore.getState().openCvIds).toEqual(["b"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "b", type: "cv" });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("leaves a template being edited as the active document", async () => {
    // On a template with CV tab "b" open, CV "a" is deleted from the CV List panel.
    openTabs("b");
    useActiveDocumentStore.setState({ activeDocument: { id: "t1", type: "template" } });
    const result = setup("/dashboard/cv-templates/t1");

    await act(() => result.current.deleteCv("a"));

    expect(useCvViewStore.getState().openCvIds).toEqual(["b"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "t1", type: "template" });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("reads the active document after the request, not from the render", async () => {
    // CV "a" is active when the delete starts; the user opens template t1 before it ends.
    openTabs("b", "a");
    let finish: () => void = () => {};
    mockApi.deleteCv.mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    const result = setup(MY_CVS_PATH);

    await act(async () => {
      const pending = result.current.deleteCv("a");
      useActiveDocumentStore.setState({ activeDocument: { id: "t1", type: "template" } });
      finish();
      await pending;
    });

    expect(useCvViewStore.getState().openCvIds).toEqual(["b"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "t1", type: "template" });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("leaves another active CV alone when the removed CV is not open", async () => {
    openTabs("b");
    const result = setup(MY_CVS_PATH);

    await act(() => result.current.archiveCv("a"));

    expect(useCvViewStore.getState().openCvIds).toEqual(["b"]);
    expect(useActiveDocumentStore.getState().activeDocument).toEqual({ id: "b", type: "cv" });
    expect(mockPush).not.toHaveBeenCalled();
  });
});
