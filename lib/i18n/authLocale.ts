/**
 * The query suffix that opens Auth0's login and sign-up screens in a site locale: "&ui_locales=es".
 * Portuguese is Brazilian, so it is Auth0's pt-BR. English is Auth0's default: no suffix, so its
 * links stay as they were. Append it to a /auth/login URL that already has a query.
 */
export function authUiLocalesQuery(locale: string): string {
  if (locale === "en") return "";
  const code = locale === "pt" ? "pt-BR" : locale;
  return `&ui_locales=${code}`;
}
