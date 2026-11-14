"use client";

import { useId, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListSubheader from "@mui/material/ListSubheader";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import type { Theme } from "@mui/material/styles";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import { useTranslations } from "next-intl";

export interface EntityMenuAction {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  disabled?: boolean;
}

/** Actions under a heading, before the standard actions (a board card's "Move to"). */
export interface EntityMenuGroup {
  heading: string;
  actions: EntityMenuAction[];
}

export interface EntityMenuProps {
  /** The standard actions in order (Open, Add to chat, Duplicate, Archive ...). Delete comes last on its own. */
  actions: EntityMenuAction[];
  /** Groups shown first, each under its heading and followed by a divider. */
  groups?: EntityMenuGroup[];
  /** What the entity is called in the confirm, e.g. "CV" for "Delete this CV?". */
  entityName: string;
  /** Without it the menu has no Delete. */
  onDelete?: () => void;
  /** The confirm's question instead of "Delete this X?", e.g. one that names the entity. */
  confirmQuestion?: string;
  /** One short line under the question: what the delete keeps or loses. */
  confirmNote?: string;
  /** Accessible name of the trigger. */
  label?: string;
}

const confirmItemSx = (theme: Theme) => ({
  typography: "body2",
  minHeight: "auto",
  px: 1,
  py: 0.5,
  borderRadius: `${theme.tokens.radius.sm}px`,
});

/**
 * MUI's MenuList moves focus between its direct children only, so the arrow
 * keys would skip Delete and Keep inside the confirm group. While the confirm
 * shows, Up, Down, Home and End move through every item in order instead.
 */
const moveThroughAllItems = (event: KeyboardEvent<HTMLElement>) => {
  const moves: Record<string, (index: number, count: number) => number> = {
    ArrowDown: (index, count) => (index + 1) % count,
    ArrowUp: (index, count) => (index <= 0 ? count : index) - 1,
    Home: () => 0,
    End: (_index, count) => count - 1,
  };
  const move = moves[event.key];
  if (!move) return;
  const items = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')
  );
  if (items.length === 0) return;
  event.preventDefault();
  event.stopPropagation();
  items[move(items.indexOf(document.activeElement as HTMLElement), items.length)].focus();
};

/**
 * The one menu every entity uses: its actions, then Delete. Delete turns
 * into "Delete this X? Delete / Keep" inside the menu; there is no dialog.
 */
export default function EntityMenu({
  actions,
  groups,
  entityName,
  onDelete,
  confirmQuestion,
  confirmNote,
  label,
}: EntityMenuProps) {
  const t = useTranslations("common");
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [confirming, setConfirming] = useState(false);
  const triggerId = useId();
  const menuId = useId();
  const questionId = useId();
  const noteId = useId();

  const close = () => setAnchor(null);

  // Arrays, not fragments: MUI's Menu does not take a fragment as a child.
  const actionItem = (action: EntityMenuAction, key: string) => (
    <MenuItem
      key={key}
      disabled={action.disabled}
      onClick={() => {
        close();
        action.onClick();
      }}
      sx={{ typography: "body2" }}
    >
      {action.icon && <ListItemIcon>{action.icon}</ListItemIcon>}
      {action.label}
    </MenuItem>
  );

  return (
    <>
      <IconButton
        id={triggerId}
        size="small"
        aria-label={label ?? t("ui.entityMenu.more")}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        // The menu is in the page only while open.
        aria-controls={anchor ? menuId : undefined}
        onClick={(event: MouseEvent<HTMLElement>) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
        sx={{ color: "text.secondary" }}
      >
        <MoreHorizIcon fontSize="small" />
      </IconButton>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        onClick={(event) => event.stopPropagation()}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          // The confirm turns back into Delete once the menu has finished closing, not while it animates out.
          transition: { onExited: () => setConfirming(false) },
          // Named by its trigger ("More for Stripe").
          list: { "aria-labelledby": triggerId, ...(confirming ? { onKeyDownCapture: moveThroughAllItems } : {}) },
          paper: {
            sx: (theme) => ({
              minWidth: 200,
              // A long confirm note wraps instead of widening the menu.
              maxWidth: theme.spacing(40),
              mt: 0.5,
              borderRadius: `${theme.tokens.radius.lg}px`,
              border: 1,
              borderColor: "divider",
              boxShadow: theme.tokens.shadow.md,
            }),
          },
        }}
      >
        {groups?.flatMap((group) => [
          <ListSubheader
            key={`heading:${group.heading}`}
            sx={(theme) => ({ lineHeight: theme.spacing(4), bgcolor: "transparent" })}
          >
            {group.heading}
          </ListSubheader>,
          ...group.actions.map((action) => actionItem(action, `${group.heading}:${action.label}`)),
          <Divider key={`divider:${group.heading}`} />,
        ])}
        {actions.map((action) => actionItem(action, action.label))}
        {onDelete && !confirming && (
          <MenuItem onClick={() => setConfirming(true)} sx={{ typography: "body2", color: "error.text" }}>
            {t("ui.entityMenu.delete")}
          </MenuItem>
        )}
        {onDelete && confirming && (
          <Box
            component="li"
            role="group"
            aria-labelledby={questionId}
            aria-describedby={confirmNote ? noteId : undefined}
            // Without a note: the question, Delete and Keep on one line. A note gets a line of its own under the question.
            sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5, px: 1.5, py: 0.5 }}
          >
            <Box
              component="span"
              id={questionId}
              sx={{ flex: "1 1 auto", mr: "auto", color: "text.secondary", typography: "body2", overflowWrap: "anywhere" }}
            >
              {confirmQuestion ?? t("ui.entityMenu.confirm", { name: entityName })}
            </Box>
            {confirmNote && (
              <Box
                component="span"
                id={noteId}
                sx={{ flexBasis: "100%", mb: 0.5, color: "text.secondary", typography: "caption", fontWeight: 400 }}
              >
                {confirmNote}
              </Box>
            )}
            <MenuItem
              component="div"
              onClick={() => {
                close();
                onDelete();
              }}
              sx={(theme) => ({ ...confirmItemSx(theme), ml: "auto", color: "error.text" })}
            >
              {t("ui.entityMenu.delete")}
            </MenuItem>
            <MenuItem component="div" autoFocus onClick={close} sx={confirmItemSx}>
              {t("ui.entityMenu.keep")}
            </MenuItem>
          </Box>
        )}
      </Menu>
    </>
  );
}
