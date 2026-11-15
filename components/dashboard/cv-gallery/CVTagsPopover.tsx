"use client";

import { useTranslations } from "next-intl";
import React, { useState } from "react";
import {
  Autocomplete,
  Box,
  Button,
  Popover,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

export type TagsMode = "add" | "remove";

/** The bulk endpoint's limits: 1 to 20 tags a request, each 1 to 50 characters. */
export const MAX_TAGS_PER_REQUEST = 20;
export const MAX_TAG_LENGTH = 50;

interface CVTagsPopoverProps {
  /** The Tags button it hangs from; the panel is open while this is set. */
  anchorEl: HTMLElement | null;
  /** How many CVs the tags go on or come off. */
  cvCount: number;
  /** Every tag in use: the Add mode's suggestions. */
  availableTags: string[];
  /** Tags on the selected CVs: the only ones Remove offers. */
  selectionTags: string[];
  running: boolean;
  onClose: () => void;
  onSubmit: (mode: TagsMode, tags: string[]) => void;
}

/** Trimmed, without blanks and duplicates. */
const cleanTags = (tags: string[]) => [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))];

/**
 * CVTagsPopover Component
 *
 * A small panel above the bulk bar's Tags button that adds tags to, or
 * removes tags from, the selected CVs. Add takes any tag (suggesting the
 * ones in use); Remove offers the tags on the selection. Focus moves into
 * it, Escape closes it and focus goes back to the button.
 */
const CVTagsPopover: React.FC<CVTagsPopoverProps> = ({ anchorEl, cvCount, running, onClose, ...fields }) => {
  const t = useTranslations("cv.tagsPopover");
  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      // A running request keeps the panel open until it answers.
      onClose={running ? undefined : onClose}
      anchorOrigin={{ vertical: "top", horizontal: "center" }}
      transformOrigin={{ vertical: "bottom", horizontal: "center" }}
      slotProps={{
        paper: {
          role: "dialog",
          "aria-label": t("title", { count: cvCount }),
          sx: (theme) => ({
            mt: -0.75,
            width: theme.spacing(40),
            maxWidth: "calc(100vw - 32px)",
            p: 1.5,
            bgcolor: "background.paper",
            backgroundImage: "none",
            borderRadius: `${theme.tokens.radius.lg}px`,
            border: 1,
            borderColor: "divider",
            boxShadow: theme.tokens.shadow.md,
          }),
        },
      }}
    >
      {/* Mounted only while open, so the fields start fresh every time. */}
      <TagsFields cvCount={cvCount} running={running} onClose={onClose} {...fields} />
    </Popover>
  );
};

function TagsFields({
  cvCount,
  availableTags,
  selectionTags,
  running,
  onClose,
  onSubmit,
}: Omit<CVTagsPopoverProps, "anchorEl">) {
  const t = useTranslations("cv.tagsPopover");
  const [mode, setMode] = useState<TagsMode>("add");
  const [tags, setTags] = useState<string[]>([]);
  const [input, setInput] = useState("");

  // A tag typed but not yet entered counts too (Add only: Remove picks from the list).
  const pending = mode === "add" ? cleanTags([...tags, input]) : cleanTags(tags);
  const tooLong = pending.find((tag) => tag.length > MAX_TAG_LENGTH);
  const tooMany = pending.length > MAX_TAGS_PER_REQUEST;
  const error = tooLong
    ? t("tooLong", { max: MAX_TAG_LENGTH })
    : tooMany
      ? t("tooMany", { max: MAX_TAGS_PER_REQUEST })
      : null;
  const canSubmit = !running && pending.length > 0 && !error;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography variant="caption" component="h3" sx={{ m: 0, fontWeight: 600, color: "text.primary" }}>
        {t("title", { count: cvCount })}
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        value={mode}
        onChange={(_event, value: TagsMode | null) => {
          if (!value) return;
          setMode(value);
          setTags([]);
          setInput("");
        }}
        aria-label={t("modeLabel")}
        disabled={running}
      >
        <ToggleButton value="add">{t("addTags")}</ToggleButton>
        <ToggleButton value="remove">{t("removeTags")}</ToggleButton>
      </ToggleButtonGroup>

      {mode === "remove" && selectionTags.length === 0 ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {t("noTagsOnSelection")}
        </Typography>
      ) : (
        <Autocomplete
          multiple
          freeSolo={mode === "add"}
          options={mode === "add" ? availableTags : selectionTags}
          value={tags}
          onChange={(_event, value) => setTags(cleanTags(value))}
          inputValue={input}
          onInputChange={(_event, value) => setInput(value)}
          disabled={running}
          renderInput={(params) => (
            <TextField
              {...params}
              autoFocus
              size="small"
              label={mode === "add" ? t("labelAdd") : t("labelRemove")}
              placeholder={mode === "add" ? t("placeholderAdd") : t("placeholderRemove")}
              error={Boolean(error)}
              helperText={error ?? " "}
            />
          )}
          slotProps={{ chip: { size: "small" } }}
        />
      )}

      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 0.5 }}>
        <Button size="small" color="inherit" onClick={onClose} disabled={running}>
          {t("cancel")}
        </Button>
        <Button size="small" variant="contained" onClick={() => onSubmit(mode, pending)} disabled={!canSubmit}>
          {mode === "add" ? t("add") : t("remove")}
        </Button>
      </Box>
    </Box>
  );
}

export default CVTagsPopover;
