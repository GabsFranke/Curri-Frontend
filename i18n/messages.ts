/** The message files of a locale, one per area of the app: `messages/<locale>/<namespace>.json`. */
export const NAMESPACES = ["common", "marketing", "pages", "jobs", "jobsForYou", "cv", "chat", "app"] as const;

/** Every message of `locale`, each file under its namespace. */
export async function loadMessages(locale: string): Promise<Record<string, unknown>> {
  const files = await Promise.all(
    NAMESPACES.map(async (namespace) => [namespace, (await import(`../messages/${locale}/${namespace}.json`)).default]),
  );
  return Object.fromEntries(files);
}
