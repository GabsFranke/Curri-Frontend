"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import AddIcon from "@mui/icons-material/Add";

import { NEW_CV_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { useUiStore } from "@/store/uiStore";
import { bottomNavHeight } from "@/styles/theme";
import { NEW_TEMPLATE_PATH, getShellRoute } from "./shellRoutes";

/** What the + creates: add an entry here for a new create action (its label is `app.shell.create`). */
const CREATE_ACTIONS = [
  { key: "newCv", href: NEW_CV_PATH },
  { key: "newTemplate", href: NEW_TEMPLATE_PATH },
] as const;

const BUTTON_SIZE = 48;

/**
 * Whether the + shows: not in a workspace, not on a create page (New CV, New
 * template), not while the phone chat sheet covers the page and not while a
 * bulk action bar fills the page's bottom edge.
 */
function useShowCreateButton(): boolean {
  const { isWorkspace, pageLabel } = getShellRoute(usePathname() ?? "");
  const isChatOpen = useUiStore((state) => state.isChatDrawerOpen);
  const hasBulkBar = useUiStore((state) => state.bulkBarCount > 0);
  return !isWorkspace && !pageLabel && !isChatOpen && !hasBulkBar;
}

/**
 * The phone's create button: a round accent + floating over the bottom right,
 * above the bottom nav, that opens a menu of create actions.
 */
export default function MobileCreateButton() {
  const t = useTranslations("app.shell");
  const show = useShowCreateButton();
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  if (!show) return null;

  return (
    <>
      <Box
        component="button"
        type="button"
        ref={buttonRef}
        aria-label={t("create.label")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(true)}
        sx={(theme) => ({
          position: "fixed",
          right: theme.spacing(2),
          bottom: `calc(${bottomNavHeight}px + env(safe-area-inset-bottom, 0px) + ${theme.spacing(2)})`,
          zIndex: theme.zIndex.appBar,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: BUTTON_SIZE,
          height: BUTTON_SIZE,
          p: 0,
          border: 0,
          borderRadius: "50%",
          cursor: "pointer",
          bgcolor: "primary.main",
          color: "primary.contrastText",
          boxShadow: theme.tokens.shadow.lg,
          transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        })}
      >
        <AddIcon />
      </Box>
      <Menu
        id={menuId}
        anchorEl={buttonRef.current}
        open={open}
        onClose={() => setOpen(false)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "bottom", horizontal: "right" }}
        slotProps={{ list: { "aria-label": t("create.label") } }}
      >
        {CREATE_ACTIONS.map(({ key, href }) => (
          <MenuItem key={href} component={Link} href={href} onClick={() => setOpen(false)}>
            {t(`create.${key}`)}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
