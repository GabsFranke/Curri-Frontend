import { useChatStore } from "../chatStore";
import { UiAction } from "@/lib/apiClient";

describe("chatStore - UI Action Queue", () => {
  beforeEach(() => {
    // Reset store before each test
    useChatStore.setState({ sessions: {} });
  });

  it("should enqueue multiple UI actions", () => {
    const sessionId = "test-session";
    const { enqueueUiAction, getSessionState } = useChatStore.getState();

    // Create session first
    useChatStore.getState().createNewSession(sessionId, "supervisor", "fast");

    const action1: UiAction = {
      id: "action-1",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "experience", content: [] },
    };

    const action2: UiAction = {
      id: "action-2",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "skills", content: [] },
    };

    const action3: UiAction = {
      id: "action-3",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "education", content: [] },
    };

    // Enqueue actions
    enqueueUiAction(sessionId, action1);
    enqueueUiAction(sessionId, action2);
    enqueueUiAction(sessionId, action3);

    const session = getSessionState(sessionId);

    // All actions should be in the queue
    expect(session.uiActionQueue).toHaveLength(3);
    expect(session.uiActionQueue[0].id).toBe("action-1");
    expect(session.uiActionQueue[1].id).toBe("action-2");
    expect(session.uiActionQueue[2].id).toBe("action-3");

    // First action should be set as current
    expect(session.uiAction?.id).toBe("action-1");
  });

  it("should dequeue UI actions in order", () => {
    const sessionId = "test-session";
    const { enqueueUiAction, dequeueUiAction, getSessionState } =
      useChatStore.getState();

    // Create session first
    useChatStore.getState().createNewSession(sessionId, "supervisor", "fast");

    const action1: UiAction = {
      id: "action-1",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "experience", content: [] },
    };

    const action2: UiAction = {
      id: "action-2",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "skills", content: [] },
    };

    // Enqueue actions
    enqueueUiAction(sessionId, action1);
    enqueueUiAction(sessionId, action2);

    // Current action should be action-1
    expect(getSessionState(sessionId).uiAction?.id).toBe("action-1");

    // Dequeue action-1
    dequeueUiAction(sessionId);

    // Current action should now be action-2
    expect(getSessionState(sessionId).uiAction?.id).toBe("action-2");
    expect(getSessionState(sessionId).uiActionQueue).toHaveLength(1);

    // Dequeue action-2
    dequeueUiAction(sessionId);

    // No more actions
    expect(getSessionState(sessionId).uiAction).toBeNull();
    expect(getSessionState(sessionId).uiActionQueue).toHaveLength(0);
  });

  it("should set first action as current when queue is empty", () => {
    const sessionId = "test-session";
    const { enqueueUiAction, getSessionState } = useChatStore.getState();

    // Create session first
    useChatStore.getState().createNewSession(sessionId, "supervisor", "fast");

    const action1: UiAction = {
      id: "action-1",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "experience", content: [] },
    };

    // Initially no action
    expect(getSessionState(sessionId).uiAction).toBeNull();

    // Enqueue first action
    enqueueUiAction(sessionId, action1);

    // Should be set as current immediately
    expect(getSessionState(sessionId).uiAction?.id).toBe("action-1");
  });

  it("should clear queue when initiating new stream", () => {
    const sessionId = "test-session";
    const { enqueueUiAction, initiateStream, getSessionState } =
      useChatStore.getState();

    // Create session first
    useChatStore.getState().createNewSession(sessionId, "supervisor", "fast");

    const action1: UiAction = {
      id: "action-1",
      type: "UPDATE_CV_SECTION",
      payload: { cvId: "cv-1", section: "experience", content: [] },
    };

    // Enqueue action
    enqueueUiAction(sessionId, action1);
    expect(getSessionState(sessionId).uiActionQueue).toHaveLength(1);

    // Initiate new stream
    initiateStream(sessionId);

    // Queue should be cleared
    expect(getSessionState(sessionId).uiActionQueue).toHaveLength(0);
    expect(getSessionState(sessionId).uiAction).toBeNull();
  });
});
