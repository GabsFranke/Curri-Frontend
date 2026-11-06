import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import ProfilePhoto from "../ProfilePhoto";
import { ApiError } from "@/lib/api/client";
import { deleteUserPhoto, getUserPhoto, uploadUserPhoto } from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

jest.mock("@/lib/api/users", () => ({
  DEFAULT_PHOTO_FOCUS: { x: 0.5, y: 0.38, zoom: 1 },
  setPhotoFocus: jest.fn(),
  USER_PHOTO_KEY: "/api/v1/users/me/photo",
  getUserPhoto: jest.fn(),
  uploadUserPhoto: jest.fn(),
  deleteUserPhoto: jest.fn(),
}));

const PHOTO = "data:image/jpeg;base64,/9j/4AAQ";

const renderPanel = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ThemeProvider theme={createAppTheme()}>
        <ProfilePhoto />
      </ThemeProvider>
    </SWRConfig>
  );

const png = () => new File(["x"], "me.png", { type: "image/png" });
const fileInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="file"]')!;

beforeEach(() => {
  jest.clearAllMocks();
  usePhotoStore.setState({ photoRevision: 0, photoChanging: false });
});

describe("ProfilePhoto", () => {
  it("shows a silhouette and one outlined Add photo button without a photo", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null });
    renderPanel();

    expect(await screen.findByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Photo" })).toBeInTheDocument();
    expect(
      screen.getByText("CVs without a photo of their own use this one, new CVs included. A CV with its own photo keeps it. Location and camera details are removed when you upload.")
    ).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "No photo yet" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Replace" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();
  });

  it("draws the placeholder's portrait: a head and shoulders on a 400 by 500 sheet", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null });
    const { container } = renderPanel();

    await screen.findByRole("button", { name: "Add photo" });

    const svg = container.querySelector("svg[role='img']")!;
    expect(svg).toHaveAttribute("viewBox", "0 0 400 500");
    expect(svg.querySelector("circle")).toHaveAttribute("cx", "200");
    expect(svg.querySelector("circle")).toHaveAttribute("cy", "190");
    expect(svg.querySelector("circle")).toHaveAttribute("r", "85");
    expect(svg.querySelector("path")).toHaveAttribute("d", "M40 500 C40 380 110 320 200 320 C290 320 360 380 360 500 Z");
  });

  it("shows the photo with Replace and Remove", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO });
    renderPanel();

    expect(await screen.findByRole("img", { name: "Your photo" })).toHaveAttribute("src", PHOTO);
    expect(screen.getByRole("button", { name: "Replace" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add photo" })).not.toBeInTheDocument();
  });

  it("uploads the chosen file, then reads the photo again and moves the page's revision", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValueOnce({ photo: null }).mockResolvedValue({ photo: PHOTO });
    (uploadUserPhoto as jest.Mock).mockResolvedValue({ photo_storage_key: "k" });
    const { container } = renderPanel();
    await screen.findByRole("button", { name: "Add photo" });
    const file = png();

    fireEvent.change(fileInput(container), { target: { files: [file] } });

    expect(await screen.findByRole("img", { name: "Your photo" })).toHaveAttribute("src", PHOTO);
    expect(uploadUserPhoto).toHaveBeenCalledWith(file);
    expect(usePhotoStore.getState().photoRevision).toBe(1);
  });

  it("says why in the panel when the upload is refused, and keeps Add photo", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null });
    (uploadUserPhoto as jest.Mock).mockRejectedValue(
      new ApiError("The photo must be a JPEG, PNG or WebP image", 400, { message: "The photo must be a JPEG, PNG or WebP image" })
    );
    const { container } = renderPanel();
    await screen.findByRole("button", { name: "Add photo" });

    fireEvent.change(fileInput(container), { target: { files: [png()] } });

    expect(await screen.findByRole("alert")).toHaveTextContent("The photo must be a JPEG, PNG or WebP image");
    expect(screen.getByRole("button", { name: "Add photo" })).toBeEnabled();
    expect(usePhotoStore.getState().photoRevision).toBe(0);
  });

  it("gives a plain message when the failure carries none", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null });
    (uploadUserPhoto as jest.Mock).mockRejectedValue(new ApiError("Network Error: No response received", 503));
    const { container } = renderPanel();
    await screen.findByRole("button", { name: "Add photo" });

    fireEvent.change(fileInput(container), { target: { files: [png()] } });

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not upload the photo. Try again.");
  });

  it("asks before it removes the photo, then removes it", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValueOnce({ photo: PHOTO }).mockResolvedValue({ photo: null });
    (deleteUserPhoto as jest.Mock).mockResolvedValue(undefined);
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));

    const confirm = screen.getByRole("group", { name: "Remove your photo?" });
    const text = within(confirm).getByText(/^Remove your photo\?/).textContent ?? "";
    // The plain Remove keeps the PDFs; only "Also remove from all CVs" deletes them.
    expect(text).toContain("their finalized PDFs stay as they are");
    expect(text).toContain("CVs with their own photo keep it");
    expect(text).toContain("Also remove from all CVs removes those photos too, deletes the PDFs that show a photo and moves those CVs back to draft");
    expect(deleteUserPhoto).not.toHaveBeenCalled();

    fireEvent.click(within(confirm).getByRole("button", { name: "Remove" }));

    expect(await screen.findByRole("button", { name: "Add photo" })).toBeInTheDocument();
    await waitFor(() => expect(deleteUserPhoto).toHaveBeenCalledTimes(1));
    expect(deleteUserPhoto).toHaveBeenCalledWith(false);
    expect(usePhotoStore.getState().photoRevision).toBe(1);
  });

  it("also removes the photo from all CVs with the second action", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValueOnce({ photo: PHOTO }).mockResolvedValue({ photo: null });
    (deleteUserPhoto as jest.Mock).mockResolvedValue(undefined);
    renderPanel();

    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
    const confirm = screen.getByRole("group", { name: "Remove your photo?" });
    expect(within(confirm).getByRole("button", { name: "Keep" })).toBeInTheDocument();
    fireEvent.click(within(confirm).getByRole("button", { name: "Also remove from all CVs" }));

    await waitFor(() => expect(deleteUserPhoto).toHaveBeenCalledTimes(1));
    expect(deleteUserPhoto).toHaveBeenCalledWith(true);
    expect(await screen.findByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(usePhotoStore.getState().photoRevision).toBe(1);
  });

  it("keeps the photo on Keep and on Escape, with the focus back on Remove", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO });
    renderPanel();
    const open = await screen.findByRole("button", { name: "Remove" });

    fireEvent.click(open);
    fireEvent.click(within(screen.getByRole("group", { name: "Remove your photo?" })).getByRole("button", { name: "Keep" }));

    expect(screen.queryByRole("group", { name: "Remove your photo?" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove" })).toHaveFocus());

    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    expect(screen.queryByRole("group", { name: "Remove your photo?" })).not.toBeInTheDocument();
    expect(deleteUserPhoto).not.toHaveBeenCalled();
  });
  it("shows and hides the framer with Adjust, which reports whether it is open", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: PHOTO, original: PHOTO, focus: { x: 0.5, y: 0.38, zoom: 1 } });
    renderPanel();

    const adjust = await screen.findByRole("button", { name: "Adjust" });
    expect(adjust).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: /Your photo/ })).not.toBeInTheDocument();

    fireEvent.click(adjust);
    expect(adjust).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: /Your photo/ })).toBeInTheDocument();
    // The portrait in the panel keeps showing the cropped photo.
    expect(screen.getByRole("img", { name: "Your photo" })).toHaveAttribute("src", PHOTO);

    fireEvent.click(adjust);
    expect(adjust).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: /Your photo/ })).not.toBeInTheDocument();
  });

  it("has no Adjust without a photo", async () => {
    (getUserPhoto as jest.Mock).mockResolvedValue({ photo: null, original: null, focus: null });
    renderPanel();

    await screen.findByRole("button", { name: "Add photo" });
    expect(screen.queryByRole("button", { name: "Adjust" })).not.toBeInTheDocument();
  });
});
