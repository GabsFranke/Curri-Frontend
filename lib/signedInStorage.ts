/** The persisted stores that hold one user's open chats, CV filters and open CV tabs. */
const SIGNED_IN_STORAGE_KEYS = ["chat-session-storage", "cv-management-storage", "cv-view-storage"];

/**
 * Remove the previous user's chat ids, CV filters and open CV tabs from this
 * browser. Call it before going to /auth/logout: the next user would otherwise
 * open the last one's chat id (a "Session not found" on the first message) and
 * filters.
 */
export function clearSignedInStorage(): void {
  for (const key of SIGNED_IN_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage can be blocked; the logout goes on.
    }
  }
}
