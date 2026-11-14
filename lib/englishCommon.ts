import { createTranslator, type useTranslations } from "next-intl";
import common from "@/messages/en/common.json";

/** The "common" translator: `useTranslations("common")` in a component, `await getTranslations("common")` on a server page. */
export type CommonTranslator = ReturnType<typeof useTranslations<"common">>;

/**
 * The "common" messages in English, for plain code that has no locale to read. Functions that produce
 * user text take a `CommonTranslator` and default to this, so a caller that passes its own translator
 * gets the visitor's language and one that does not gets English.
 */
export const englishCommon = createTranslator({
  locale: "en",
  messages: { common },
  namespace: "common",
}) as unknown as CommonTranslator;
