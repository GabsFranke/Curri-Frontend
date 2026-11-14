import { routing } from "@/i18n/routing";

/**
 * The locale an API call names: none for the default locale, which is what the API answers without it
 * (and the only thing a backend that predates the parameter answers).
 */
export const apiLocale = (locale: string): string | undefined => (locale === routing.defaultLocale ? undefined : locale);
