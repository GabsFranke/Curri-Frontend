"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { SvgIconComponent } from "@mui/icons-material";
import { alpha, type Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TuneIcon from "@mui/icons-material/Tune";

import ThemeSelector from "@/components/common/ThemeSelector";
import UserProfileMenu from "@/components/common/UserProfileMenu";
import { useBillingStore } from "@/store/billingStore";
import { NEW_CV_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import CurriMark from "./CurriMark";
import { formatCredit, formatCreditCompact } from "@/lib/formatters";
import { SECTION_LABELS, SHELL_PATHS, getShellRoute, type ShellSection } from "./shellRoutes";

/** The nav's width: the longest label ("Applications") fits with room to spare. */
export const NAV_WIDTH = 92;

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

/** A nav button: its icon over a short label, centred. */
const itemSx = (theme: Theme) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 0.5,
  px: 0.25,
  py: 1,
  borderRadius: `${theme.tokens.radius.md}px`,
  color: "text.secondary",
  textDecoration: "none",
  whiteSpace: "nowrap",
  transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

const labelSx = { fontWeight: 500, lineHeight: 1.2 };

function NavItem({ section, active }: { section: ShellSection; active: boolean }) {
  const Icon = NAV_ICONS[section];
  return (
    <Box
      component={Link}
      href={SHELL_PATHS[section]}
      aria-current={active ? "page" : undefined}
      sx={(theme) => ({
        ...itemSx(theme),
        ...(active && {
          bgcolor: "primary.soft",
          color: "text.primary",
          "& .MuiSvgIcon-root": { color: "primary.text" },
        }),
      })}
    >
      <Icon />
      <Typography variant="caption" component="span" sx={labelSx}>
        {SECTION_LABELS[section]}
      </Typography>
    </Box>
  );
}

/** The credit: a short amount over "Credit", the full balance in its tooltip, and a link to Billing (where Top up is). */
function CreditBalance() {
  const balanceCents = useBillingStore((state) => state.balanceCents);
  const fetchBalance = useBillingStore((state) => state.fetchBalance);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  const amount = balanceCents === null ? "$0.00" : formatCredit(balanceCents);
  return (
    <Tooltip title={`Credit balance ${amount}. Top up in Billing`} placement="right" describeChild>
      <Box
        component={Link}
        href={SHELL_PATHS.billing}
        data-testid="nav-credit"
        sx={(theme) => ({
          ...itemSx(theme),
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
        })}
      >
        <Typography
          component="b"
          variant="body2"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500, color: "text.primary" })}
        >
          {/* The rail is too narrow for every amount: a short one here, the full one in the tooltip. */}
          {balanceCents === null ? amount : formatCreditCompact(balanceCents)}
        </Typography>
        <Typography variant="caption" component="span" sx={labelSx}>
          Credit
        </Typography>
      </Box>
    </Tooltip>
  );
}

/**
 * The dashboard's main nav, one narrow rail: logo, New CV, the sections and
 * Templates as buttons (icon over label), and a footer with the credit, the
 * account menu (Settings, Billing, Log out) and the theme.
 */
export default function DashboardNav() {
  const pathname = usePathname() ?? "";
  const { section: activeSection } = getShellRoute(pathname);

  const item = (section: ShellSection) => <NavItem key={section} section={section} active={activeSection === section} />;

  return (
    <Box
      component="nav"
      aria-label="Main"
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
        aria-label="Curri home"
        sx={{ display: "flex", justifyContent: "center", pt: 0.5, pb: 1.5, color: "text.primary", textDecoration: "none" }}
      >
        <CurriMark />
      </Box>

      <ButtonBase
        component={Link}
        href={NEW_CV_PATH}
        sx={(theme) => ({
          ...itemSx(theme),
          mb: 1.25,
          border: 1,
          borderColor: "primary.line",
          bgcolor: "primary.soft",
          color: "primary.text",
          "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.22) },
        })}
      >
        <AddIcon />
        <Typography variant="caption" component="span" sx={{ ...labelSx, fontWeight: 600 }}>
          New CV
        </Typography>
      </ButtonBase>

      {MAIN_SECTIONS.map(item)}
      <Divider sx={{ my: 1, mx: 0.75 }} />
      {item("templates")}

      <Box sx={{ mt: "auto", pt: 1, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 1 }}>
        <CreditBalance />
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
          <UserProfileMenu menuPlacement="right" />
          <ThemeSelector sx={{ minWidth: 36, minHeight: 36 }} />
        </Box>
      </Box>
    </Box>
  );
}
