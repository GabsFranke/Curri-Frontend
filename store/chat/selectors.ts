import { ChatStoreState, ChatStoreActions } from "../chatStore";
import { EMPTY_TURN_STREAM } from "@/lib/chat/turnStream";

export const selectChatActions = (
  state: ChatStoreState & ChatStoreActions
) => ({
  getSessionState: state.getSessionState,
  createNewSession: state.createNewSession,
  initiateStream: state.initiateStream,
  updateSessionState: state.updateSessionState,
  addMessage: state.addMessage,
  setMessages: state.setMessages,
  setFetchedMessages: state.setFetchedMessages,
  finalizeStream: state.finalizeStream,
  stopStream: state.stopStream,
  cleanupSession: state.cleanupSession,
  setModelGroup: state.setModelGroup,
  setFastModel: state.setFastModel,
  setQualityModel: state.setQualityModel,
});

export const selectSessionState =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId];

export const selectUiAction = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.uiAction;

export const selectLiveReasoning =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.liveReasoning || "";

export const selectStreamingMessage =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.streamingMessage;

export const selectTurnStream = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.turnStream ?? EMPTY_TURN_STREAM;
