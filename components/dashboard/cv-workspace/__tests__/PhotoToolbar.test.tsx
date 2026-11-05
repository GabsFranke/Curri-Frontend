import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import PhotoToolbar, { type PhotoToolbarProps } from "../PhotoToolbar";
import { cvPhotoKey, getCvPhoto } from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

jest.mock("@/lib/api/users", () => ({ ...jest.requireActual("@/lib/api/users"), getCvPhoto: jest.fn() }));

const PHOTO = "data:image/jpeg;base64,AAAA";
const cvPhoto = (own: boolean) => ({ photo: PHOTO, original: PHOTO, focus: null, own });

// `own` is what the server says about the CV; null means the answer has not come yet.
const wrap = (node: React.ReactNode, own: boolean | null) => (
  <SWRConfig
    value={{
      provider: () => new Map(),
      dedupingInterval: 0,
      fallback: own === null ? {} : { [cvPhotoKey("cv-1")]: cvPhoto(own) },
    }}
  >
    <ThemeProvider theme={createAppTheme()}>{node}</ThemeProvider>
  </SWRConfig>
);

const renderToolbar = (overrides: Partial<PhotoToolbarProps> = {}, own: boolean | null = true) => {
  (getCvPhoto as jest.Mock).mockImplementation(() => (own === null ? new Promise(() => undefined) : Promise.resolve(cvPhoto(own))));
  const props: PhotoToolbarProps = {
    cvId: "cv-1",
    top: 200,
    left: 40,
    hasPhoto: false,
    onUpload: jest.fn().mockResolvedValue(undefined),
    onRemove: jest.fn().mockResolvedValue(undefined),
    onAdjust: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
  const view = render(wrap(<PhotoToolbar {...props} />, own));
  return { ...view, props };
};

const fileInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="file"]')!;

