import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import MessageAttachment from "../MessageAttachment";
import type { ChatAttachment } from "../../../attachments";

const mockGetAttachmentUrl = jest.fn();
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: mockGetAttachmentUrl }) }));

const image: ChatAttachment = { type: "image", filename: "shot.png", mimeType: "image/png", storageKey: "k1", size: 10 };
const pdf: ChatAttachment = { type: "pdf", filename: "cv.pdf", mimeType: "application/pdf", storageKey: "k2", size: 2048 };

const renderAttachment = (attachment: ChatAttachment) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <MessageAttachment attachment={attachment} />
    </ThemeProvider>
  );

beforeEach(() => {
  mockGetAttachmentUrl.mockReset();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("MessageAttachment", () => {
  it("asks for the URL once when the request fails", async () => {
    mockGetAttachmentUrl.mockRejectedValue(new Error("offline"));
    renderAttachment(image);

    expect(await screen.findByText("shot.png (Failed to load)")).toBeInTheDocument();
    // Give a loop time to show itself: a re-run of the effect would call again.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockGetAttachmentUrl).toHaveBeenCalledTimes(1);
  });

  it("opens the lightbox from the keyboard-reachable button and labels the dialog", async () => {
    mockGetAttachmentUrl.mockResolvedValue("https://files.example/shot.png");
    renderAttachment(image);

    const open = await screen.findByRole("button", { name: "Open image: shot.png" });
    expect(open.tagName).toBe("BUTTON");
    fireEvent.click(open);

    expect(await screen.findByRole("dialog", { name: "shot.png" })).toBeInTheDocument();
  });

  it("opens a PDF without giving the new page access to this one", async () => {
    mockGetAttachmentUrl.mockResolvedValue("https://files.example/cv.pdf");
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    renderAttachment(pdf);

    await waitFor(() => expect(mockGetAttachmentUrl).toHaveBeenCalled());
    const chip = screen.getByText("cv.pdf (2.0 KB)");
    await waitFor(() => expect(chip.closest("[role=button]")).toHaveStyle({ cursor: "pointer" }));
    fireEvent.click(chip);

    expect(open).toHaveBeenCalledWith("https://files.example/cv.pdf", "_blank", "noopener,noreferrer");
  });
});
