"use client";

import React, { useId, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";
import TuneIcon from "@mui/icons-material/Tune";
import { useTranslations } from "next-intl";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { CountBadge } from "@/components/dashboard/views/jobs-for-you/components/FilterPill";
import { toolbarButtonSx } from "@/components/dashboard/views/jobs-for-you/components/SortMenuButton";

/** A choice that toggles: the accent's soft tint while chosen, outlined otherwise. */
export function ToggleChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <Chip
      size="small"
      label={label}
      clickable
      variant="outlined"
      aria-pressed={selected}
      onClick={onClick}
      sx={(theme) => ({
        maxWidth: "100%",
        color: selected ? "text.primary" : "text.secondary",
        transition: `background-color ${theme.tokens.motion.fast}ms, border-color ${theme.tokens.motion.fast}ms, color ${theme.tokens.motion.fast}ms`,
        ...(selected && {
          bgcolor: theme.palette.primary.soft,
          borderColor: theme.palette.primary.line,
          "&&:hover": { bgcolor: theme.palette.primary.soft },
        }),
      })}
    />
  );
}

/** One section of a View menu: a small heading over its chips. */
export function ViewSection({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <Box role="group" aria-labelledby={headingId}>
      <Typography id={headingId} variant="caption" component="div" sx={{ color: "text.secondary", fontWeight: 600, mb: 0.75 }}>
        {title}
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>{children}</Box>
    </Box>
  );
}

export interface ViewMenuProps {
  /** Filters on, shown as a count badge on the button; at 0 there is no badge and no Clear filters. */
  activeCount: number;
  /** Clears every filter the menu holds (the Clear filters button). */
  onClear: () => void;
  /** The menu's sections: `ViewSection`s, a `Divider`, a switch. */
  children: React.ReactNode;
}

/**
 * The View button of a collection's toolbar and the popover it opens: sort,
 * grouping and filters in one place (the CVs page and the Templates page).
 * The button carries the count of filters on, and the popover ends in Clear
 * filters while any is.
 */
export default function ViewMenu({ activeCount, onClear, children }: ViewMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const viewId = useId();
  const t = useTranslations("common");
  return (
    <>
      <Button
        variant="outlined"
        color="inherit"
        startIcon={<TuneIcon />}
        aria-haspopup="dialog"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? viewId : undefined}
        aria-label={activeCount > 0 ? t("ui.viewMenu.labelWithFilters", { count: activeCount }) : t("ui.viewMenu.label")}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={[toolbarButtonSx, { ml: "auto" }]}
      >
        {t("ui.viewMenu.label")}
        {activeCount > 0 && (
          <Box component="span" sx={{ display: "inline-flex", ml: 1 }}>
            <CountBadge count={activeCount} />
          </Box>
        )}
      </Button>
      <Popover
        id={viewId}
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": t("ui.viewMenu.label"),
            sx: { ...jobsPaperSx, mt: 1, p: 2, width: 340, maxWidth: "calc(100% - 32px)" },
          },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {children}
          {activeCount > 0 && (
            <Button size="small" onClick={onClear} sx={{ alignSelf: "flex-start", ml: -0.5 }}>
              {t("ui.viewMenu.clear")}
            </Button>
          )}
        </Box>
      </Popover>
    </>
  );
}
