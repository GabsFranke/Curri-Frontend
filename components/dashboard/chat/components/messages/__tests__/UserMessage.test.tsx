import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import UserMessage from "../UserMessage";
import { ChatMessage } from "../../../types/chat.types";

jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ getAttachmentUrl: jest.fn().mockResolvedValue("https://storage.example/photo.png") }),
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
});
