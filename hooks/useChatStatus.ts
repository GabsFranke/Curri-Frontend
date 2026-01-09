import { useState, useEffect, useRef } from "react";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

const DEFAULT_STATUS = "Processing your request...";
const WAITING_STATUS = "Waiting for your input...";

interface ChatStatus {
  mainStatus: string | null;
  subStatus: string | null;
  isWaitingForUser: boolean;
}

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
  const [mainStatus, setMainStatus] = useState<string | null>(null);
  const [subStatus, setSubStatus] = useState<string | null>(null);
  const [isWaitingForUser, setIsWaitingForUser] = useState(false);
  const lastProcessedIndexRef = useRef(0);
  const hasSetStatusRef = useRef(false);

  useEffect(() => {
    // If agent stopped processing, clear status after a brief delay
    // BUT keep waiting state if we're waiting for user
    if (!isAgentProcessing) {
      const timer = setTimeout(() => {
        if (!isWaitingForUser) {
          setMainStatus(null);
          setSubStatus(null);
          setIsWaitingForUser(false);
          lastProcessedIndexRef.current = 0;
          hasSetStatusRef.current = false;
        }
      }, 500);
      return () => clearTimeout(timer);
    }

    // If agent just started and we haven't set any status yet, show default
    if (isAgentProcessing && !hasSetStatusRef.current) {
      setMainStatus(DEFAULT_STATUS);
      hasSetStatusRef.current = true;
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
          setMainStatus(statusMsg);
          hasSetStatusRef.current = true;
        }
      }

      // Detect wait_for_user routing
      if (
        msg.metadata?.tool_name === "route_to" &&
        msg.metadata?.next_agent === "wait_for_user"
      ) {
        setMainStatus(WAITING_STATUS);
        setIsWaitingForUser(true);
        hasSetStatusRef.current = true;
      }

      // Clear waiting state when user sends a new message
      if (msg.role === "USER" && isWaitingForUser) {
        setIsWaitingForUser(false);
        setMainStatus(DEFAULT_STATUS);
      }

      // Sub-status: other tool calls with user_facing_msg (current action)
      if (
        msg.role === "TOOL_CALL" &&
        msg.metadata?.tool_name !== "route_to" &&
        msg.metadata?.user_facing_msg
      ) {
        const subStatusMsg = String(msg.metadata.user_facing_msg).trim();
        if (subStatusMsg.length > 0) {
          setSubStatus(subStatusMsg);
        }
      }

      // Clear sub-status when tool result arrives
      if (msg.role === "TOOL_RESULT") {
        setSubStatus(null);
      }
    }

    lastProcessedIndexRef.current = messages.length;
  }, [messages, isAgentProcessing, isWaitingForUser]);

  return {
    mainStatus: isWaitingForUser ? WAITING_STATUS : (isAgentProcessing ? mainStatus : null),
    subStatus: isAgentProcessing ? subStatus : null,
    isWaitingForUser,
  };
}
