/** Translates a server error code and its params to the site language; undefined when there is no message for the code. */
type ApiErrorTranslator = (code: string, params?: Record<string, unknown>) => string | undefined;

let translator: ApiErrorTranslator | null = null;

/** Set from the locale layout (and cleared on unmount). Until it is set, the server's own message is used. */
export function setApiErrorTranslator(fn: ApiErrorTranslator | null): void {
  translator = fn;
}

/**
 * The translated text of a failed response body, when the server named the error with a code
 * (`{ message: { message, code, params } }`) and a message exists for that code in the site language.
 */
export function translatedApiError(body: { message?: unknown } | undefined): string | undefined {
  const inner = body?.message;
  if (!translator || typeof inner !== "object" || inner === null || Array.isArray(inner)) return undefined;
  const { code, params } = inner as { code?: unknown; params?: unknown };
  if (typeof code !== "string") return undefined;
  const safeParams = typeof params === "object" && params !== null ? (params as Record<string, unknown>) : undefined;
  return translator(code, safeParams);
}
