import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import UserMessage from "../UserMessage";
import { ChatMessage } from "../../../types/chat.types";

const mockGetAttachmentUrl = jest.fn((key: string) => Promise.resolve(`https://storage.example/${key}`));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ getAttachmentUrl: mockGetAttachmentUrl }),
}));

const theme = createAppTheme();

const imageMessage = (storageKey: string): ChatMessage => ({
  id: "optimistic-1",
  role: "USER",
  content: "Use this photo",
  timestamp: "2026-10-29T12:00:00Z",
  agent_type: null,
  metadata: {
    attachment: { type: "image", filename: "photo.png", mimeType: "image/png", storageKey, size: 2048, tempUrl: "blob:http://localhost/photo" },
  },
});

const renderMessage = (message: ChatMessage) =>
  render(
    <ThemeProvider theme={theme}>
      <UserMessage message={message} />
    </ThemeProvider>
  );

describe("UserMessage", () => {
  const originalRevoke = URL.revokeObjectURL;
  const revokeObjectURL = jest.fn();

  beforeEach(() => {
    revokeObjectURL.mockClear();
    URL.revokeObjectURL = revokeObjectURL;
  });

  afterAll(() => {
    URL.revokeObjectURL = originalRevoke;
  });

  it("keeps an optimistic image's blob across a chat switch (unmount, then mount again)", () => {
    const message = imageMessage("");
    const { unmount } = renderMessage(message);
    expect(screen.getByRole("img", { name: "photo.png" })).toHaveAttribute("src", "blob:http://localhost/photo");

    unmount();
    expect(revokeObjectURL).not.toHaveBeenCalled();

    renderMessage(message);
    expect(screen.getByRole("img", { name: "photo.png" })).toHaveAttribute("src", "blob:http://localhost/photo");
  });

  it("frees the blob on unmount once the attachment is stored", () => {
    const { unmount } = renderMessage(imageMessage("attachments/photo.png"));

    unmount();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:http://localhost/photo");
  });

  describe("attachments", () => {
    const stored = (type: "image" | "pdf", filename: string, size = 2048) => ({
      type,
      filename,
      mimeType: type === "image" ? "image/png" : "application/pdf",
      storageKey: `chat-attachments/u/s/m/${filename}`,
      size,
    });
    const withMetadata = (metadata: Record<string, unknown>): ChatMessage => ({
      id: "m1",
      role: "USER",
      content: "Design this template.",
      timestamp: "2026-10-29T12:00:00Z",
      agent_type: null,
      metadata,
    });

    beforeEach(() => mockGetAttachmentUrl.mockClear());

    it("shows every attachment of a message, each with its own signed URL", async () => {
      const all = [stored("image", "a.png"), stored("image", "b.png"), stored("pdf", "c.pdf", 3 * 1024 * 1024)];
      renderMessage(withMetadata({ attachment: all[0], attachments: all }));

      expect(await screen.findByRole("img", { name: "a.png" })).toHaveAttribute(
        "src",
        "https://storage.example/chat-attachments/u/s/m/a.png"
      );
      expect(await screen.findByRole("img", { name: "b.png" })).toBeInTheDocument();
      expect(screen.getByText("c.pdf (3.0 MB)")).toBeInTheDocument();
      expect(mockGetAttachmentUrl).toHaveBeenCalledTimes(3);
      expect(screen.getByText("Design this template.")).toBeInTheDocument();
    });

    it("still shows an older message that has only the single attachment", async () => {
      renderMessage(withMetadata({ attachment: stored("image", "old.png") }));

      expect(await screen.findByRole("img", { name: "old.png" })).toHaveAttribute(
        "src",
        "https://storage.example/chat-attachments/u/s/m/old.png"
      );
      expect(mockGetAttachmentUrl).toHaveBeenCalledTimes(1);
    });

    it("shows no attachment for a message without one", () => {
      renderMessage(withMetadata({ attachment: null, attachments: [] }));

      expect(screen.queryByRole("img")).not.toBeInTheDocument();
      expect(mockGetAttachmentUrl).not.toHaveBeenCalled();
    });

    it("shows an optimistic message's local previews at once, without fetching", async () => {
      const previews = ["a.png", "b.png"].map((filename) => ({
        ...stored("image", filename),
        storageKey: "",
        tempUrl: `blob:http://localhost/${filename}`,
      }));
      renderMessage(withMetadata({ attachment: previews[0], attachments: previews }));

      await waitFor(() =>
        expect(screen.getByRole("img", { name: "b.png" })).toHaveAttribute("src", "blob:http://localhost/b.png")
      );
      expect(screen.getByRole("img", { name: "a.png" })).toHaveAttribute("src", "blob:http://localhost/a.png");
      expect(mockGetAttachmentUrl).not.toHaveBeenCalled();
    });
  });
});
