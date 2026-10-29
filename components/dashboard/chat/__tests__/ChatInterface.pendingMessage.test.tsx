import React from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatInterface from "../ChatInterface";
import { useChatContextStore } from "@/store/chatContextStore";

const mockStreamAgent = jest.fn();
const mockAddMessage = jest.fn();
const mockStopStreaming = jest.fn();
let mockStreamState = "closed";
let inputProps: { onSendMessage: (text: string) => void; onStopSending: () => void; isSending: boolean; disabled?: boolean } | null = null;

jest.mock("swr", () => ({ __esModule: true, default: () => ({ data: [] }) }));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ user: { sub: "user-1" }, isAuthLoading: false, authError: null }),
}));
jest.mock("../contexts/SessionContext", () => ({
  useSessionContext: () => ({
    sessionId: "session-1",
    messages: [],
    streamState: mockStreamState,
    isLoadingMessages: false,
    uiAction: null,
    stopStreaming: mockStopStreaming,
    streamAgent: mockStreamAgent,
    addMessage: mockAddMessage,
  }),
}));
jest.mock("@/hooks/useChatSessionState", () => ({
  useChatSessionState: () => ({
    model_group: "fast",
    fastModelId: null,
    qualityModelId: null,
    setModelGroup: jest.fn(),
    setFastModel: jest.fn(),
    setQualityModel: jest.fn(),
  }),
}));
jest.mock("@/hooks/useUiActionHandler", () => ({ useUiActionHandler: () => ({ processUiAction: jest.fn() }) }));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/hooks/useContextWarning", () => ({ useContextWarning: () => ({ showWarning: false, severity: "low", percentage: 0 }) }));
jest.mock("@/hooks/useContextWarningState", () => ({ useContextWarningState: () => ({ shouldShow: false, dismiss: jest.fn() }) }));
jest.mock("@/hooks/useChatStatus", () => ({
  useChatStatus: () => ({ mainStatus: null, subStatus: null, isWaitingForUser: false }),
}));
jest.mock("@/lib/api/agent", () => ({ getSessionTodos: jest.fn().mockResolvedValue([]) }));
jest.mock("../components/ChatMessages", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/ChatInput", () => ({
  __esModule: true,
  default: (props: NonNullable<typeof inputProps>) => {
    inputProps = props;
    return null;
  },
}));

const renderChat = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatInterface isVisible />
    </ThemeProvider>
  );

beforeEach(() => {
  mockStreamAgent.mockClear();
  mockAddMessage.mockClear();
  mockStopStreaming.mockClear();
  inputProps = null;
  useChatContextStore.getState().reset();
});

describe("ChatInterface pending message", () => {
  it.each(["closed", "error", "idle"])("sends a requested message when the stream is %s", async (state) => {
    mockStreamState = state;
    renderChat();

    await act(async () => {
      useChatContextStore.getState().requestMessage('Rewrite this line: "Built dashboards"');
    });

    expect(mockStreamAgent).toHaveBeenCalledWith(
      expect.objectContaining({ session_id: "session-1", user_message: 'Rewrite this line: "Built dashboards"' })
    );
    expect(useChatContextStore.getState().pendingMessage).toBeNull();
  });

  it("waits while Curri is still answering", async () => {
    mockStreamState = "streaming";
    renderChat();

    await act(async () => {
      useChatContextStore.getState().requestMessage("Rewrite this line");
    });

    expect(mockStreamAgent).not.toHaveBeenCalled();
    expect(useChatContextStore.getState().pendingMessage).toBe("Rewrite this line");
  });
});

describe("ChatInterface sending", () => {
  it("sends every context item with the message, notes them on it, and clears them", () => {
    mockStreamState = "closed";
    act(() => {
      const store = useChatContextStore.getState();
      store.addCvToContext({ id: "cv-1", cv_name: "Backend CV" } as never);
      store.addLineToContext({ cvId: "cv-1", cvName: "Backend CV", lineText: "Led a team" });
    });
    renderChat();

    act(() => inputProps!.onSendMessage("Make it shorter"));

    expect(mockStreamAgent).toHaveBeenCalledWith(
      expect.objectContaining({
        user_message: "Make it shorter",
        context: {
          items: [
            expect.objectContaining({ type: "cv", label: "Backend CV", cvId: "cv-1" }),
            expect.objectContaining({ type: "line", label: "Led a team", lineText: "Led a team" }),
          ],
        },
      })
    );
    expect(mockAddMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "USER",
        metadata: { contextItems: [expect.objectContaining({ type: "cv" }), expect.objectContaining({ type: "line" })] },
      })
    );
    expect(useChatContextStore.getState().items).toEqual([]);
  });

  it("keeps the input open while Curri works, and Stop cancels the run with a note", () => {
    mockStreamState = "streaming";
    renderChat();

    expect(inputProps!.isSending).toBe(true);
    expect(inputProps!.disabled).toBe(false);

    act(() => inputProps!.onStopSending());

    expect(mockStopStreaming).toHaveBeenCalledTimes(1);
    expect(mockAddMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "SYSTEM",
        content: "Stopped. Nothing after the last finished step was kept.",
        metadata: { type: "stopped_note" },
      })
    );
  });
});
