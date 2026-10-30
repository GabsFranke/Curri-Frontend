import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import AddToChatButton from "../AddToChatButton";

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const mockSetChatDrawerOpen = jest.fn();
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));

const mockAddToContext = jest.fn(() => true);
jest.mock("@/store/chatContextStore", () => ({
  ...jest.requireActual("@/store/chatContextStore"),
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addToContext: mockAddToContext }),
}));

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

const ITEM = {
  id: "job-bloom",
  type: "job" as const,
  label: "Junior Frontend Engineer at Bloom Health Tech",
  data: { jobTitle: "Junior Frontend Engineer", companyName: "Bloom Health Tech", jobDescription: "Build accessible UI." },
};

describe("AddToChatButton", () => {
  it("is an icon button named Add to chat", () => {
    renderUi(<AddToChatButton item={ITEM} />);

    expect(screen.getByRole("button", { name: "Add to chat" })).toBeInTheDocument();
  });

  it("names the entity when given its label, so each card's button reads apart", () => {
    renderUi(<AddToChatButton item={ITEM} label="Stripe" />);

    expect(screen.getByRole("button", { name: "Add Stripe to chat" })).toBeInTheDocument();
  });

  it("adds the item to the chat context, opens the chat and says so", () => {
    renderUi(<AddToChatButton item={ITEM} />);

    fireEvent.click(screen.getByRole("button", { name: "Add to chat" }));

    expect(mockAddToContext).toHaveBeenCalledWith(ITEM);
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      'Added "Junior Frontend Engineer at Bloom Health Tech" to chat context',
      "success"
    );
  });

  it("says so when the chat already holds 20 items", () => {
    mockShowSnackbar.mockClear();
    mockAddToContext.mockReturnValueOnce(false);
    renderUi(<AddToChatButton item={ITEM} />);

    fireEvent.click(screen.getByRole("button", { name: "Add to chat" }));

    expect(mockShowSnackbar).toHaveBeenCalledWith("The chat holds up to 20 items. Remove one to add another.", "warning");
    expect(mockShowSnackbar).not.toHaveBeenCalledWith(expect.stringContaining("Added"), "success");
  });

  it("does not open the card it sits on", () => {
    const onCardClick = jest.fn();
    renderUi(
      <div onClick={onCardClick}>
        <AddToChatButton item={ITEM} />
      </div>
    );

    fireEvent.click(screen.getByRole("button", { name: "Add to chat" }));

    expect(onCardClick).not.toHaveBeenCalled();
  });
});
