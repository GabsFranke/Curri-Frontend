import { useReducer, useEffect, useRef } from "react";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

const DEFAULT_STATUS = "Processing your request...";
const WAITING_STATUS = "Waiting for your input...";

interface ChatStatus {
  mainStatus: string | null;
  subStatus: string | null;
  isWaitingForUser: boolean;
}

interface StatusState {
  mainStatus: string | null;
  subStatus: string | null;
  waitingReason: string | null;
  isWaitingForUser: boolean;
  hasSetStatus: boolean;
}

type StatusAction =
  | { type: "SET_MAIN_STATUS"; payload: string }
  | { type: "SET_SUB_STATUS"; payload: string }
  | { type: "CLEAR_SUB_STATUS" }
  | { type: "SET_WAITING_FOR_USER"; payload?: string }
  | { type: "CLEAR_WAITING_STATE" }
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
    case "SET_WAITING_FOR_USER":
      return {
        ...state,
        mainStatus: WAITING_STATUS,
        waitingReason: action.payload || null,
        isWaitingForUser: true,
        hasSetStatus: true,
      };
    case "CLEAR_WAITING_STATE":
      return {
        ...state,
        isWaitingForUser: false,
        waitingReason: null,
        mainStatus: DEFAULT_STATUS,
      };
    case "RESET_STATUS":
      return {
        mainStatus: null,
        subStatus: null,
        waitingReason: null,
        isWaitingForUser: false,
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
  waitingReason: null,
  isWaitingForUser: false,
  hasSetStatus: false,
};

/**
 * Tracks the current agent status from route_to messages and tool calls.
 * Returns:
 * - mainStatus: From route_to user_facing_msg (agent activity)
 * - subStatus: From tool call user_facing_msg (current action)
 * - isWaitingForUser: True when agent routes to wait_for_user
 */
export function useChatStatus(
  messages: ChatMessage[],
  isAgentProcessing: boolean
): ChatStatus {
  const [state, dispatch] = useReducer(statusReducer, initialState);
  const lastProcessedIndexRef = useRef(0);

  useEffect(() => {
    // On initial load (not processing), scan all messages to detect waiting state
    if (!isAgentProcessing && lastProcessedIndexRef.current === 0 && messages.length > 0) {
      // Scan from the end to find the most recent wait_for_user routing
      for (let i = messages.length - 1; i >= 0; i--) {
        const msg = messages[i];
        
        // Stop if we hit a user message (means conversation continued)
        if (msg.role === "USER") {
          break;
        }

        // Check for wait_for_user routing
        if (msg.metadata?.tool_name === "route_to") {
          let isWaitingForUser = false;
          let waitingReason: string | undefined;

          if (msg.role === "TOOL_CALL" && msg.metadata?.tool_input) {
            const toolInput = msg.metadata.tool_input as { next?: string };
            isWaitingForUser = toolInput.next === "wait_for_user";
          }

          if (msg.role === "TOOL_RESULT" && msg.metadata?.tool_output) {
            try {
              const toolOutput = JSON.parse(
                msg.metadata.tool_output as string
              ) as { next_agent?: string; user_facing_msg?: string };
              isWaitingForUser = toolOutput.next_agent === "wait_for_user";
              if (isWaitingForUser && toolOutput.user_facing_msg) {
                waitingReason = String(toolOutput.user_facing_msg).trim();
              }
            } catch {
              // Ignore parse errors
            }
          }

          if (isWaitingForUser) {
            dispatch({ type: "SET_WAITING_FOR_USER", payload: waitingReason });
            break;
          }
        }
      }
      lastProcessedIndexRef.current = messages.length;
      return;
    }

    // If agent stopped processing, clear status after a brief delay
    // BUT keep waiting state if we're waiting for user
    if (!isAgentProcessing) {
      const timer = setTimeout(() => {
        if (!state.isWaitingForUser) {
          dispatch({ type: "RESET_STATUS" });
          lastProcessedIndexRef.current = 0;
        }
      }, 500);
      return () => clearTimeout(timer);
    }

    // If agent just started and we haven't set any status yet, show default
    if (isAgentProcessing && !state.hasSetStatus) {
      dispatch({ type: "SET_DEFAULT_STATUS" });
    }

    // Process new messages to find the latest statuses
    const newMessages = messages.slice(lastProcessedIndexRef.current);

    for (const msg of newMessages) {
      // Main status: route_to with user_facing_msg (agent activity)
      if (
        msg.metadata?.tool_name === "route_to" &&
        msg.metadata?.user_facing_msg
      ) {
        const statusMsg = String(msg.metadata.user_facing_msg).trim();
        if (statusMsg.length > 0) {
          dispatch({ type: "SET_MAIN_STATUS", payload: statusMsg });
        }
      }

      // Detect wait_for_user routing
      // Check both TOOL_CALL (tool_input.next) and TOOL_RESULT (tool_output.next_agent)
      if (msg.metadata?.tool_name === "route_to") {
        let isWaitingForUser = false;
        let waitingReason: string | undefined;

        // Check TOOL_CALL: tool_input.next === "wait_for_user"
        if (msg.role === "TOOL_CALL" && msg.metadata?.tool_input) {
          const toolInput = msg.metadata.tool_input as { next?: string };
          isWaitingForUser = toolInput.next === "wait_for_user";
        }

        // Check TOOL_RESULT: parse tool_output JSON and check next_agent
        if (msg.role === "TOOL_RESULT" && msg.metadata?.tool_output) {
          try {
            const toolOutput = JSON.parse(
              msg.metadata.tool_output as string
            ) as { next_agent?: string; user_facing_msg?: string };
            isWaitingForUser = toolOutput.next_agent === "wait_for_user";
            if (isWaitingForUser && toolOutput.user_facing_msg) {
              waitingReason = String(toolOutput.user_facing_msg).trim();
            }
          } catch {
            // Ignore parse errors
          }
        }

        if (isWaitingForUser) {
          dispatch({ type: "SET_WAITING_FOR_USER", payload: waitingReason });
        }
      }

      // Clear waiting state when user sends a new message
      if (msg.role === "USER" && state.isWaitingForUser) {
        dispatch({ type: "CLEAR_WAITING_STATE" });
      }

      // Sub-status: other tool calls with user_facing_msg (current action)
      if (
        msg.role === "TOOL_CALL" &&
        msg.metadata?.tool_name !== "route_to" &&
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

    lastProcessedIndexRef.current = messages.length;
  }, [messages, isAgentProcessing, state.hasSetStatus, state.isWaitingForUser]);

  return {
    mainStatus: state.isWaitingForUser ? WAITING_STATUS : (isAgentProcessing ? state.mainStatus : null),
    subStatus: state.isWaitingForUser && state.waitingReason ? state.waitingReason : (isAgentProcessing ? state.subStatus : null),
    isWaitingForUser: state.isWaitingForUser,
  };
}
