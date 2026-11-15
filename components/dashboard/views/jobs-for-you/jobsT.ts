import { createTranslator } from "next-intl";
import type { useTranslations } from "next-intl";
import messages from "@/messages/en/jobsForYou.json";

/** The translator of the `jobsForYou` messages, for helpers that take it as a parameter. */
export type JobsT = ReturnType<typeof useTranslations<"jobsForYou">>;

/**
 * English, from the message file. The default of every helper's `t` parameter, so a caller that has not been
 * given the translator (and the tests) keep today's English, and the source of the exported English constants.
 */
export const englishJobsT = createTranslator({
  locale: "en",
  messages: { jobsForYou: messages },
  namespace: "jobsForYou",
}) as unknown as JobsT;
