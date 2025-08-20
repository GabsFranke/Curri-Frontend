import { create } from "zustand";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "error"
  | "closed";

interface StreamingState {
  isStreaming: boolean;
  streamingContent: string;
  connectionStatus: StreamingAgentState;
  setStreamingState: (state: Partial<StreamingState>) => void;
  setConnectionStatus: (status: StreamingAgentState) => void;
  setStreamingContent: (content: string | ((prev: string) => string)) => void;
  setIsStreaming: (isStreaming: boolean) => void;
  reset: () => void;
}

const getDefaultState = () => ({
  isStreaming: false,
  streamingContent: "",
  connectionStatus: "idle" as StreamingAgentState,
});

export const useStreamingAgentStore = create<StreamingState>()(
  (set) => ({
    ...getDefaultState(),
    
    setStreamingState: (state: Partial<StreamingState>) => {
      set((prevState) => ({ ...prevState, ...state }));
    },
    
    setConnectionStatus: (status: StreamingAgentState) => {
      set({ connectionStatus: status });
    },
    
    setStreamingContent: (content: string | ((prev: string) => string)) => {
      set((prevState) => ({
        streamingContent: typeof content === "function" 
          ? content(prevState.streamingContent)
          : content
      }));
    },
    
    setIsStreaming: (isStreaming: boolean) => {
      set({ isStreaming });
    },
    
    reset: () => {
      set(getDefaultState());
    },
  })
);
