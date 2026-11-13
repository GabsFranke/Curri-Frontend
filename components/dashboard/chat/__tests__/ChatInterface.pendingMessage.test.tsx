import React from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatInterface from "../ChatInterface";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatStore } from "@/store/chatStore";
import { EMPTY_TURN_STREAM, applyTurnEvents } from "@/lib/chat/turnStream";

const mockStreamAgent = jest.fn().mockResolvedValue(false);
const mockAddMessage = jest.fn();
const mockStopStreaming = jest.fn();
let mockStreamState = "closed";
let mockMessages: Array<{ id: string; role: string }> = [];
let mockThinkingLevel: string | undefined;
const mockSetThinkingLevel = jest.fn();
const mockModels: Record<string, { thinking?: { levels: string[]; default: string } }> = {
  "claude-a": { thinking: { levels: ["off", "low", "high"], default: "high" } },
  "plain-b": {},
};
let mockActiveModelId = "claude-a";
let messagesProps: { stoppedTurns?: number[]; notice?: string; turnStream?: { elements: Array<{ key: string; text: string }> } } | null = null;
let inputProps: { onSendMessage: (text: string) => void; onStopSending: () => void; isSending: boolean; disabled?: boolean } | null = null;

jest.mock("swr", () => ({ __esModule: true, default: () => ({ data: [] }) }));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ user: { sub: "user-1" }, isAuthLoading: false, authError: null }),
}));
jest.mock("../contexts/SessionContext", () => ({
  useSessionContext: () => ({
    sessionId: "session-1",
    messages: mockMessages,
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
    bestModelId: null,
    thinkingLevel: mockThinkingLevel,
    setModelGroup: jest.fn(),
    setFastModel: jest.fn(),
    setQualityModel: jest.fn(),
    setBestModel: jest.fn(),
    setThinkingLevel: mockSetThinkingLevel,
  }),
}));
jest.mock("@/hooks/useModelConfig", () => ({
  useModelConfig: () => ({ getModelById: (id: string) => mockModels[id] }),
}));
jest.mock("@/hooks/useUiActionHandler", () => ({ useUiActionHandler: () => ({ processUiAction: jest.fn() }) }));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ modelId: mockActiveModelId, provider: "openai" }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/hooks/useContextWarning", () => ({ useContextWarning: () => ({ showWarning: false, severity: "low", percentage: 0 }) }));
jest.mock("@/hooks/useContextWarningState", () => ({ useContextWarningState: () => ({ shouldShow: false, dismiss: jest.fn() }) }));
jest.mock("@/lib/api/agent", () => ({ getSessionTodos: jest.fn().mockResolvedValue([]) }));
jest.mock("../components/ChatMessages", () => ({
  __esModule: true,
  default: (props: NonNullable<typeof messagesProps>) => {
    messagesProps = props;
    return null;
  },
}));
jest.mock("../components/ChatInput", () => ({
  __esModule: true,
  default: (props: NonNullable<typeof inputProps>) => {
    inputProps = props;
    return null;
  },
}));

const renderChat = (props: Partial<React.ComponentProps<typeof ChatInterface>> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatInterface isVisible {...props} />
    </ThemeProvider>
  );

