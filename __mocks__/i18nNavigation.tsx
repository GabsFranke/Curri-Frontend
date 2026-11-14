// Stands in for `@/i18n/navigation` in tests: English only, so the locale-aware
// helpers are Next's own. Tests that mock `next/navigation` or `next/link` keep
// working, because these re-export what those mocks provide.
import NextLink from "next/link";
import { redirect as nextRedirect, usePathname as useNextPathname, useRouter as useNextRouter } from "next/navigation";

export const Link = NextLink;
export const useRouter = useNextRouter;
export const usePathname = useNextPathname;
export const redirect = ({ href }: { href: string; locale: string }) => nextRedirect(href);
export const getPathname = ({ href }: { href: string; locale: string }) => href;
