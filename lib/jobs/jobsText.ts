import { createTranslator } from "next-intl";
import type { useTranslations } from "next-intl";
import messages from "@/messages/en/jobs.json";

/** The translator of the `jobs` messages: `useTranslations("jobs")` on the client, `getTranslations("jobs")` on the server. */
export type JobsT = ReturnType<typeof useTranslations<"jobs">>;

/** What a helper needs to write text for the site locale: the translator and the locale (for dates, numbers, countries). */
export interface JobsText {
  t: JobsT;
  locale: string;
}

/**
 * English, from the message file. The default of every helper's `text` parameter, so a caller that has
 * not been given the site locale yet (and the tests) keep today's English.
 */
export const englishText: JobsText = {
  t: createTranslator({ locale: "en", messages: { jobs: messages }, namespace: "jobs" }) as unknown as JobsT,
  locale: "en",
};
