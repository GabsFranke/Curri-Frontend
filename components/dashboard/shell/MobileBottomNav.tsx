"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

import { bottomNavHeight } from "@/styles/theme";
import { NAV_ICONS } from "./DashboardNav";
import { SHELL_PATHS, getShellRoute, type ShellSection } from "./shellRoutes";

const SECTIONS: ShellSection[] = ["jobs", "cvs", "templates", "applications", "profile"];

/**
 * The phone nav, fixed to the bottom: the same destinations as the desktop
 * rail. The rail's small label keeps "Applications" inside a fifth of a 360px screen.
 */
export default function MobileBottomNav() {
  const t = useTranslations("app.shell");
  const { section: activeSection } = getShellRoute(usePathname() ?? "");

  return (
    <Box
      component="nav"
      aria-label={t("nav.main")}
      className="mobile-bottom-nav"
      sx={(theme) => ({
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: theme.zIndex.appBar,
        display: "flex",
        height: `calc(${bottomNavHeight}px + env(safe-area-inset-bottom, 0px))`,
        px: 0.5,
        pb: "env(safe-area-inset-bottom, 0px)",
        bgcolor: "background.default",
        borderTop: 1,
        borderColor: "divider",
      })}
    >
      {SECTIONS.map((section) => {
        const Icon = NAV_ICONS[section];
        const active = activeSection === section;
        return (
          <Box
            key={section}
            component={Link}
            href={SHELL_PATHS[section]}
            aria-current={active ? "page" : undefined}
            sx={(theme) => ({
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.25,
              textDecoration: "none",
              color: active ? "primary.text" : "text.secondary",
              "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
            })}
          >
            <Icon fontSize="small" />
            <Typography variant="navLabel" component="span">
              {t(`sections.${section}`)}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
