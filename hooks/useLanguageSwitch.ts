import { useState } from "react";
import { useLocale } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { setLanguagePreference } from "@/lib/api/users";
import { loadPage } from "@/lib/i18n/loadPage";
import { localePath } from "@/lib/i18n/seo";

/**
 * Switching the site's language: `switchTo` loads the page being read in the chosen language, query string
 * kept. With `save` (someone signed in) it first saves the choice as the account's language, which the
 * dashboard follows; when that save fails the page stays and `failed` says so until `clearFailure`.
 */
export function useLanguageSwitch(save: boolean) {
  const locale = useLocale();
  // Without the locale prefix, which localePath adds for its own locale.
  const pathname = usePathname();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const switchTo = async (code: string) => {
    if (saving || code === locale) return;
    const url = `${localePath(code, pathname)}${window.location.search}`;
    if (!save) {
      loadPage(url);
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await setLanguagePreference(code);
      loadPage(url);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  const clearFailure = () => setFailed(false);

  return { switchTo, saving, failed, clearFailure };
}
