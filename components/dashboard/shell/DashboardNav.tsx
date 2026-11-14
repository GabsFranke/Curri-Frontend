"use client";

import React, { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { SvgIconComponent } from "@mui/icons-material";
import type { Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import WorkOutlineIcon from "@mui/icons-material/WorkOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlined";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TuneIcon from "@mui/icons-material/Tune";

import UserProfileMenu from "@/components/common/UserProfileMenu";
import { useBillingStore } from "@/store/billingStore";
import { NEW_CV_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import CurriMark from "./CurriMark";
import { formatCredit, formatCreditCompact } from "@/lib/formatters";
import { SHELL_PATHS, getShellRoute, type ShellSection } from "./shellRoutes";

/** The nav's width: the longest label ("Applications") fits with a few pixels each side. */
export const NAV_WIDTH = 72;

export const NAV_ICONS: Record<ShellSection, SvgIconComponent> = {
  jobs: WorkOutlineIcon,
  cvs: DescriptionOutlinedIcon,
  applications: SendOutlinedIcon,
  profile: PersonOutlineIcon,
  templates: DashboardOutlinedIcon,
  billing: AccountBalanceWalletOutlinedIcon,
  settings: TuneIcon,
};

const MAIN_SECTIONS: ShellSection[] = ["jobs", "cvs", "applications", "profile"];

/** A nav button: its icon in a tile over a short label, centred. Only the tile takes the active and hover fills. */
const itemSx = (theme: Theme) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 0.25,
  py: 0.5,
  borderRadius: `${theme.tokens.radius.md}px`,
  color: "text.secondary",
  textDecoration: "none",
  whiteSpace: "nowrap",
  "&:hover": { color: "text.primary" },
  "&:hover .nav-tile": { bgcolor: "background.alternate" },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

/** The icon's tile: 40 by 32, the shape the active item's fill takes. */
const tileSx = (theme: Theme) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  width: 40,
  height: 32,
  borderRadius: `${theme.tokens.radius.md}px`,
  transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
});

function NavLabel({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="navLabel" component="span">
      {children}
    </Typography>
  );
}

function NavItem({ section, active }: { section: ShellSection; active: boolean }) {
  const t = useTranslations("app.shell");
  const Icon = NAV_ICONS[section];
  return (
    <Box
      component={Link}
      href={SHELL_PATHS[section]}
      aria-current={active ? "page" : undefined}
      sx={(theme) => ({
        ...itemSx(theme),
        ...(active && { color: "text.primary", "&:hover .nav-tile": { bgcolor: "primary.soft" } }),
      })}
    >
      <Box
        className="nav-tile"
        sx={(theme) => ({
          ...tileSx(theme),
          ...(active && { bgcolor: "primary.soft", color: "primary.text" }),
        })}
      >
        <Icon fontSize="small" />
      </Box>
      <NavLabel>{t(`sections.${section}`)}</NavLabel>
    </Box>
  );
}

/**
 * The credit: a short amount over "Credit", the full balance in its tooltip, and a link to Billing (where Top up is).
 * Until the balance is known there is no amount: a skeleton while it loads, just "Credit" if it failed to load.
 */
function CreditBalance() {
  const t = useTranslations("app.shell");
  const locale = useLocale();
  const balanceCents = useBillingStore((state) => state.balanceCents);
  const failed = useBillingStore((state) => state.error !== null);
  const fetchBalance = useBillingStore((state) => state.fetchBalance);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  const tooltip =
    balanceCents !== null
      ? t("nav.creditTooltip", { balance: formatCredit(balanceCents, locale) })
      : failed
        ? t("nav.creditFailed")
        : t("nav.creditLoading");
  return (
    <Tooltip title={tooltip} placement="right" describeChild>
      <Box
        component={Link}
        href={SHELL_PATHS.billing}
        data-testid="nav-credit"
        sx={(theme) => ({
          ...itemSx(theme),
          py: 0.75,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        })}
      >
        {balanceCents !== null ? (
          <Typography
            component="b"
            variant="caption"
            sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, color: "text.primary" })}
          >
            {/* The rail is too narrow for every amount: a short one here, the full one in the tooltip. */}
            {formatCreditCompact(balanceCents, locale)}
          </Typography>
        ) : (
          !failed && <Skeleton variant="text" width={28} data-testid="nav-credit-loading" />
        )}
        <NavLabel>{t("nav.credit")}</NavLabel>
      </Box>
    </Tooltip>
  );
}

/**
 * The dashboard's main nav, one narrow rail: logo, New CV, the sections and
 * Templates as buttons (icon over label), and a footer with the credit and the
 * account menu (Settings, Billing, Theme, Log out).
 */
export default function DashboardNav() {
  const t = useTranslations("app.shell");
  const pathname = usePathname() ?? "";
  const { section: activeSection } = getShellRoute(pathname);

  const item = (section: ShellSection) => <NavItem key={section} section={section} active={activeSection === section} />;

  return (
    <Box
      component="nav"
      aria-label={t("nav.main")}
      className="dashboard-sidebar"
      sx={{
        width: NAV_WIDTH,
        flexShrink: 0,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        px: 0.5,
        pt: 1.75,
        pb: 1.5,
        borderRight: 1,
        borderColor: "divider",
        bgcolor: "background.default",
        overflowX: "hidden",
        overflowY: "auto",
      }}
    >
      <Box
        component={Link}
        href="/"
        aria-label={t("nav.home")}
        sx={{ display: "flex", justifyContent: "center", pt: 0.5, pb: 1.5, color: "text.primary", textDecoration: "none" }}
      >
        <CurriMark />
      </Box>

      <Box component={Link} href={NEW_CV_PATH} sx={(theme) => ({ ...itemSx(theme), mb: 1.25, color: "text.primary" })}>
        <Box
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 40,
            height: 40,
            borderRadius: "50%",
            bgcolor: "primary.main",
            color: "primary.contrastText",
            transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          })}
        >
          <AddIcon />
        </Box>
        <NavLabel>{t("nav.newCv")}</NavLabel>
      </Box>

      {MAIN_SECTIONS.map(item)}
      <Divider sx={{ my: 1, mx: 0.75 }} />
      {item("templates")}

      <Box sx={{ mt: "auto", pt: 1, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 1 }}>
        <CreditBalance />
        <Box sx={{ display: "flex", justifyContent: "center" }}>
          <UserProfileMenu menuPlacement="right" />
        </Box>
      </Box>
    </Box>
  );
}
