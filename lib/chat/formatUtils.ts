/**
 * Shared formatting utilities for chat context renderers
 */

/**
 * Formats a snake_case or underscore-separated string into Title Case
 * @example formatLabel('section_type') => 'Section Type'
 */
export function formatLabel(text: string): string {
  return text
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
