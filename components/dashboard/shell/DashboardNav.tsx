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
import { visuallyHidden } from "@mui/utils";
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
import EdgeToggle from "@/components/ui/EdgeToggle";
import { useBillingStore } from "@/store/billingStore";
import { NEW_CV_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import CurriMark from "./CurriMark";
import { formatCredit, formatCreditCompact } from "@/lib/formatters";
import { SECTION_LABELS, SHELL_PATHS, getShellRoute, type ShellSection } from "./shellRoutes";

export const NAV_WIDTH = 232;
export const NAV_COLLAPSED_WIDTH = 64;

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

/** Wraps an icons-only control in a tooltip naming it; labeled controls need none. */
function NavTooltip({ title, show, children }: { title: string; show: boolean; children: React.ReactElement }) {
  return show ? (
    <Tooltip title={title} placement="right" describeChild>
      {children}
    </Tooltip>
  ) : (
    children
  );
}

const rowSx = (theme: Theme, collapsed: boolean) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: collapsed ? "center" : "flex-start",
  gap: 1.5,
  height: 38,
  px: collapsed ? 0 : 1.25,
  borderRadius: `${theme.tokens.radius.md}px`,
  color: "text.secondary",
  textDecoration: "none",
  whiteSpace: "nowrap",
  transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

function NavItem({ section, active, collapsed }: { section: ShellSection; active: boolean; collapsed: boolean }) {
  const Icon = NAV_ICONS[section];
  const label = SECTION_LABELS[section];
  return (
    <NavTooltip title={label} show={collapsed}>
      <Box
        component={Link}
        href={SHELL_PATHS[section]}
        aria-current={active ? "page" : undefined}
        sx={(theme) => ({
          ...rowSx(theme, collapsed),
          ...(active && {
            bgcolor: "primary.soft",
            color: "text.primary",
            "& .MuiSvgIcon-root": { color: "primary.text" },
          }),
        })}
      >
        <Icon fontSize="small" />
        <Typography variant="body2" component="span" sx={collapsed ? visuallyHidden : { fontWeight: 500 }}>
          {label}
        </Typography>
      </Box>
    </NavTooltip>
  );
}

function CreditBalance({ collapsed }: { collapsed: boolean }) {
  const balanceCents = useBillingStore((state) => state.balanceCents);
  const fetchBalance = useBillingStore((state) => state.fetchBalance);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  const amount = balanceCents === null ? "$0.00" : formatCredit(balanceCents);
  return (
    <NavTooltip title={`Credit balance ${amount}`} show={collapsed}>
      <Box
        data-testid="nav-credit"
        sx={(theme) => ({
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "flex-start",
          gap: 1.25,
          px: collapsed ? 0 : 1.25,
          py: collapsed ? 1 : 1.25,
          mb: 0.75,
          borderRadius: `${theme.tokens.radius.md}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          whiteSpace: "nowrap",
        })}
      >
        <Typography
          component="b"
          variant={collapsed ? "caption" : "body2"}
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500 })}
        >
          {/* The rail is too narrow for every amount: a short one there, the full one in the tooltip. */}
          {collapsed && balanceCents !== null ? formatCreditCompact(balanceCents) : amount}
        </Typography>
        {!collapsed && (
          <>
            <Typography variant="caption" color="text.secondary">
              credit
            </Typography>
            <Typography
              component={Link}
              href={SHELL_PATHS.billing}
              variant="caption"
              sx={{ ml: "auto", fontWeight: 600, color: "primary.text", textDecoration: "none" }}
            >
              Top up
            </Typography>
          </>
        )}
      </Box>
    </NavTooltip>
  );
}

/** Id of the nav, which its toggle controls. */
const NAV_ID = "dashboard-nav";

/** Collapses the nav to its icons, or expands it to its labels: the round tab on its right edge, halfway down. */
function NavToggle({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <EdgeToggle
      label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      points={collapsed ? "right" : "left"}
      expanded={!collapsed}
      controls={NAV_ID}
      onClick={onToggle}
      sx={{ right: 0, transform: "translate(50%, -50%)" }}
    />
  );
}

/**
 * The dashboard's main nav: logo, New CV, the sections, Templates, and a
 * footer with the credit, the account menu (Settings, Billing, Log out) and
 * the theme. With `collapsed` it shows icons only, each named by a tooltip;
 * the toggle on its edge (`onToggle`) switches between the two, and only the
 * user does.
 */
export default function DashboardNav({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const pathname = usePathname() ?? "";
  const { section: activeSection } = getShellRoute(pathname);

  const item = (section: ShellSection) => (
    <NavItem key={section} section={section} active={activeSection === section} collapsed={collapsed} />
  );

  return (
    // The toggle sits on the nav's edge, outside its scrolling box.
    <Box sx={{ position: "relative", flexShrink: 0, height: "100%" }}>
      <Box
        component="nav"
        id={NAV_ID}
        aria-label="Main"
        className="dashboard-sidebar"
        sx={(theme) => ({
          width: collapsed ? NAV_COLLAPSED_WIDTH : NAV_WIDTH,
          flexShrink: 0,
          height: "100%",
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          px: 1.25,
          pt: 1.75,
          pb: 1.5,
          borderRight: 1,
          borderColor: "divider",
          bgcolor: "background.default",
          overflowX: "hidden",
          overflowY: "auto",
          transition: `width ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}`,
        })}
      >
        <Box
          component={Link}
          href="/"
          aria-label="Curri home"
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "flex-start",
            gap: 1.25,
            px: collapsed ? 0 : 1,
            pt: 0.5,
            pb: 1.5,
            color: "text.primary",
            textDecoration: "none",
          }}
        >
          <CurriMark />
          {!collapsed && (
            <Typography variant="h6" component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.display })}>
              Curri
            </Typography>
          )}
        </Box>

        <NavTooltip title="New CV" show={collapsed}>
          <ButtonBase
            component={Link}
            href={NEW_CV_PATH}
            sx={(theme) => ({
              ...rowSx(theme, collapsed),
              mt: 0.25,
              mb: 1.25,
              height: 36,
              border: 1,
              borderColor: "primary.line",
              bgcolor: "primary.soft",
              color: "primary.text",
              "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.22) },
            })}
          >
            <AddIcon fontSize="small" />
            <Typography variant="body2" component="span" sx={collapsed ? visuallyHidden : { fontWeight: 600 }}>
              New CV
            </Typography>
          </ButtonBase>
        </NavTooltip>

        {MAIN_SECTIONS.map(item)}
        <Divider sx={{ my: 1, mx: 0.75 }} />
        {item("templates")}

        <Box sx={{ mt: "auto", pt: 1, display: "flex", flexDirection: "column", gap: 0.5 }}>
          <CreditBalance collapsed={collapsed} />
          {/* The account (Settings, Billing, Log out) on the left, the theme on its right; stacked in the rail. */}
          <Box
            sx={{
              display: "flex",
              flexDirection: collapsed ? "column" : "row",
              alignItems: "center",
              gap: collapsed ? 1 : 0.5,
            }}
          >
            {collapsed ? (
              <UserProfileMenu variant="avatar" menuPlacement="right" />
            ) : (
              <UserProfileMenu variant="row" menuPlacement="up" sx={{ flex: 1 }} />
            )}
            <ThemeSelector sx={{ minWidth: 36, minHeight: 36 }} />
          </Box>
        </Box>
      </Box>
      <NavToggle collapsed={collapsed} onToggle={onToggle} />
    </Box>
  );
}
