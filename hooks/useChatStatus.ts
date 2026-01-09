import { useState, useEffect, useRef } from "react";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

const DEFAULT_STATUS = "Processing your request...";

interface ChatStatus {
  mainStatus: string | null;
  subStatus: string | null;
}

/**
 * Tracks the current agent status from route_to messages and tool calls.
 * Returns:
 * - mainStatus: From route_to user_facing_msg (agent activity)
 * - subStatus: From tool call user_facing_msg (current action)
 */
export function useChatStatus(
  messages: ChatMessage[],
  isAgentProcessing: boolean
): ChatStatus {
  const [mainStatus, setMainStatus] = useState<string | null>(null);
  const [subStatus, setSubStatus] = useState<string | null>(null);
  const lastProcessedIndexRef = useRef(0);
  const hasSetStatusRef = useRef(false);

  useEffect(() => {
    // If agent stopped processing, clear status after a brief delay
    if (!isAgentProcessing) {
      const timer = setTimeout(() => {
        setMainStatus(null);
        setSubStatus(null);
        lastProcessedIndexRef.current = 0;
        hasSetStatusRef.current = false;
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
  }, [messages, isAgentProcessing]);

  return {
    mainStatus: isAgentProcessing ? mainStatus : null,
    subStatus: isAgentProcessing ? subStatus : null,
  };
}
