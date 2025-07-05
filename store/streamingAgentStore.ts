import { create } from "zustand";
import { UiAction } from "@/lib/apiClient";
import { StreamingAgentState, StreamMessage } from "@/hooks/useStreamingAgent";

interface StreamingAgentStateStore {
  state: StreamingAgentState;
  streamingMessage: string;
  messages: StreamMessage[];
  uiAction: UiAction | null;
  setState: (state: StreamingAgentState) => void;
  setStreamingMessage: (message: string | ((prev: string) => string)) => void;
  addMessage: (message: StreamMessage) => void;
  setUiAction: (uiAction: UiAction | null) => void;
  resetState: () => void;
}

const initialState = {
  state: "idle" as StreamingAgentState,
  streamingMessage: "",
  messages: [],
  uiAction: null,
};

export const useStreamingAgentStore = create<StreamingAgentStateStore>()(
  (set) => ({
    ...initialState,
    setState: (state) => set({ state }),
    setStreamingMessage: (message) =>
      set((prevState) => ({
        streamingMessage:
          typeof message === "function"
            ? message(prevState.streamingMessage)
            : message,
      })),
    addMessage: (message) =>
      set((state) => ({ messages: [...state.messages, message] })),
    setUiAction: (uiAction) => set({ uiAction }),
    resetState: () => set(initialState),
  })
);
