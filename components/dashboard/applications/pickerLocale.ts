import "dayjs/locale/de";
import "dayjs/locale/es";
import "dayjs/locale/fr";
import "dayjs/locale/it";
import "dayjs/locale/pt-br";
import { deDE, esES, frFR, itIT, ptBR } from "@mui/x-date-pickers/locales";

const dayjsLocales: Record<string, string> = { en: "en", es: "es", pt: "pt-br", fr: "fr", de: "de", it: "it" };

const pickerTexts: Record<string, typeof esES> = { es: esES, pt: ptBR, fr: frFR, de: deDE, it: itIT };

/** The date pickers' language for a site locale: the calendar's months and days, and the picker's own words. */
export function pickerLocale(locale: string): {
  adapterLocale: string;
  localeText: (typeof esES)["components"]["MuiLocalizationProvider"]["defaultProps"]["localeText"] | undefined;
} {
  return {
    adapterLocale: dayjsLocales[locale] ?? "en",
    localeText: pickerTexts[locale]?.components.MuiLocalizationProvider.defaultProps.localeText,
  };
}
