"use client";

import React, { useId, useState } from "react";
import { Button, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SortIcon from "@mui/icons-material/Sort";
import { SORT_LABELS, SORT_VALUES } from "@/lib/jobs/jobFilters";
import type { FeedSort } from "@/types/jobs.types";

export interface SortMenuButtonProps {
  sort: FeedSort;
  onChange: (sort: FeedSort) => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/** "Sort: Recently found" menu button (D2), styled like the "Filters" button next to it. */
export default function SortMenuButton({ sort, onChange, disabled = false, sx }: SortMenuButtonProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();

  const choose = (next: FeedSort) => {
    setAnchor(null);
    if (next !== sort) onChange(next);
  };

  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        onClick={(event) => setAnchor(event.currentTarget)}
        disabled={disabled}
        startIcon={<SortIcon />}
        endIcon={<KeyboardArrowDownIcon />}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        sx={[{ flexShrink: 0, whiteSpace: "nowrap", borderColor: "divider" }, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        {`Sort: ${SORT_LABELS[sort]}`}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        {SORT_VALUES.map((value) => (
          <MenuItem
            key={value}
            role="menuitemradio"
            aria-checked={value === sort}
            selected={value === sort}
            onClick={() => choose(value)}
          >
            <ListItemIcon>{value === sort && <CheckIcon fontSize="small" />}</ListItemIcon>
            <ListItemText>{SORT_LABELS[value]}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
