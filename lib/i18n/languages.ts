/** Each site locale in its own language. */
const NATIVE_NAMES: Record<string, string> = {
  en: "English",
  es: "Español",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
};

/** The name of a locale in its own language. */
export const nativeName = (locale: string): string => NATIVE_NAMES[locale] ?? locale;
