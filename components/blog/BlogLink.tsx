"use client";

import NextLink from "next/link";
import Link, { type LinkProps } from "@mui/material/Link";
import { Link as LocaleLink } from "@/i18n/navigation";
import { isLocalizablePath } from "@/lib/i18n/seo";

type BlogLinkProps = Omit<LinkProps, "href"> & { href: string };

/**
 * An MUI link that navigates with next/link, for the blog's server
 * components: they cannot hand next/link to MUI's `component` prop
 * themselves (a function does not cross to a client component). A page of
 * the site keeps the reader's locale; a file or an Auth0 route is left as it is.
 */
export default function BlogLink({ href, ...props }: BlogLinkProps) {
  return <Link component={isLocalizablePath(href) ? LocaleLink : NextLink} href={href} {...props} />;
}
