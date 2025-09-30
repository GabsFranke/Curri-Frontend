// Raw payload from the iframe
export interface IframeChangePayload {
  value: unknown;
  element: string; // The outerHTML of the edited element
  action?: "edit" | "delete"; // For inline edit actions
  elementId?: string; // For inline edit actions
}

// Create the adapter function
export function mapIframeChangeToAction(change: IframeChangePayload): {
  type: "INLINE_EDIT" | "INLINE_DELETE";
  payload: {
    path: string;
    value: unknown;
    elementId?: string;
    action?: "edit" | "delete";
  };
} | null {
  const { value, action, elementId } = change;

  // Handle inline edit actions
  if (action && elementId) {
    if (action === "edit") {
      return {
        type: "INLINE_EDIT",
        payload: {
          path: elementId, // elementId is already the path for inline edits
          value,
          elementId,
          action,
        },
      };
    } else if (action === "delete") {
      return {
        type: "INLINE_DELETE",
        payload: {
          path: elementId, // elementId is already the path for inline edits
          value: null,
          elementId,
          action,
        },
      };
    }
  }

  // Legacy iframe change format is no longer supported
  return null;
}
