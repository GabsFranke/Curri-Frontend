"use client";

import { useId, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import type { Theme } from "@mui/material/styles";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";

export interface EntityMenuAction {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface EntityMenuProps {
  /** The standard actions in order (Open, Add to chat, Duplicate, Archive ...). Delete comes last on its own. */
  actions: EntityMenuAction[];
  /** What the entity is called in the confirm, e.g. "CV" for "Delete this CV?". */
  entityName: string;
  /** Without it the menu has no Delete. */
  onDelete?: () => void;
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
export default function EntityMenu({ actions, entityName, onDelete, label = "More actions" }: EntityMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [confirming, setConfirming] = useState(false);
  const questionId = useId();

  const close = () => setAnchor(null);

  return (
    <>
      <IconButton
        size="small"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        onClick={(event: MouseEvent<HTMLElement>) => {
          event.stopPropagation();
          setAnchor(event.currentTarget);
        }}
        sx={{ color: "text.secondary" }}
      >
        <MoreHorizIcon fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        onClick={(event) => event.stopPropagation()}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          // The confirm turns back into Delete once the menu has finished closing, not while it animates out.
          transition: { onExited: () => setConfirming(false) },
          list: confirming ? { onKeyDownCapture: moveThroughAllItems } : undefined,
          paper: {
            sx: (theme) => ({
              minWidth: 200,
              mt: 0.5,
              borderRadius: `${theme.tokens.radius.lg}px`,
              border: 1,
              borderColor: "divider",
              boxShadow: theme.tokens.shadow.md,
            }),
          },
        }}
      >
        {actions.map((action) => (
          <MenuItem
            key={action.label}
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
        ))}
        {onDelete && !confirming && (
          <MenuItem onClick={() => setConfirming(true)} sx={{ typography: "body2", color: "error.text" }}>
            Delete
          </MenuItem>
        )}
        {onDelete && confirming && (
          <Box
            component="li"
            role="group"
            aria-labelledby={questionId}
            sx={{ display: "flex", alignItems: "center", gap: 0.5, px: 1.5, py: 0.5 }}
          >
            <Box component="span" id={questionId} sx={{ mr: "auto", color: "text.secondary", typography: "body2" }}>
              Delete this {entityName}?
            </Box>
            <MenuItem
              component="div"
              onClick={() => {
                close();
                onDelete();
              }}
              sx={(theme) => ({ ...confirmItemSx(theme), color: "error.text" })}
            >
              Delete
            </MenuItem>
            <MenuItem component="div" autoFocus onClick={close} sx={confirmItemSx}>
              Keep
            </MenuItem>
          </Box>
        )}
      </Menu>
    </>
  );
}
