// A single, flexible update action
export type CvUpdateAction = {
  type: "UPDATE_CV_DATA";
  payload: {
    path: string; // e.g., "skills.summary_text" or "education.0.degree_name"
    value: unknown;
  };
};

// Raw payload from the iframe
export interface IframeChangePayload {
  value: unknown;
  element: string; // The outerHTML of the edited element
}

// Create the adapter function
export function mapIframeChangeToAction(
  change: IframeChangePayload
): CvUpdateAction | null {
  const { value, element } = change;

  if (typeof element !== "string" || value === undefined) {
    return null;
  }

  const match = element.match(/data-path="([^"]+)"/);
  const rawPath = match ? match[1] : null;

  if (!rawPath) {
    return null;
  }

  // Conditionally construct the path. Updates to section_metadata should be top-level.
  // All other content updates are directed to the preview_content object.
  const finalPath = rawPath.startsWith("section_metadata")
    ? rawPath
    : `preview_content.${rawPath}`;

  return {
    type: "UPDATE_CV_DATA",
    payload: { path: finalPath, value },
  };
}
