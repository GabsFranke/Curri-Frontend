/**
 * First chat message of the New template page's design run. The template
 * itself goes in the session's context; the message says what the user
 * asked for.
 */

/** Longest instructions the New template page sends. */
export const TEMPLATE_INSTRUCTIONS_MAX_LENGTH = 1000;

export interface TemplateDesignRequest {
  /** The names of the styles the user picked. */
  styles: string[];
  instructions: string;
  /** How many example images go with the message. */
  imageCount: number;
}

/**
 * "Design this template. Styles: Clean, Minimal. Use the 2 attached images as
 * visual references for the layout, colours and typography. Instructions:
 * keep it to one page". Only the parts the user set are included.
 */
export function templateDesignMessage({ styles, instructions, imageCount }: TemplateDesignRequest): string {
  const parts = ["Design this template."];
  if (styles.length > 0) parts.push(`Styles: ${styles.join(", ")}.`);
  if (imageCount === 1) {
    parts.push("Use the attached image as a visual reference for the layout, colours and typography.");
  } else if (imageCount > 1) {
    parts.push(`Use the ${imageCount} attached images as visual references for the layout, colours and typography.`);
  }
  const text = instructions.trim().slice(0, TEMPLATE_INSTRUCTIONS_MAX_LENGTH);
  if (text) parts.push(`Instructions: ${text}`);
  return parts.join(" ");
}
