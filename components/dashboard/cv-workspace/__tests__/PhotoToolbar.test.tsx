import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PhotoToolbar, { type PhotoToolbarProps } from "../PhotoToolbar";

const renderToolbar = (overrides: Partial<PhotoToolbarProps> = {}) => {
  const props: PhotoToolbarProps = {
    top: 200,
    left: 40,
    hasPhoto: false,
    onUpload: jest.fn().mockResolvedValue(undefined),
    onRemove: jest.fn().mockResolvedValue(undefined),
    onAdjust: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
  const view = render(
    <ThemeProvider theme={createAppTheme()}>
      <PhotoToolbar {...props} />
    </ThemeProvider>
  );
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
      <ThemeProvider theme={createAppTheme()}>
        <PhotoToolbar {...props} hasPhoto={false} />
      </ThemeProvider>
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

  it("asks before it removes the photo: Remove opens the question, Remove again removes, Keep does not", async () => {
    let finish: () => void = () => undefined;
    const onRemove = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const { props } = renderToolbar({ hasPhoto: true, onRemove });

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    expect(onRemove).not.toHaveBeenCalled();
    const question = screen.getByRole("group", { name: "Remove your photo?" });
    expect(screen.getByText("Remove your photo?")).toBeInTheDocument();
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
    expect(screen.queryByRole("group", { name: "Remove your photo?" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toHaveFocus();
  });

  it("closes only the question on Escape, then the pill on the next Escape", () => {
    const { props } = renderToolbar({ hasPhoto: true });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    expect(screen.queryByRole("group", { name: "Remove your photo?" })).not.toBeInTheDocument();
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

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <PhotoToolbar {...props} focusRequest={2} />
      </ThemeProvider>
    );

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

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <PhotoToolbar {...props} offscreen />
      </ThemeProvider>
    );
    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <PhotoToolbar {...props} offscreen={false} />
      </ThemeProvider>
    );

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