describe("PhotoToolbar", () => {
  it("is a toolbar named Photo", () => {
    renderToolbar();

    expect(screen.getByRole("toolbar", { name: "Photo" })).toBeInTheDocument();
  });

  it("offers only Add photo while the page holds the placeholder", () => {
    renderToolbar({ hasPhoto: false });

    expect(screen.getByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Replace photo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("reads this CV's photo from the server", async () => {
    renderToolbar({ hasPhoto: true });

    await waitFor(() => expect(getCvPhoto).toHaveBeenCalledWith("cv-1"));
  });

  it("leaves Remove out while the CV follows the profile photo", () => {
    renderToolbar({ hasPhoto: true }, false);

    expect(screen.getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Adjust" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("leaves Remove out until the server has said whether the CV has its own photo", () => {
    renderToolbar({ hasPhoto: true }, null);

    expect(screen.getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("offers Replace photo and Remove once there is a photo", () => {
    renderToolbar({ hasPhoto: true });

    expect(screen.getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add photo" })).not.toBeInTheDocument();
  });

  it("offers Adjust only with a photo, and it asks to open the framing", () => {
    const { props, rerender } = renderToolbar({ hasPhoto: true });

    fireEvent.click(screen.getByRole("button", { name: "Adjust" }));
    expect(props.onAdjust).toHaveBeenCalledTimes(1);

    rerender(
      wrap(<PhotoToolbar {...props} hasPhoto={false} />, true)
    );
    expect(screen.queryByRole("button", { name: "Adjust" })).not.toBeInTheDocument();
  });

  it("opens the system file picker straight from the click, for JPEG, PNG and WebP", () => {
    const { container } = renderToolbar();
    const input = fileInput(container);
    expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    const open = jest.spyOn(input, "click").mockImplementation(() => undefined);

    fireEvent.click(screen.getByRole("button", { name: "Add photo" }));

    expect(open).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("hands the chosen file over, shows progress with the buttons off, and closes when it is done", async () => {
    let finish: () => void = () => undefined;
    const onUpload = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { container, props } = renderToolbar({ hasPhoto: true, onUpload });
    const file = new File(["x"], "me.png", { type: "image/png" });

    fireEvent.change(fileInput(container), { target: { files: [file] } });

    expect(onUpload).toHaveBeenCalledWith(file);
    expect(screen.getByRole("status")).toHaveTextContent("Uploading photo...");
    expect(screen.getByRole("button", { name: "Replace photo" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
    expect(props.onClose).not.toHaveBeenCalled();

    await act(async () => finish());

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("empties the input after a pick so the same file can be picked twice", () => {
    const { container } = renderToolbar();
    const input = fileInput(container);

    fireEvent.change(input, { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });

    expect(input.value).toBe("");
  });

  describe("while the CV is exported", () => {
    afterEach(() => act(() => usePhotoStore.getState().setPhotoExporting(false)));

    it("turns Replace photo, Adjust and Remove off, and on again after", () => {
      renderToolbar({ hasPhoto: true });

      act(() => usePhotoStore.getState().setPhotoExporting(true));
      expect(screen.getByRole("button", { name: "Replace photo" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Adjust" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();

      act(() => usePhotoStore.getState().setPhotoExporting(false));
      expect(screen.getByRole("button", { name: "Replace photo" })).toBeEnabled();
      expect(screen.getByRole("button", { name: "Adjust" })).toBeEnabled();
    });

    it("turns Add photo off", () => {
      renderToolbar({ hasPhoto: false });

      act(() => usePhotoStore.getState().setPhotoExporting(true));

      expect(screen.getByRole("button", { name: "Add photo" })).toBeDisabled();
    });

    it("does not upload a file picked in a dialog that was open when the export started", () => {
      const { container, props } = renderToolbar({ hasPhoto: true });
      act(() => usePhotoStore.getState().setPhotoExporting(true));

      fireEvent.change(fileInput(container), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });

      expect(props.onUpload).not.toHaveBeenCalled();
      expect(props.onClose).not.toHaveBeenCalled();
    });

    it("turns the open question's Remove off, so a pill already open cannot remove the photo", () => {
      const { props } = renderToolbar({ hasPhoto: true });
      fireEvent.click(screen.getByRole("button", { name: "Remove" }));
      const question = screen.getByRole("group", { name: "Remove this photo from this CV?" });

      act(() => usePhotoStore.getState().setPhotoExporting(true));
      fireEvent.click(within(question).getByRole("button", { name: "Remove" }));

      expect(within(question).getByRole("button", { name: "Remove" })).toBeDisabled();
      expect(props.onRemove).not.toHaveBeenCalled();
    });
  });

  it("asks before it removes the photo: Remove opens the question, Remove again removes, Keep does not", async () => {
    let finish: () => void = () => undefined;
    const onRemove = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { props } = renderToolbar({ hasPhoto: true, onRemove });

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    expect(onRemove).not.toHaveBeenCalled();
    const question = screen.getByRole("group", { name: "Remove this photo from this CV?" });
    expect(screen.getByText("Remove this photo from this CV?")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Replace photo" })).not.toBeInTheDocument();
    expect(within(question).getByRole("button", { name: "Keep" })).toHaveFocus();

    fireEvent.click(within(question).getByRole("button", { name: "Remove" }));

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toHaveTextContent("Removing photo...");
    await act(async () => finish());
    await waitFor(() => expect(props.onClose).toHaveBeenCalledTimes(1));
  });

  it("keeps the photo on Keep and puts the focus back on Remove", () => {
    const { props } = renderToolbar({ hasPhoto: true });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    fireEvent.click(screen.getByRole("button", { name: "Keep" }));

    expect(props.onRemove).not.toHaveBeenCalled();
    expect(screen.queryByRole("group", { name: "Remove this photo from this CV?" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toHaveFocus();
  });

  it("closes only the question on Escape, then the pill on the next Escape", () => {
    const { props } = renderToolbar({ hasPhoto: true });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    expect(screen.queryByRole("group", { name: "Remove this photo from this CV?" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toHaveFocus();
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("opens with the focus on its first button", () => {
    renderToolbar();

    expect(screen.getByRole("button", { name: "Add photo" })).toHaveFocus();
  });

  it("moves the focus back to the first button on a repeat click on the photo, so Escape works", () => {
    const { rerender, props } = renderToolbar({ hasPhoto: true, focusRequest: 1 });
    (document.activeElement as HTMLElement).blur();
    expect(document.body).toHaveFocus();

    rerender(wrap(<PhotoToolbar {...props} focusRequest={2} />, true));

    expect(screen.getByRole("button", { name: "Replace photo" })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("stays mounted but hidden while the photo is scrolled out of view, and still closes on a click elsewhere", () => {
    const { props } = renderToolbar({ offscreen: true });

    const toolbar = screen.getByRole("toolbar", { hidden: true });
    expect(toolbar).not.toBeVisible();

    fireEvent.pointerDown(document.body);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps its progress while hidden", () => {
    const onUpload = jest.fn(() => new Promise<void>(() => undefined));
    const { container, rerender, props } = renderToolbar({ onUpload });
    fireEvent.change(fileInput(container), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });

    rerender(wrap(<PhotoToolbar {...props} offscreen />, true));
    rerender(wrap(<PhotoToolbar {...props} offscreen={false} />, true));

    expect(screen.getByRole("status")).toHaveTextContent("Uploading photo...");
    expect(onUpload).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", () => {
    const { props } = renderToolbar();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on a click outside, not on a click inside", () => {
    const { props } = renderToolbar();

    fireEvent.pointerDown(screen.getByRole("button", { name: "Add photo" }));
    expect(props.onClose).not.toHaveBeenCalled();

    fireEvent.pointerDown(document.body);
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("stays while the photo is on its way", () => {
    const { container, props } = renderToolbar({ onUpload: jest.fn(() => new Promise<void>(() => undefined)) });
    fireEvent.change(fileInput(container), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });

    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.pointerDown(document.body);

    expect(props.onClose).not.toHaveBeenCalled();
  });
});