beforeEach(() => {
  mockStreamAgent.mockClear();
  mockAddMessage.mockClear();
  mockStopStreaming.mockReset();
  mockMessages = [];
  inputProps = null;
  messagesProps = null;
  mockThinkingLevel = undefined;
  mockActiveModelId = "claude-a";
  mockSetThinkingLevel.mockClear();
  localStorage.clear();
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

  it.each(["streaming", "disconnected"])("waits while Curri is still answering (%s)", async (state) => {
    mockStreamState = state;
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

  it("keeps the input open while Curri works, and Stop cancels the run and closes the turn with a note", async () => {
    mockStreamState = "streaming";
    mockMessages = [{ id: "u1", role: "USER" }, { id: "a1", role: "AGENT" }, { id: "u2", role: "USER" }];
    // Stop counts the turns in the store when it is pressed, not from the rows the chat last rendered.
    useChatStore.getState().createNewSession("session-1", "fast");
    useChatStore.getState().setMessages("session-1", mockMessages as never);
    mockStopStreaming.mockResolvedValue(true);
    renderChat();

    expect(inputProps!.isSending).toBe(true);
    expect(inputProps!.disabled).toBe(false);

    await act(async () => inputProps!.onStopSending());

    expect(mockStopStreaming).toHaveBeenCalledTimes(1);
    expect(messagesProps!.stoppedTurns).toEqual([2]);
    // The note is kept in this browser, so it outlives a refetch.
    expect(JSON.parse(localStorage.getItem("curri-chat-stopped:session-1")!)).toEqual([2]);
  });

  it("adds no note when there was no run to stop", async () => {
    mockStreamState = "connecting";
    mockMessages = [{ id: "u1", role: "USER" }];
    useChatStore.getState().createNewSession("session-1", "fast");
    useChatStore.getState().setMessages("session-1", mockMessages as never);
    mockStopStreaming.mockResolvedValue(false);
    renderChat();

    await act(async () => inputProps!.onStopSending());

    expect(messagesProps!.stoppedTurns).toEqual([]);
  });

  it("counts a stream waiting for the network as busy", () => {
    mockStreamState = "disconnected";
    renderChat();
    expect(inputProps!.isSending).toBe(true);
  });

  it("shows the stream's notice apart from Curri's text", () => {
    mockStreamState = "error";
    act(() => {
      useChatStore.getState().createNewSession("session-1", "fast");
      useChatStore.getState().updateSessionState("session-1", { streamNotice: "Connection lost." });
    });
    renderChat();
    expect(messagesProps!.notice).toBe("Connection lost.");
  });
});

describe("ChatInterface thinking", () => {
  const send = () => {
    mockStreamState = "closed";
    renderChat();
    act(() => inputProps!.onSendMessage("Go"));
    return mockStreamAgent.mock.calls[0][0];
  };

  it("sends the chosen level when the active model lists it", () => {
    mockThinkingLevel = "low";
    expect(send()).toMatchObject({ thinking_level: "low" });
  });

  it("sends no level when none is chosen", () => {
    expect(send().thinking_level).toBeUndefined();
  });

  it("sends no level the active model does not list, and resets it to the model's default", () => {
    mockThinkingLevel = "xhigh";
    expect(send().thinking_level).toBeUndefined();
    expect(mockSetThinkingLevel).toHaveBeenCalledWith(undefined);
  });

  it("sends no level for a model without a thinking control", () => {
    mockActiveModelId = "plain-b";
    mockThinkingLevel = "low";
    expect(send().thinking_level).toBeUndefined();
  });

  it("keeps a level the active model lists", () => {
    mockThinkingLevel = "low";
    send();
    expect(mockSetThinkingLevel).not.toHaveBeenCalled();
  });

  it("passes the level and the stream's elements on", () => {
    mockStreamState = "streaming";
    mockThinkingLevel = "high";
    act(() => {
      useChatStore.getState().createNewSession("session-1", "fast");
      useChatStore.getState().updateSessionState("session-1", {
        turnStream: applyTurnEvents(EMPTY_TURN_STREAM, [
          { id: 1, event: "block_start", data: { key: "c1:0", callId: "c1", blockIndex: 0, kind: "thinking", agent: { name: "Curri", parentToolCallId: null } } },
          { id: 2, event: "block_delta", data: { key: "c1:0", text: "Weighing the options" } },
        ]),
      });
    });
    renderChat();
    expect(messagesProps!.turnStream?.elements.map((e) => [e.key, e.text])).toEqual([["c1:0", "Weighing the options"]]);
    expect(inputProps).toMatchObject({ selectedThinkingLevel: "high" });
  });
});

describe("ChatInterface initial message", () => {
  const initial = (context?: Record<string, unknown>) => ({ payload: { user_message: "Tailor my CV", context } as never });

  it("sends the payload's own context and keeps the user's chips, which did not go", () => {
    mockStreamState = "idle";
    act(() => useChatContextStore.getState().addCvToContext({ id: "cv-9", cv_name: "Design CV" } as never));
    renderChat({ initialMessage: initial({ cvId: "cv-1", jobTitle: "Staff Engineer" }) });

    expect(mockStreamAgent).toHaveBeenCalledWith(expect.objectContaining({ context: { cvId: "cv-1", jobTitle: "Staff Engineer" } }), undefined, undefined);
    expect(useChatContextStore.getState().items).toHaveLength(1);
  });

  it("sends an empty context as it is, and neither sends nor clears the chips", () => {
    mockStreamState = "idle";
    act(() => useChatContextStore.getState().addCvToContext({ id: "cv-9", cv_name: "Design CV" } as never));
    renderChat({ initialMessage: initial({}) });

    expect(mockStreamAgent).toHaveBeenCalledWith(expect.objectContaining({ context: {} }), undefined, undefined);
    expect(useChatContextStore.getState().items).toHaveLength(1);
  });

  it("sends the initial message's files with it", () => {
    mockStreamState = "idle";
    const files = [new File(["x"], "a.png", { type: "image/png" }), new File(["y"], "b.png", { type: "image/png" })];
    renderChat({ initialMessage: { payload: { user_message: "Design this template." } as never, files } });

    expect(mockStreamAgent).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: "Design this template." }),
      undefined,
      files
    );
  });

  it("sends the chips when the payload has no context, and clears them", () => {
    mockStreamState = "idle";
    act(() => useChatContextStore.getState().addCvToContext({ id: "cv-9", cv_name: "Design CV" } as never));
    renderChat({ initialMessage: initial() });

    expect(mockStreamAgent).toHaveBeenCalledWith(
      expect.objectContaining({ context: { items: [expect.objectContaining({ type: "cv", cvId: "cv-9" })] } }),
      undefined,
      undefined
    );
    expect(useChatContextStore.getState().items).toEqual([]);
  });
});
