/**
 * API error handling for tutorial system
 */

import { TutorialError } from "@/types/tutorial.types";
import { createTutorialError } from "./errorLogger";

/**
 * Handle API errors
 */
export function handleApiError(error: unknown, context: string): TutorialError {
  return createTutorialError(
    "api_error",
    `API error in ${context}: ${
      error instanceof Error ? error.message : String(error)
    }`,
    true
  );
}
