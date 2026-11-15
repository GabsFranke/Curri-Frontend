"use client";

import NextLink from "next/link";
import Link, { type LinkProps } from "@mui/material/Link";
import { Link as LocaleLink } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { isLocalizablePath } from "@/lib/i18n/seo";

type BlogLinkProps = Omit<LinkProps, "href"> & { href: string };
type Locale = (typeof routing.locales)[number];

/** A path that already starts with a locale other than the default (`/es/features`): a translated post links this way. */
const LOCALE_PREFIX = new RegExp(`^/(${routing.locales.filter((locale) => locale !== routing.defaultLocale).join("|")})(?=[/?#]|$)`);

/**
 * An MUI link that navigates with next/link, for the blog's server
 * components: they cannot hand next/link to MUI's `component` prop
 * themselves (a function does not cross to a client component). A page of
 * the site keeps the reader's locale, or the one its path names (the locale
 * link adds the prefix itself, so the path's is taken off); a file or an Auth0 route is left as it is.
 */
export default function BlogLink({ href, ...props }: BlogLinkProps) {
  const prefix = LOCALE_PREFIX.exec(href);
  if (prefix) {
    const rest = href.slice(prefix[0].length);
    return <Link component={LocaleLink} href={rest.startsWith("/") ? rest : `/${rest}`} locale={prefix[1] as Locale} {...props} />;
  }
  return <Link component={isLocalizablePath(href) ? LocaleLink : NextLink} href={href} {...props} />;
}
