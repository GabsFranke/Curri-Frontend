import type { useTranslations } from "next-intl";

/** The translator of the applications messages (`app.applications`), for the helpers that write text. */
export type ApplicationsT = ReturnType<typeof useTranslations<"app.applications">>;
