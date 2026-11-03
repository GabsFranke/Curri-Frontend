import type { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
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

const NO_LIVE_CALLS: ChatMessage[] = [];

export const selectLiveCalls =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.liveCalls ?? NO_LIVE_CALLS;

export const selectStreamingMessage =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.streamingMessage;
