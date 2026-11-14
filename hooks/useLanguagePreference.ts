import { useEffect, useRef } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getLanguagePreference, setLanguagePreference } from "@/lib/api/users";
import { loadPage } from "@/lib/i18n/loadPage";
import { localePath } from "@/lib/i18n/seo";
import logger from "@/lib/logger";

/**
 * The dashboard follows the user's saved language: once the user is known, a saved language that is live
 * and differs from the page's loads the same page in it. A user with no saved language gets the page's
 * saved once, so someone who signs up from /es keeps Spanish. A saved language that is not live is left
 * alone. It runs once per mount, and the page it loads has the saved language, so it never loops.
 */
export function useLanguagePreference(userKnown: boolean): void {
  const locale = useLocale();
  // Without the locale prefix, which localePath adds for its own locale.
  const pathname = usePathname();
  const ran = useRef(false);

  useEffect(() => {
    if (!userKnown || ran.current) return;
    ran.current = true;
    (async () => {
      try {
        const saved = await getLanguagePreference();
        if (saved === undefined) {
          await setLanguagePreference(locale);
        } else if (saved !== locale && routing.locales.some((code) => code === saved)) {
          loadPage(localePath(saved, `${pathname}${window.location.search}${window.location.hash}`), true);
        }
      } catch (error) {
        logger.warn("Could not follow the saved language:", error);
      }
    })();
  }, [userKnown, locale, pathname]);
}
