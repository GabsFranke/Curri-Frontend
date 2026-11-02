import { useReducer, useEffect, useRef } from "react";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";
import { STREAMING_MESSAGE_ID } from "@/components/dashboard/chat/components/turn/turnModel";

const DEFAULT_STATUS = "Processing your request...";
const WORKING_STATUS = "Working on it...";

interface ChatStatus {
  mainStatus: string | null;
  subStatus: string | null;
}

interface StatusState {
  mainStatus: string | null;
  subStatus: string | null;
  hasSetStatus: boolean;
}

type StatusAction =
  | { type: "SET_MAIN_STATUS"; payload: string }
  | { type: "SET_SUB_STATUS"; payload: string }
  | { type: "CLEAR_SUB_STATUS" }
  | { type: "RESET_STATUS" }
  | { type: "SET_DEFAULT_STATUS" };

function statusReducer(state: StatusState, action: StatusAction): StatusState {
  switch (action.type) {
    case "SET_MAIN_STATUS":
      return {
        ...state,
        mainStatus: action.payload,
        hasSetStatus: true,
      };
    case "SET_SUB_STATUS":
      return {
        ...state,
        subStatus: action.payload,
      };
    case "CLEAR_SUB_STATUS":
      return {
        ...state,
        subStatus: null,
      };
    case "RESET_STATUS":
      return {
        mainStatus: null,
        subStatus: null,
        hasSetStatus: false,
      };
    case "SET_DEFAULT_STATUS":
      return {
        ...state,
        mainStatus: DEFAULT_STATUS,
        hasSetStatus: true,
      };
    default:
      return state;
  }
}

const initialState: StatusState = {
  mainStatus: null,
  subStatus: null,
  hasSetStatus: false,
};

/**
 * Tracks the current status of Curri's run from its tool calls.
 * Returns:
 * - mainStatus: "Working on it..." while a `task` call is open, else the default
 * - subStatus: From other tool calls' user_facing_msg (current action)
 */
export function useChatStatus(
  messages: ChatMessage[],
  isAgentProcessing: boolean
): ChatStatus {
  const [state, dispatch] = useReducer(statusReducer, initialState);
  const lastProcessedIndexRef = useRef(0);

  useEffect(() => {
    // If agent stopped processing, clear status after a brief delay
    if (!isAgentProcessing) {
      const timer = setTimeout(() => {
        dispatch({ type: "RESET_STATUS" });
        lastProcessedIndexRef.current = 0;
      }, 500);
      return () => clearTimeout(timer);
    }

    // If agent just started and we haven't set any status yet, show default
    if (!state.hasSetStatus) {
      dispatch({ type: "SET_DEFAULT_STATUS" });
    }

    // Process new messages to find the latest statuses
    const newMessages = messages.slice(lastProcessedIndexRef.current);

    for (const msg of newMessages) {
      const isTask = msg.metadata?.tool_name === "task";

      // Main status: a task call is open until its result arrives
      if (isTask && msg.role === "TOOL_CALL") {
        dispatch({ type: "SET_MAIN_STATUS", payload: WORKING_STATUS });
      } else if (isTask && msg.role === "TOOL_RESULT") {
        dispatch({ type: "SET_MAIN_STATUS", payload: DEFAULT_STATUS });
      }

      // Sub-status: other tool calls with user_facing_msg (current action)
      if (
        msg.role === "TOOL_CALL" &&
        !isTask &&
        msg.metadata?.user_facing_msg
      ) {
        const subStatusMsg = String(msg.metadata.user_facing_msg).trim();
        if (subStatusMsg.length > 0) {
          dispatch({ type: "SET_SUB_STATUS", payload: subStatusMsg });
        }
      }

      // Clear sub-status when tool result arrives
      if (msg.role === "TOOL_RESULT") {
        dispatch({ type: "CLEAR_SUB_STATUS" });
      }
    }

    // The streaming row (the text Curri is typing) is temporary and always last: it is not
    // counted as read, so the row that takes its place, or arrives after it, is read next time.
    // Counting it froze the sub-status for the rest of the run when the streamed text was
    // never saved (only whitespace, or a call that failed mid-stream).
    const last = messages[messages.length - 1];
    lastProcessedIndexRef.current =
      last?.id === STREAMING_MESSAGE_ID ? messages.length - 1 : messages.length;
  }, [messages, isAgentProcessing, state.hasSetStatus]);

  return {
    mainStatus: isAgentProcessing ? state.mainStatus : null,
    subStatus: isAgentProcessing ? state.subStatus : null,
  };
}
