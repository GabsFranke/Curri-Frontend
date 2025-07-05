import { useCallback, useRef, useEffect } from "react";
import { ChatMessageRole } from "@/store/chatSessionStore";
import { InvokeAgentPayload, getAuthToken, UiAction } from "@/lib/apiClient";
import logger from "@/lib/logger";
import { useApiClient } from "./useApiClient";
import { useProfileStore } from "@/store/profileStore";
import { useStreamingAgentStore } from "@/store/streamingAgentStore";

export type StreamingAgentState =
  | "idle"
  | "connecting"
  | "streaming"
  | "error"
  | "closed"
  | "fallback";

export interface StreamMessage {
  role: ChatMessageRole;
  content: string;
  tool_call?: {
    id: string;
    name: string;
    args: any;
  };
  tool_call_id?: string;
  metadata?: {
    type: "tool_call" | "tool_result" | "agent_response";
    tool_name?: string;
    agent_type?: string;
    [key: string]: unknown;
  };
}

export type StreamEvent =
  | { event: "connected"; data: { streamId: string } }
  | { event: "token"; data: { text: string } }
  | { event: "message"; data: StreamMessage }
  | { event: "final_response"; data: { text: string } }
  | { event: "ui_action"; data: UiAction }
  | { event: "end"; data: { status: string } }
  | { event: "error"; data: { message: string } };

interface FallbackDetectionState {
  firstEventReceived: boolean;
  lastFullContent: string;
  deltaCount: number;
  timeoutId: number | null;
}

