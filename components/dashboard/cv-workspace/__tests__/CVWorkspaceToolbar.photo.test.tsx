/**
 * The Finalize and PDF button on a photo template without a photo: the server's 409
 * (PHOTO_REQUIRED) opens a confirm under the button that asks for the photo and goes on by itself.
 */
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CVWorkspaceToolbar from "../CVWorkspaceToolbar";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { ApiError } from "@/lib/api/client";
import { uploadCvPhoto } from "@/lib/api/users";
import { useUiStore } from "@/store/uiStore";
import { usePhotoStore } from "@/store/photoStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/lib/api/users", () => ({
  USER_PHOTO_KEY: "/api/v1/users/me/photo",
  cvPhotoKey: (cvId: string) => `/api/v1/cvs/${cvId}/photo`,
  uploadCvPhoto: jest.fn(),
  deleteCvPhoto: jest.fn(),
  getCvPhoto: jest.fn(),
}));

const mockFinalize = jest.fn();
jest.mock("@/store/cvPreview/CVPreviewProvider", () => ({
  useCVPreviewStore: () => false,
  useCVPreviewStoreInstance: () => ({ getState: () => ({ finalize: mockFinalize }) }),
}));

/** What the backend answers when the placeholder would print. */
const photoRequired = () =>
  new ApiError("This template needs your photo to export.", 409, {
    message: { message: "This template needs your photo to export.", code: "PHOTO_REQUIRED" },
  });

const toolbar = (templateId = "template-a") => (
  <ThemeProvider theme={createAppTheme()}>
    <CVWorkspaceToolbar
      cvData={{ id: "cv-1", cv_name: "Frontend CV", status: "DRAFT", template_id: templateId } as unknown as CvWithTemplate}
      onEditModeCancel={jest.fn()}
      saveStatus="saved"
      onRetrySave={jest.fn()}
      onReload={jest.fn()}
      onReset={jest.fn()}
      pendingChanges={0}
      onAcceptAll={jest.fn()}
    />
  </ThemeProvider>
);

const renderToolbar = () => {
  const view = render(toolbar());
  return { ...view, changeTemplate: (id: string) => view.rerender(toolbar(id)) };
};

const finalizeButton = () => screen.getByRole("button", { name: "Finalize and PDF" });
const confirm = () => screen.queryByRole("group", { name: "Photo needed" });
const pick = (container: HTMLElement, file: File) => {
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [file] } });
};
const addPhoto = () => screen.getByRole("button", { name: "Add photo" });
const jpeg = (size = 1024) => new File([new Uint8Array(size)], "me.jpg", { type: "image/jpeg" });

beforeEach(() => {
  jest.clearAllMocks();
  usePhotoStore.setState({ photoRevision: 0, photoChanging: false, framePending: false });
  useUiStore.setState({ snackbar: { isOpen: false, message: "", severity: "info", id: 0 } });
});

