import React from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import { usePathname, useRouter } from "next/navigation";
import { useCvActions, isPhotoRequired } from "../useCvActions";
import { ApiError } from "@/lib/api/client";
import { cvPhotoKey } from "@/lib/api/users";
import {
  APPLICATIONS_PATH,
  MY_CVS_PATH,
  cvPath,
} from "@/components/dashboard/cv-management/cvRoutes";
import { useCvViewStore } from "@/store/cvViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { APPLICATIONS_KEY, applicationKey } from "../useApplications";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const mockApi = {
  deleteCv: jest.fn(() => Promise.resolve()),
  archiveCv: jest.fn(() => Promise.resolve()),
  finalizeCvPdf: jest.fn(() => Promise.resolve({ data: {} })),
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

describe("useCvActions and applications", () => {
  const loadApplications = jest.fn();
  const loadApplication = jest.fn();

  const setupWithApplications = () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    loadApplications.mockResolvedValue([]);
    loadApplication.mockResolvedValue({ id: "x" });
    return renderHook(
      () => {
        useSWR(APPLICATIONS_KEY, loadApplications);
        useSWR(applicationKey("x"), loadApplication);
        return useCvActions();
      },
      { wrapper: ({ children }) => <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{children}</SWRConfig> }
    ).result;
  };

  it("reloads the applications and their details after a CV is deleted: they stay, without the CV", async () => {
    openTabs("b");
    const result = setupWithApplications();
    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(loadApplication).toHaveBeenCalledTimes(1));

    await act(() => result.current.deleteCv("a"));

    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadApplication).toHaveBeenCalledTimes(2));
  });

  it("leaves the applications alone when a CV is archived", async () => {
    openTabs("b");
    const result = setupWithApplications();
    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(1));

    await act(() => result.current.archiveCv("a"));

    expect(loadApplications).toHaveBeenCalledTimes(1);
  });
});

describe("useCvActions finalizeCv", () => {
  const PHOTO_MESSAGE = "This template needs your photo to export.";
  const photoRequired = () => new ApiError(PHOTO_MESSAGE, 409, { message: { message: PHOTO_MESSAGE, code: "PHOTO_REQUIRED" } });

  /** Runs a finalize that is refused with `error`: it throws it, inside act. */
  const refused = (finalize: () => Promise<unknown>, error: unknown) =>
    act(async () => {
      await expect(finalize()).rejects.toBe(error);
    });

  it("recognizes PHOTO_REQUIRED by its code, not by the status", () => {
    expect(isPhotoRequired(photoRequired())).toBe(true);
    expect(isPhotoRequired(new ApiError("Conflict", 409, { message: "Conflict" }))).toBe(false);
    expect(isPhotoRequired(new ApiError("Nope", 409, { message: { message: "Nope", code: "OTHER" } }))).toBe(false);
    expect(isPhotoRequired(new Error("x"))).toBe(false);
    expect(isPhotoRequired(null)).toBe(false);
  });

  it("warns with the server's message when the caller has no handler for PHOTO_REQUIRED, and still throws", async () => {
    const error = photoRequired();
    mockApi.finalizeCvPdf.mockRejectedValueOnce(error);
    const result = setup(MY_CVS_PATH);

    await refused(() => result.current.finalizeCv("a"), error);

    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(PHOTO_MESSAGE, "warning");
  });

  it("stays silent when the caller asks for the photo itself, and still throws", async () => {
    const error = photoRequired();
    mockApi.finalizeCvPdf.mockRejectedValueOnce(error);
    const result = setup(MY_CVS_PATH);

    await refused(() => result.current.finalizeCv("a", { photoPrompt: true }), error);

    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("keeps the error snackbar for any other failure, with or without a photo prompt", async () => {
    const error = new ApiError("Boom", 500, { message: "Boom" });
    mockApi.finalizeCvPdf.mockRejectedValueOnce(error).mockRejectedValueOnce(error);
    const result = setup(MY_CVS_PATH);

    await refused(() => result.current.finalizeCv("a"), error);
    await refused(() => result.current.finalizeCv("a", { photoPrompt: true }), error);

    expect(mockShowSnackbar).toHaveBeenCalledTimes(2);
    expect(mockShowSnackbar).toHaveBeenNthCalledWith(1, "Failed to finalize CV", "error");
    expect(mockShowSnackbar).toHaveBeenNthCalledWith(2, "Failed to finalize CV", "error");
  });

  it("says the server's words when the CV changed during the export, as a warning to try again", async () => {
    const message = "This CV changed while it was being exported. Try again.";
    const error = new ApiError(message, 409, { message: { message, code: "CV_CHANGED_DURING_EXPORT" } });
    mockApi.finalizeCvPdf.mockRejectedValueOnce(error);
    const result = setup(MY_CVS_PATH);

    await refused(() => result.current.finalizeCv("a", { photoPrompt: true }), error);

    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(message, "warning");
  });

  it("reads the CV's photo again after an export, which pinned the profile photo to it", async () => {
    const reads = jest.fn(() => Promise.resolve({ own: false }));
    const result = renderHook(
      () => {
        useSWR(cvPhotoKey("a"), reads);
        return useCvActions();
      },
      { wrapper }
    ).result;
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    await waitFor(() => expect(reads).toHaveBeenCalledTimes(1));

    await act(() => result.current.finalizeCv("a"));

    await waitFor(() => expect(reads).toHaveBeenCalledTimes(2));
  });

  it("says the PDF is generated on success", async () => {
    const result = setup(MY_CVS_PATH);

    await act(() => result.current.finalizeCv("a"));

    expect(mockShowSnackbar).toHaveBeenCalledWith("PDF generated successfully", "success");
  });
});
