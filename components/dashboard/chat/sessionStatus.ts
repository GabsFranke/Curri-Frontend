import type { StreamingAgentState } from "@/store/chatStore";

/** Curri is working on the session (also while its stream reconnects). */
export function isRunning(state: StreamingAgentState | undefined): boolean {
  return state === "connecting" || state === "streaming" || state === "reconnecting" || state === "disconnected";
}

/** How a session reads in History: running, reconnecting, failed, or nothing to say. */
export type SessionActivity = "running" | "reconnecting" | "failed" | null;

export function sessionActivity(state: StreamingAgentState | undefined): SessionActivity {
  if (state === "connecting" || state === "streaming") return "running";
  if (state === "reconnecting" || state === "disconnected") return "reconnecting";
  if (state === "error") return "failed";
  return null;
}

/** The header's dot: live, reconnecting, or offline. */
export type LiveState = "live" | "reconnecting" | "offline";

/**
 * The connection of the chat shown: offline while the browser is offline or
 * the stream waits for the network, reconnecting while it retries, else live.
 */
export function liveStateOf(state: StreamingAgentState | undefined, isOnline: boolean): LiveState {
  if (!isOnline || state === "disconnected") return "offline";
  if (state === "reconnecting") return "reconnecting";
  return "live";
}
