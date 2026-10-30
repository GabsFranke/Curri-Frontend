"use client";

import React, { useId, useState } from "react";
import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

export type TagsMode = "add" | "remove";

/** The bulk endpoint's limits: 1 to 20 tags a request, each 1 to 50 characters. */
export const MAX_TAGS_PER_REQUEST = 20;
export const MAX_TAG_LENGTH = 50;

interface CVTagsDialogProps {
  open: boolean;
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
 * CVTagsDialog Component
 *
 * Adds tags to, or removes tags from, the selected CVs. Add takes any tag
 * (suggesting the ones in use); Remove offers the tags on the selection.
 */
const CVTagsDialog: React.FC<CVTagsDialogProps> = (props) => {
  // Fresh fields every time the dialog opens.
  if (!props.open) return null;
  return <TagsDialogContent {...props} />;
};

function TagsDialogContent({
  open,
  cvCount,
  availableTags,
  selectionTags,
  running,
  onClose,
  onSubmit,
}: CVTagsDialogProps) {
  const titleId = useId();
  const [mode, setMode] = useState<TagsMode>("add");
  const [tags, setTags] = useState<string[]>([]);
  const [input, setInput] = useState("");

  // A tag typed but not yet entered counts too (Add only: Remove picks from the list).
  const pending = mode === "add" ? cleanTags([...tags, input]) : cleanTags(tags);
  const tooLong = pending.find((tag) => tag.length > MAX_TAG_LENGTH);
  const tooMany = pending.length > MAX_TAGS_PER_REQUEST;
  const error = tooLong
    ? `Tags can have at most ${MAX_TAG_LENGTH} characters.`
    : tooMany
      ? `Choose at most ${MAX_TAGS_PER_REQUEST} tags at a time.`
      : null;
  const canSubmit = !running && pending.length > 0 && !error;
  const cvs = `${cvCount} ${cvCount === 1 ? "CV" : "CVs"}`;

  return (
    <Dialog open={open} onClose={running ? undefined : onClose} aria-labelledby={titleId} fullWidth maxWidth="xs">
      <DialogTitle id={titleId}>Tags for {cvs}</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={mode}
          onChange={(_event, value: TagsMode | null) => {
            if (!value) return;
            setMode(value);
            setTags([]);
            setInput("");
          }}
          aria-label="Add or remove tags"
          disabled={running}
        >
          <ToggleButton value="add">Add tags</ToggleButton>
          <ToggleButton value="remove">Remove tags</ToggleButton>
        </ToggleButtonGroup>

        {mode === "remove" && selectionTags.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            The selected CVs have no tags.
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
                label={mode === "add" ? "Tags to add" : "Tags to remove"}
                placeholder={mode === "add" ? "Type a tag and press Enter" : "Choose tags"}
                error={Boolean(error)}
                helperText={error ?? " "}
              />
            )}
            slotProps={{ chip: { size: "small" } }}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={running}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => onSubmit(mode, pending)} disabled={!canSubmit}>
          {mode === "add" ? "Add" : "Remove"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default CVTagsDialog;
