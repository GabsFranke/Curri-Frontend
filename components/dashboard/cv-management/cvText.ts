import { createTranslator } from "next-intl";
import type { useTranslations } from "next-intl";
import messages from "@/messages/en/cv.json";

/** The translator of the `cv` messages: `useTranslations("cv")` on the client. */
export type CvT = ReturnType<typeof useTranslations<"cv">>;

/** What a helper needs to write text for the site locale: the translator and the locale (for dates and numbers). */
export interface CvText {
  t: CvT;
  locale: string;
}

/**
 * English, from the message file. The default of the `text` parameter of the pure helpers of the CV area,
 * so a caller that has not been given the site locale yet (and the tests) keep today's English.
 */
export const englishCv: CvText = {
  t: createTranslator({ locale: "en", messages: { cv: messages }, namespace: "cv" }) as unknown as CvT,
  locale: "en",
};