export const useStreamingAgent = () => {
  const {
    state,
    streamingMessage,
    messages,
    uiAction,
    setState,
    setStreamingMessage,
    addMessage,
    setUiAction,
    resetState,
  } = useStreamingAgentStore();
  const eventSourceRef = useRef<EventSource | null>(null);
  const fallbackDetectionRef = useRef<FallbackDetectionState>({
    firstEventReceived: false,
    lastFullContent: "",
    deltaCount: 0,
    timeoutId: null,
  });
  const { initiateStream } = useApiClient();

  // Constants for connection handshake
  const HANDSHAKE_TIMEOUT_MS = 10000; // 10 seconds to connect

  const streamAgent = useCallback(
    async (payload: InvokeAgentPayload, file?: File) => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }

      // Clear any existing timeouts
      if (fallbackDetectionRef.current.timeoutId) {
        clearTimeout(fallbackDetectionRef.current.timeoutId);
      }

      // Reset fallback detection state
      fallbackDetectionRef.current = {
        firstEventReceived: false,
        lastFullContent: "",
        deltaCount: 0,
        timeoutId: null,
      };

      resetState();
      setState("connecting");

      try {
        const { streamId } = await initiateStream(payload, file);
        const token = await getAuthToken();
        if (!token) {
          throw new Error("Could not retrieve auth token for streaming.");
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "";
        const url = `${apiUrl}/api/v1/agent/stream/connect/${streamId}/${encodeURIComponent(
          token
        )}`;

        const es = new EventSource(url);
        eventSourceRef.current = es;
        setState("streaming");

        // Set up a timeout for the handshake
        fallbackDetectionRef.current.timeoutId = window.setTimeout(() => {
          logger.warn(
            `Handshake timeout: No 'connected' event received within ${
              HANDSHAKE_TIMEOUT_MS / 1000
            }s`
          );
          es.close();
          setState("error");
          setStreamingMessage(
            "Failed to establish a connection with the server. Please try again."
          );
        }, HANDSHAKE_TIMEOUT_MS);

        es.onmessage = (event) => {
          try {
            const parsedData: StreamEvent = JSON.parse(event.data);

            switch (parsedData.event) {
              case "connected":
                // Handshake successful, clear the timeout
                if (fallbackDetectionRef.current.timeoutId) {
                  clearTimeout(fallbackDetectionRef.current.timeoutId);
                  fallbackDetectionRef.current.timeoutId = null;
                }
                logger.debug("Stream connected successfully.");
                break;
              case "message":
                if ("role" in parsedData.data) {
                  addMessage(parsedData.data as StreamMessage);
                  logger.debug("Received message:", parsedData.data);
                }
                break;
              case "token":
                if ("text" in parsedData.data) {
                  fallbackDetectionRef.current.deltaCount++;
                  if (
                    "fullContent" in parsedData.data &&
                    parsedData.data.fullContent
                  ) {
                    fallbackDetectionRef.current.lastFullContent = parsedData
                      .data.fullContent as string;
                  }
                  setStreamingMessage(
                    (prev) => prev + (parsedData.data.text || "")
                  );
                }
                break;
              case "final_response":
                if ("text" in parsedData.data) {
                  const shouldFallback =
                    fallbackDetectionRef.current.deltaCount <= 1 &&
                    fallbackDetectionRef.current.lastFullContent &&
                    parsedData.data.text &&
                    fallbackDetectionRef.current.lastFullContent.length >
                      (parsedData.data.text as string).length * 2;

                  if (shouldFallback) {
                    logger.warn(
                      "Fallback detected: Provider sent full message instead of deltas"
                    );
                    setState("fallback");
                    setStreamingMessage(
                      fallbackDetectionRef.current.lastFullContent
                    );
                  } else {
                    if (parsedData.data.text) {
                      setStreamingMessage(
                        (prev) => prev + (parsedData.data.text || "")
                      );
                    }
                  }
                }
                es.close();
                setState("closed");
                break;
              case "ui_action":
                const action = parsedData.data as unknown as UiAction;
                if (action.type === "UPDATE_STATE" && action.payload) {
                  const profileStore = useProfileStore.getState();
                  for (const key in action.payload) {
                    logger.debug(
                      `[useStreamingAgent] Processing uiAction for section: ${key}`,
                      JSON.stringify(action.payload[key], null, 2)
                    );
                    switch (key) {
                      case "experience":
                        profileStore.applyExperienceImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "education":
                        profileStore.applyEducationImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "skills":
                        profileStore.applySkillsImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "certifications":
                        profileStore.applyCertificationsImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "projects":
                        profileStore.applyProjectsImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "publications":
                        profileStore.applyPublicationsImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "awards":
                        profileStore.applyAwardsImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      case "volunteerExperience":
                        profileStore.applyVolunteerExperienceImportSuggestions(
                          (action.payload as any)[key]
                        );
                        break;
                      default:
                        logger.warn(
                          `Unknown payload key in UPDATE_STATE action: ${key}`
                        );
                    }
                  }
                } else {
                  setUiAction(action);
                }
                break;
              case "end":
                es.close();
                setState("closed");
                break;
              case "error":
                if ("message" in parsedData.data) {
                  logger.error("Stream error event received:", parsedData.data);
                  es.close();
                  setState("error");
                  setStreamingMessage(
                    (parsedData.data.message as string) ||
                      "An error occurred during streaming"
                  );
                }
                break;
            }
          } catch (error) {
            logger.error("Failed to parse stream event:", error);
            setState("error");
            setStreamingMessage("Failed to parse server response");
          }
        };

        es.onerror = (error) => {
          logger.error("EventSource failed:", error);

          // Clear timeout on error
          if (fallbackDetectionRef.current.timeoutId) {
            clearTimeout(fallbackDetectionRef.current.timeoutId);
            fallbackDetectionRef.current.timeoutId = null;
          }

          setState("error");
          setStreamingMessage(
            "Connection to the server was lost. Please try again."
          );
          es.close();
        };
      } catch (error) {
        logger.error("Failed to start streaming agent:", error);

        // Clear timeout on error
        if (fallbackDetectionRef.current.timeoutId) {
          clearTimeout(fallbackDetectionRef.current.timeoutId);
          fallbackDetectionRef.current.timeoutId = null;
        }

        setState("error");
        setStreamingMessage(
          "Failed to connect to the server. Please check your connection and try again."
        );
      }
    },
    [
      initiateStream,
      resetState,
      setState,
      addMessage,
      setStreamingMessage,
      setUiAction,
    ]
  );

  const closeStream = useCallback(() => {
    // Clear any pending timeouts
    if (fallbackDetectionRef.current.timeoutId) {
      clearTimeout(fallbackDetectionRef.current.timeoutId);
      fallbackDetectionRef.current.timeoutId = null;
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      setState("closed");
    }
  }, [setState]);

  // Effect to clear UI action after it has been processed
  useEffect(() => {
    if (uiAction) {
      const timer = setTimeout(() => setUiAction(null), 100); // Clear after a short delay
      return () => clearTimeout(timer);
    }
  }, [uiAction, setUiAction]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (fallbackDetectionRef.current.timeoutId) {
        clearTimeout(fallbackDetectionRef.current.timeoutId);
      }
    };
  }, []);

  return {
    state,
    streamAgent,
    streamingMessage,
    messages,
    uiAction,
    closeStream,
  };
};