describe("Finalize and PDF without a photo", () => {
  it("opens the confirm under the button on PHOTO_REQUIRED, disables the button and shows no error", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    renderToolbar();

    fireEvent.click(finalizeButton());

    expect(await screen.findByRole("group", { name: "Photo needed" })).toBeInTheDocument();
    expect(
      screen.getByText("This template has a photo spot, so it needs your photo before it can export.")
    ).toBeInTheDocument();
    expect(finalizeButton()).toBeDisabled();
    expect(useUiStore.getState().snackbar.isOpen).toBe(false);
  });

  it("does not open the confirm for another failure", async () => {
    mockFinalize.mockRejectedValueOnce(new ApiError("Boom", 500));
    renderToolbar();

    fireEvent.click(finalizeButton());

    await waitFor(() => expect(mockFinalize).toHaveBeenCalledTimes(1));
    expect(confirm()).not.toBeInTheDocument();
    expect(finalizeButton()).toBeEnabled();
  });

  it("finalizes again by itself once the photo is stored", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired()).mockResolvedValueOnce(undefined);
    (uploadCvPhoto as jest.Mock).mockResolvedValue({ photo_storage_key: "k" });
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    pick(container, jpeg());

    await waitFor(() => expect(mockFinalize).toHaveBeenCalledTimes(2));
    expect(uploadCvPhoto).toHaveBeenCalledTimes(1);
    expect(uploadCvPhoto).toHaveBeenCalledWith("cv-1", expect.any(File));
    expect(confirm()).not.toBeInTheDocument();
  });

  it("stays open with the server's message when the photo is refused", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    (uploadCvPhoto as jest.Mock).mockRejectedValue(
      new ApiError("The photo must be a JPEG, PNG or WebP image", 400, {
        message: "The photo must be a JPEG, PNG or WebP image",
      })
    );
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    pick(container, jpeg());

    expect(await screen.findByText("The photo must be a JPEG, PNG or WebP image")).toBeInTheDocument();
    expect(confirm()).toBeInTheDocument();
    expect(mockFinalize).toHaveBeenCalledTimes(1);
  });

  it("refuses a file over 5 MB in the browser, in the server's words, without uploading", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    pick(container, jpeg(5 * 1024 * 1024 + 1));

    expect(await screen.findByText("The photo must be at most 5 MB")).toBeInTheDocument();
    expect(uploadCvPhoto).not.toHaveBeenCalled();
  });

  it("closes with Not now and gives the focus back to the button", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    fireEvent.click(screen.getByRole("button", { name: "Not now" }));

    expect(confirm()).not.toBeInTheDocument();
    expect(finalizeButton()).toBeEnabled();
    await waitFor(() => expect(finalizeButton()).toHaveFocus());
  });

  it("takes the focus on Add photo when it opens, and Escape from there closes it", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    expect(addPhoto()).toHaveFocus();
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    });

    expect(confirm()).not.toBeInTheDocument();
    await waitFor(() => expect(finalizeButton()).toHaveFocus());
  });

  it("puts the focus back on Add photo after a refused upload, so Escape works again", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    (uploadCvPhoto as jest.Mock).mockRejectedValue(new ApiError("The photo must be a JPEG, PNG or WebP image", 400, { message: "The photo must be a JPEG, PNG or WebP image" }));
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });
    (document.activeElement as HTMLElement).blur();

    pick(container, jpeg());

    await screen.findByText("The photo must be a JPEG, PNG or WebP image");
    await waitFor(() => expect(addPhoto()).toHaveFocus());
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    });
    expect(confirm()).not.toBeInTheDocument();
  });

  it("keeps Finalize off while a photo change is on its way", () => {
    renderToolbar();
    expect(finalizeButton()).toBeEnabled();

    act(() => usePhotoStore.getState().setPhotoChanging(true));
    expect(finalizeButton()).toBeDisabled();

    act(() => usePhotoStore.getState().setPhotoChanging(false));
    expect(finalizeButton()).toBeEnabled();
  });

  it("does not export when it was dismissed while the upload was running", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    let stored: (value: unknown) => void = () => undefined;
    (uploadCvPhoto as jest.Mock).mockReturnValue(new Promise((resolve) => (stored = resolve)));
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    const group = await screen.findByRole("group", { name: "Photo needed" });
    pick(container, jpeg());
    expect(addPhoto()).toBeDisabled();

    act(() => {
      fireEvent.keyDown(group, { key: "Escape" });
    });
    expect(confirm()).not.toBeInTheDocument();
    await act(async () => stored({ photo_storage_key: "k" }));

    await waitFor(() => expect(usePhotoStore.getState().photoChanging).toBe(false));
    expect(uploadCvPhoto).toHaveBeenCalledTimes(1);
    expect(mockFinalize).toHaveBeenCalledTimes(1);
  });

  it("closes when the photo changes elsewhere, because it no longer says what is true", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    act(() => usePhotoStore.getState().bumpPhotoRevision());

    expect(confirm()).not.toBeInTheDocument();
    expect(mockFinalize).toHaveBeenCalledTimes(1);
  });

  it("closes when the CV moves to another template", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    const { changeTemplate } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    changeTemplate("template-b");

    expect(confirm()).not.toBeInTheDocument();
    expect(finalizeButton()).toBeEnabled();
  });

  it("goes on to export after its own upload moved the revision and closed it, and refocuses Finalize", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired()).mockResolvedValueOnce(undefined);
    (uploadCvPhoto as jest.Mock).mockResolvedValue({ photo_storage_key: "k" });
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    pick(container, jpeg());

    await waitFor(() => expect(mockFinalize).toHaveBeenCalledTimes(2));
    expect(usePhotoStore.getState().photoRevision).toBe(1);
    expect(confirm()).not.toBeInTheDocument();
    await waitFor(() => expect(finalizeButton()).toHaveFocus());
  });
});

describe("Finalize and the framer", () => {
  it("keeps Finalize off while the framer holds a framing it has not sent", () => {
    renderToolbar();
    expect(finalizeButton()).toBeEnabled();

    act(() => usePhotoStore.getState().setFramePending(true));
    expect(finalizeButton()).toBeDisabled();

    act(() => usePhotoStore.getState().setFramePending(false));
    expect(finalizeButton()).toBeEnabled();
  });
});

describe("the photo confirm and the Reset confirm", () => {
  const openReset = async () => {
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Reset all changes" }));
  };
  const resetConfirm = () => screen.queryByRole("group", { name: "Reset all changes" });

  beforeEach(() => {
    const store = useDocumentEditingStore.getState();
    store.cleanupDocument("cv-1");
    store.initializeDocument("cv-1", { id: "cv-1", cv_name: "Frontend CV", preview_content: { summary: "A" } } as never, "cv");
    store.updateDocument("cv-1", { preview_content: { summary: "B" } } as never);
  });

  it("closes the photo confirm when Reset opens its own", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });

    await openReset();

    expect(resetConfirm()).toBeInTheDocument();
    expect(confirm()).not.toBeInTheDocument();
  });

  it("closes the Reset confirm when Finalize asks for the photo", async () => {
    mockFinalize.mockRejectedValueOnce(photoRequired());
    renderToolbar();
    await openReset();
    expect(resetConfirm()).toBeInTheDocument();

    fireEvent.click(finalizeButton());

    expect(await screen.findByRole("group", { name: "Photo needed" })).toBeInTheDocument();
    expect(resetConfirm()).not.toBeInTheDocument();
  });
});

describe("the focus after the export that follows the photo", () => {
  it("does not take the focus from where the user moved it during a slow render", async () => {
    let rendered: () => void = () => undefined;
    mockFinalize.mockRejectedValueOnce(photoRequired()).mockReturnValueOnce(new Promise<void>((resolve) => (rendered = resolve)));
    (uploadCvPhoto as jest.Mock).mockResolvedValue({ photo_storage_key: "k" });
    const { container } = renderToolbar();
    fireEvent.click(finalizeButton());
    await screen.findByRole("group", { name: "Photo needed" });
    pick(container, jpeg());
    await waitFor(() => expect(mockFinalize).toHaveBeenCalledTimes(2));

    const favorite = screen.getByRole("button", { name: "Favorite" });
    favorite.focus();
    await act(async () => rendered());

    await waitFor(() => expect(finalizeButton()).toBeEnabled());
    expect(favorite).toHaveFocus();
  });
});
