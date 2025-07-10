import { create } from "zustand";
import { UiAction } from "@/lib/apiClient";
import { StreamingAgentState, StreamMessage } from "@/hooks/useStreamingAgent";
import { InvokeAgentPayload } from "@/lib/apiClient";

type StreamAgentFunction = (
  payload: InvokeAgentPayload,
  file?: File
) => Promise<void>;

interface StreamingAgentStateStore {
  state: StreamingAgentState;
  streamingMessage: string;
  messages: StreamMessage[];
  uiAction: UiAction | null;
  streamAgent: StreamAgentFunction;
  activeTaskId: string | null;
  setState: (state: StreamingAgentState) => void;
  setStreamingMessage: (message: string | ((prev: string) => string)) => void;
  addMessage: (message: StreamMessage) => void;
  setUiAction: (uiAction: UiAction | null) => void;
  setStreamAgent: (fn: StreamAgentFunction) => void;
  setActiveTaskId: (taskId: string | null) => void;
  resetState: () => void;
}

const initialState = {
  state: "idle" as StreamingAgentState,
  streamingMessage: "",
  messages: [],
  uiAction: null,
  activeTaskId: null,
  streamAgent: async () => {
    console.warn("streamAgent function not initialized");
  },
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
    setStreamAgent: (fn) => set({ streamAgent: fn }),
    setActiveTaskId: (taskId) => set({ activeTaskId: taskId }),
    resetState: () => set(initialState),
  })
);
