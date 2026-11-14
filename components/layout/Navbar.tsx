"use client";

import { Suspense, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import { alpha } from "@mui/material/styles";
import MenuIcon from "@mui/icons-material/Menu";
import { useUser } from "@auth0/nextjs-auth0";
import { useSearchParams } from "next/navigation";
import { Link as LocaleLink, usePathname } from "@/i18n/navigation";
import UserProfileMenu from "../common/UserProfileMenu";
import { focusRing, LanguageMenu, logInToDashboardHref, Logo, NARROW, NAV_HEIGHT, PublicContainer, startFreeHref, WIDE } from "@/components/public";
import { localePath } from "@/lib/i18n/seo";
import { BOARD_PATH, carryOverPath, logInHref, parseBoardUrlState } from "@/lib/jobs/boardUrlState";

const LINKS = [
  { id: "jobs", href: "/jobs" },
  { id: "features", href: "/features" },
  { id: "templates", href: "/templates" },
  { id: "pricing", href: "/pricing" },
  { id: "blog", href: "/blog" },
] as const;

const MENU_ID = "public-nav-menu";

/** Log in; on the job board it carries the board's search into Jobs For You, as its locked features do. */
function BoardAwareLogInHref({ children }: { children: (href: string) => ReactNode }) {
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const href =
    pathname === BOARD_PATH && searchParams
      ? logInHref(localePath(locale, carryOverPath(parseBoardUrlState(searchParams))), locale)
      : logInToDashboardHref(locale);
  return children(href);
}

/**
 * Reading the search params on a statically prerendered page needs its own
 * Suspense boundary (else the whole page renders in the browser only): the
 * server HTML has the default Log in, the browser the board's.
 */
function LogInHref({ children }: { children: (href: string) => ReactNode }) {
  const locale = useLocale();
  return (
    <Suspense fallback={children(logInToDashboardHref(locale))}>
      <BoardAwareLogInHref>{children}</BoardAwareLogInHref>
    </Suspense>
  );
}

const barButton = { height: 38, px: "14px", flex: "none" };
const hideWhenNarrow = { [NARROW]: { display: "none" } };

// The links fit the bar beside the language, Log in and Start free buttons from this width up, in every
// language (French is the longest); below it they are in the menu.
const LINKS_FIT = "@media (min-width: 960px)";
const LINKS_DONT_FIT = "@media (max-width: 959px)";

/**
 * The public site's top bar: logo, links, the language, and log in or the dashboard. Below 960px the links
 * move into the menu; on phones log in, the dashboard and the language do too. Not shown in the dashboard.
 */
export default function Navbar() {
  const { user, isLoading } = useUser();
  const locale = useLocale();
  const t = useTranslations("common");
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  if (pathname?.startsWith("/dashboard")) {
    return null;
  }

  const closeMenu = () => setMenuOpen(false);

  return (
    <Box
      component="header"
      sx={(theme) => ({
        position: "sticky",
        top: "env(safe-area-inset-top, 0px)",
        zIndex: theme.zIndex.appBar,
        bgcolor: alpha(theme.palette.background.default, 0.78),
        backdropFilter: "blur(14px)",
        WebkitBackdropFilter: "blur(14px)",
        borderBottom: 1,
        borderColor: "divider",
      })}
    >
      <PublicContainer sx={{ display: "flex", alignItems: "center", gap: "28px", height: NAV_HEIGHT }}>
        <Logo />
        <Box component="nav" aria-label={t("navbar.main")} sx={{ display: "flex", gap: "2px", [LINKS_DONT_FIT]: { display: "none" } }}>
          {LINKS.map((link) => (
            <Box
              key={link.href}
              component={LocaleLink}
              href={link.href}
              sx={(theme) => ({
                typography: "body2",
                fontWeight: 500,
                px: 1.5,
                py: 1,
                borderRadius: `${theme.tokens.radius.sm}px`,
                color: "text.secondary",
                textDecoration: "none",
                transition: `color ${theme.tokens.motion.fast}ms, background-color ${theme.tokens.motion.fast}ms`,
                "&:hover": { color: "text.primary", bgcolor: "background.alternate" },
                "&:focus-visible": focusRing(theme),
              })}
            >
              {t(`navbar.links.${link.id}`)}
            </Box>
          ))}
        </Box>
        <Box sx={{ ml: "auto", display: "flex", alignItems: "center", gap: 1 }}>
          <Box sx={{ display: "flex", ...hideWhenNarrow }}>
            <LanguageMenu variant="bar" />
          </Box>
          {isLoading ? (
            <Skeleton variant="rounded" width={104} height={38} aria-hidden />
          ) : user ? (
            <>
              <Button variant="contained" href={localePath(locale, "/dashboard")} sx={{ ...barButton, ...hideWhenNarrow }}>
                {t("navbar.dashboard")}
              </Button>
              <UserProfileMenu showTheme={false} />
            </>
          ) : (
            <>
              <LogInHref>
                {(href) => (
                  <Button
                    variant="outlined"
                    color="inherit"
                    href={href}
                    sx={{
                      ...barButton,
                      ...hideWhenNarrow,
                      color: "text.primary",
                      borderColor: "divider",
                      "&:hover": { borderColor: "text.secondary", bgcolor: "transparent" },
                    }}
                  >
                    {t("navbar.logIn")}
                  </Button>
                )}
              </LogInHref>
              <Button variant="contained" href={startFreeHref(locale)} sx={barButton}>
                {t("navbar.startFree")}
              </Button>
            </>
          )}
          <IconButton
            aria-label={t("navbar.openMenu")}
            aria-expanded={menuOpen}
            aria-controls={MENU_ID}
            onClick={() => setMenuOpen((open) => !open)}
            sx={(theme) => ({
              width: 40,
              height: 40,
              border: 1,
              borderColor: "divider",
              borderRadius: `${theme.tokens.radius.sm}px`,
              color: "text.primary",
              [LINKS_FIT]: { display: "none" },
            })}
          >
            <MenuIcon fontSize="small" />
          </IconButton>
        </Box>
      </PublicContainer>
      <PublicContainer
        id={MENU_ID}
        component="nav"
        aria-label={t("navbar.menu")}
        hidden={!menuOpen}
        sx={{ borderTop: 1, borderColor: "divider", py: 1, [LINKS_FIT]: { display: "none" } }}
      >
        {LINKS.map((link) => (
          <MenuLink key={link.href} href={link.href} onClick={closeMenu}>
            {t(`navbar.links.${link.id}`)}
          </MenuLink>
        ))}
        {/* The bar has these from 761px up. */}
        {user ? (
          <MenuLink href={localePath(locale, "/dashboard")} plain phoneOnly onClick={closeMenu}>
            {t("navbar.dashboard")}
          </MenuLink>
        ) : (
          !isLoading && (
            <LogInHref>
              {(href) => (
                <MenuLink href={href} plain phoneOnly onClick={closeMenu}>
                  {t("navbar.logIn")}
                </MenuLink>
              )}
            </LogInHref>
          )
        )}
        <Box sx={{ [WIDE]: { display: "none" } }}>
          <LanguageMenu variant="row" />
        </Box>
      </PublicContainer>
    </Box>
  );
}

/** A row of the menu. Site pages go through the router; log in and the dashboard load in full. `phoneOnly`: hidden from 761px up. */
function MenuLink({
  href,
  plain,
  phoneOnly,
  onClick,
  children,
}: {
  href: string;
  plain?: boolean;
  phoneOnly?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Box
      component={plain ? "a" : LocaleLink}
      href={href}
      onClick={onClick}
      sx={(theme) => ({
        display: "block",
        py: 1.5,
        fontWeight: 500,
        color: "text.primary",
        textDecoration: "none",
        "&:focus-visible": focusRing(theme),
        ...(phoneOnly && { [WIDE]: { display: "none" } }),
      })}
    >
      {children}
    </Box>
  );
}
