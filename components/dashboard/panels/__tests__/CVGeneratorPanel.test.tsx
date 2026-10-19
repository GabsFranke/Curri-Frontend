import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import CVGeneratorPanel from "../panels/CVGeneratorPanel";

const mockSetChatDrawerOpen = jest.fn();
const mockCreateSession = jest.fn();
const mockAddJobToContext = jest.fn();
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: mockCreateSession }),
}));
jest.mock("@/store/chatContextStore", () => ({
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addJobToContext: mockAddJobToContext }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "fast", fastModelId: "model-f", qualityModelId: "model-q" }),
}));
jest.mock("@/hooks/useActiveModel", () => ({
  useActiveModel: () => ({ modelId: "model-f", provider: "anthropic" }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const INSTRUCTIONS = "Instructions for the AI (optional)";

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByRole("textbox", { name: label }), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
});

describe("CVGeneratorPanel", () => {
  it("starts the CV agent with the job, and the user's instructions in the first message", () => {
    render(<CVGeneratorPanel />);

    type("Job Description", "We build things.");
    type("Job Title", "Engineer");
    type("Company Name", "Acme");
    type(INSTRUCTIONS, "  dont add projects to this cv ");
    fireEvent.click(screen.getByRole("button", { name: "Generate CV" }));

    expect(mockCreateSession).toHaveBeenCalledWith({
      target_agent_id: "application_coordinator",
      user_message: "Generate a CV for the Engineer role at Acme\n\nMy instructions: dont add projects to this cv",
      model_group: "fast",
      provider: "anthropic",
      context: {
        jobTitle: "Engineer",
        companyName: "Acme",
        jobDescription: "We build things.",
        jobPostUrl: undefined,
      },
    });
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
  });

  it("sends the plain message without instructions", () => {
    render(<CVGeneratorPanel />);

    type("Job Description", "We build things.");
    fireEvent.click(screen.getByRole("button", { name: "Generate CV" }));

    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: "Generate a CV tailored for this job opportunity" })
    );
  });

  it("counts the instructions' characters only as they near the limit", () => {
    render(<CVGeneratorPanel />);

    type(INSTRUCTIONS, "a".repeat(799));
    expect(screen.queryByText(/ \/ 1,000 characters/)).not.toBeInTheDocument();
    type(INSTRUCTIONS, "a".repeat(800));
    expect(screen.getByText("800 / 1,000 characters")).toBeInTheDocument();
  });

  it("clears the instructions with the rest of the form", () => {
    render(<CVGeneratorPanel />);
    const clear = screen.getByRole("button", { name: "Clear" });
    const fields = ["Job Description", "Job Title", "Company Name", "Job Post Link", INSTRUCTIONS];
    for (const label of fields) type(label, `${label} text`);
    fireEvent.click(clear);

    for (const label of fields) expect(screen.getByRole("textbox", { name: label })).toHaveValue("");
    expect(clear).toBeDisabled();
  });

  it("can clear instructions written on their own", () => {
    render(<CVGeneratorPanel />);
    const clear = screen.getByRole("button", { name: "Clear" });
    expect(clear).toBeDisabled();

    type(INSTRUCTIONS, "keep it to one page");
    expect(clear).toBeEnabled();
    fireEvent.click(clear);

    expect(screen.getByRole("textbox", { name: INSTRUCTIONS })).toHaveValue("");
    expect(clear).toBeDisabled();
  });
});
