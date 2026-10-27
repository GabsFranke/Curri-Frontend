"use client";

import NextLink from "next/link";
import Link, { type LinkProps } from "@mui/material/Link";

type BlogLinkProps = Omit<LinkProps, "href"> & { href: string };

/**
 * An MUI link that navigates with next/link, for the blog's server
 * components: they cannot hand next/link to MUI's `component` prop
 * themselves (a function does not cross to a client component).
 */
export default function BlogLink({ href, ...props }: BlogLinkProps) {
  return <Link component={NextLink} href={href} {...props} />;
}
