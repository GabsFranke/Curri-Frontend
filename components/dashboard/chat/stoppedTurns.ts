/**
 * The turns the user stopped, per chat, kept in this browser so the Stopped
 * note outlives a refetch or a reload. A turn is its user message's number in
 * the chat (1 for the first).
 */

const MAX_KEPT = 50;

const storageKey = (sessionId: string) => `curri-chat-stopped:${sessionId}`;

export function loadStoppedTurns(sessionId: string | null): number[] {
  if (!sessionId) return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(sessionId)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((turn): turn is number => Number.isInteger(turn)) : [];
  } catch {
    return [];
  }
}

/** Adds a stopped turn and returns the chat's list. */
export function saveStoppedTurn(sessionId: string, turn: number): number[] {
  const turns = [...new Set([...loadStoppedTurns(sessionId), turn])].slice(-MAX_KEPT);
  try {
    localStorage.setItem(storageKey(sessionId), JSON.stringify(turns));
  } catch {
    // Storage is off: the note lasts until the chat is fetched again.
  }
  return turns;
}
