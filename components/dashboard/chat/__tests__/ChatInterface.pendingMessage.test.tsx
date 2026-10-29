import React from "react";
import { act, render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatInterface from "../ChatInterface";
import { useChatContextStore } from "@/store/chatContextStore";

const mockStreamAgent = jest.fn();
let mockStreamState = "closed";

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
    stopStreaming: jest.fn(),
    streamAgent: mockStreamAgent,
    addMessage: jest.fn(),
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
jest.mock("@/hooks/useContextGathering", () => ({ useContextGathering: () => ({ contextGroups: [] }) }));
jest.mock("@/hooks/useChatStatus", () => ({
  useChatStatus: () => ({ mainStatus: null, subStatus: null, isWaitingForUser: false }),
}));
jest.mock("@/lib/api/agent", () => ({ getSessionTodos: jest.fn().mockResolvedValue([]) }));
jest.mock("../components/ChatHeader", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/ChatMessages", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/ChatInput", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/ChatStatusBar", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/HistoryPanel", () => ({ __esModule: true, default: () => null }));
jest.mock("../components/TodoPanel", () => ({ TodoPanel: () => null }));

const renderChat = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatInterface isVisible isHistoryPanelOpen={false} onHistoryToggle={jest.fn()} />
    </ThemeProvider>
  );

beforeEach(() => {
  mockStreamAgent.mockClear();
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
