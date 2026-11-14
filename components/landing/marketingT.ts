import type { useTranslations } from "next-intl";

/** The translator of the `marketing` messages, for plain modules that build text from them. */
export type MarketingT = ReturnType<typeof useTranslations<"marketing">>;
