import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { JobsText } from "./jobsText";

/** The `jobs` translator and the site locale, for the helpers of lib/jobs that write text. */
export function useJobsText(): JobsText {
  const t = useTranslations("jobs");
  const locale = useLocale();
  return useMemo(() => ({ t, locale }), [t, locale]);
}
