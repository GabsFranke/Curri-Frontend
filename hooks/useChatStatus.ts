import { useState, useEffect, useRef } from "react";
import { ChatMessage } from "@/components/dashboard/chat/types/chat.types";

const DEFAULT_STATUS = "Processing your request...";

/**
 * Tracks the current agent status from route_to messages.
 * Returns the most recent user_facing_msg while the agent is processing.
 * Falls back to a generic message if no user_facing_msg is available.
 */
export function useChatStatus(
  messages: ChatMessage[],
  isAgentProcessing: boolean
): string | null {
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const lastProcessedIndexRef = useRef(0);
  const hasSetStatusRef = useRef(false);

  useEffect(() => {
    // If agent stopped processing, clear status after a brief delay
    if (!isAgentProcessing) {
      const timer = setTimeout(() => {
        setCurrentStatus(null);
        lastProcessedIndexRef.current = 0;
        hasSetStatusRef.current = false;
      }, 500);
      return () => clearTimeout(timer);
    }

    // If agent just started and we haven't set any status yet, show default
    if (isAgentProcessing && !hasSetStatusRef.current) {
      setCurrentStatus(DEFAULT_STATUS);
      hasSetStatusRef.current = true;
    }

    // Process new messages to find the latest route_to with user_facing_msg
    const newMessages = messages.slice(lastProcessedIndexRef.current);

    for (const msg of newMessages) {
      // Check if this is a route_to call with user_facing_msg
      if (
        msg.metadata?.tool_name === "route_to" &&
        msg.metadata?.user_facing_msg
      ) {
        const statusMsg = String(msg.metadata.user_facing_msg).trim();
        if (statusMsg.length > 0) {
          setCurrentStatus(statusMsg);
          hasSetStatusRef.current = true;
        }
      }
    }

    lastProcessedIndexRef.current = messages.length;
  }, [messages, isAgentProcessing]);

  return isAgentProcessing ? currentStatus : null;
}
