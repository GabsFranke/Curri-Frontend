import { ChatStoreState } from "../chatStore";
import { EMPTY_TURN_STREAM } from "@/lib/chat/turnStream";

export const selectUiAction = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.uiAction;

export const selectStreamingMessage =
  (sessionId: string) => (state: ChatStoreState) =>
    state.sessions[sessionId]?.streamingMessage;

export const selectTurnStream = (sessionId: string) => (state: ChatStoreState) =>
  state.sessions[sessionId]?.turnStream ?? EMPTY_TURN_STREAM;
