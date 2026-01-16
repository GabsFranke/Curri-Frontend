import { ChatStoreState, ChatStoreActions } from "../chatStore";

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
  setActiveAgentId: state.setActiveAgentId,
  setModelGroup: state.setModelGroup,
  setFastModel: state.setFastModel,
  setQualityModel: state.setQualityModel,
});

export const selectSessionState =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId];

export const selectUiAction = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.uiAction;

export const selectStreamingMessage =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.streamingMessage;
