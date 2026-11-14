"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import LockIcon from "@mui/icons-material/Lock";
import SortIcon from "@mui/icons-material/Sort";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { SORT_VALUES, sortLabels } from "@/lib/jobs/jobFilters";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { FeedSort } from "@/types/jobs.types";
import { useJobsAccess } from "../context/JobsAccessContext";
import { LockedTooltip } from "./LockedControls";

/** The look shared by "Filters" and the sort button (B3): outlined, divider border, one height. */
export const toolbarButtonSx = { flexShrink: 0, whiteSpace: "nowrap", borderColor: "divider", height: 36 } as const;

export interface SortMenuButtonProps {
  sort: FeedSort;
  onChange: (sort: FeedSort) => void;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * "Sort: Recently found" menu button (D2), styled like the "Filters" button
 * next to it (`toolbarButtonSx`). For a visitor of the public board "Best
 * match" shows a lock and a tooltip, and opens the sign-up prompt.
 */
export default function SortMenuButton({ sort, onChange, disabled = false, sx }: SortMenuButtonProps) {
  const t = useTranslations("jobsForYou");
  const labels = sortLabels(useJobsText());
  const { guest, requestAccess } = useJobsAccess();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();

  const choose = (next: FeedSort) => {
    setAnchor(null);
    if (guest && next === "match") requestAccess("match");
    else if (next !== sort) onChange(next);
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
        sx={[toolbarButtonSx, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        {t("sortMenu.button", { sort: labels[sort] })}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { ...jobsPaperSx, mt: 0.5 } } }}
      >
        {SORT_VALUES.map((value) => {
          const locked = guest && value === "match";
          const item = (
            <MenuItem
              key={value}
              role="menuitemradio"
              aria-checked={value === sort}
              aria-haspopup={locked ? "dialog" : undefined}
              selected={value === sort}
              onClick={() => choose(value)}
            >
              <ListItemIcon>
                {locked ? <LockIcon fontSize="small" aria-hidden /> : value === sort && <CheckIcon fontSize="small" />}
              </ListItemIcon>
              <ListItemText>{labels[value]}</ListItemText>
            </MenuItem>
          );
          return locked ? (
            <LockedTooltip key={value} feature="match">
              {item}
            </LockedTooltip>
          ) : (
            item
          );
        })}
      </Menu>
    </>
  );
}
