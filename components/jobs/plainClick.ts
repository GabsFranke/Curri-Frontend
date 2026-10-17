import type React from "react";

/**
 * A plain left click on a link: the main button with no modifier key. Any
 * other click (middle, ctrl, cmd, shift, alt) is the browser's: a new tab, a
 * new window or a download.
 */
export function isPlainClick(event: React.MouseEvent): boolean {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}
