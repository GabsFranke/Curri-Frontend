import React from "react";
import { fireEvent, render } from "@testing-library/react";
import ProfilePdfImportButton from "../ProfilePdfImportButton";

const showSnackbar = jest.fn();

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar }) }));
jest.mock("@/store/uiStore", () => ({ useUiStore: () => ({ setChatDrawerOpen: jest.fn() }) }));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (select: (s: unknown) => unknown) => select({ createSessionWithInitialAction: jest.fn() }),
}));
jest.mock("@/store/chatStore", () => ({
  useChatStore: (select: (s: unknown) => unknown) => select({ sessions: {} }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "claude", fastModelId: "a", qualityModelId: "b", bestModelId: "c" }),
}));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "bedrock" }) }));
jest.mock("@/lib/tutorial/profileDetection", () => ({
  useHasExistingProfileData: () => ({ hasData: false, isLoading: false }),
  getImportMessage: () => "import",
}));

describe("ProfilePdfImportButton", () => {
  it("clears the file input when it refuses a file, so the same file can be picked again", () => {
    const { container } = render(<ProfilePdfImportButton />);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const clear = jest.fn();
    let value = "C:\fakepath\big.pdf";
    Object.defineProperty(input, "value", {
      configurable: true,
      get: () => value,
      set: (next: string) => {
        value = next;
        clear(next);
      },
    });
    const big = new File(["x"], "big.pdf", { type: "application/pdf" });
    Object.defineProperty(big, "size", { value: 3 * 1024 * 1024 });

    fireEvent.change(input, { target: { files: [big] } });

    expect(showSnackbar).toHaveBeenCalledWith("File size exceeds 2MB limit. Please select a smaller file.", "error");
    expect(clear).toHaveBeenCalledWith("");
    expect(input.value).toBe("");
  });
});
