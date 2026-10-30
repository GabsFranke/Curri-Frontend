import { ApiError } from "@/lib/api/client";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import type { Template } from "@/types/style.types";

/** A template's workspace. */
export const templatePath = (templateId: string): string => `${SHELL_PATHS.templates}/${templateId}`;

/**
 * Curri's templates are the ones the user does not own; their own (copies
 * included) are theirs, public or not. `userId` is the signed-in user's
 * `sub`: while it is unknown every template counts as Curri's.
 */
export const isCurriTemplate = (template: Pick<Template, "auth0_user_id">, userId: string | null | undefined): boolean =>
  !userId || template.auth0_user_id !== userId;

/** The server's reason for a refused request (a 4xx with a message), when it gave one. */
export function serverMessage(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.statusCode < 400 || error.statusCode >= 500) return null;
  const message = error.errorData.message;
  return typeof message === "string" && message !== "" ? message : null;
}
