"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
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

/**
 * The one menu every entity uses: its actions, then Delete. Delete turns
 * into "Delete this X? Delete / Keep" inside the menu; there is no dialog.
 */
export default function EntityMenu({ actions, entityName, onDelete, label = "More actions" }: EntityMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    setAnchor(null);
    setConfirming(false);
  };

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
            role="none"
            sx={{ display: "flex", alignItems: "center", gap: 0.75, px: 1.5, py: 0.75, color: "text.secondary", typography: "body2" }}
          >
            <Box component="span" sx={{ mr: "auto" }}>
              Delete this {entityName}?
            </Box>
            <Button
              size="small"
              variant="outlined"
              color="error"
              onClick={() => {
                close();
                onDelete();
              }}
            >
              Delete
            </Button>
            <Button size="small" color="inherit" autoFocus onClick={close}>
              Keep
            </Button>
          </Box>
        )}
      </Menu>
    </>
  );
}
