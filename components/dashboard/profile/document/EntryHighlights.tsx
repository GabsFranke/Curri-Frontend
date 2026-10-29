"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import AddIcon from "@mui/icons-material/Add";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import InlineEditable from "@/components/ui/InlineEditable";
import InlineAdd from "./InlineAdd";
import EvidenceChips from "./EvidenceChips";
import {
  evidenceAfterDelete,
  evidenceAfterMove,
  evidenceFor,
  setEvidenceFor,
  type HighlightEvidence,
} from "./profileMetadata";

export interface HighlightsValue {
  highlights: string[];
  evidence: HighlightEvidence[];
}

export interface EntryHighlightsProps {
  highlights: string[];
  evidence: HighlightEvidence[];
  /** Show the evidence chips under each highlight (sections that keep facts in metadata). */
  showEvidence: boolean;
  /** The highlights and their evidence after a change; evidence follows its highlight when one is deleted or moved. */
  onChange: (value: HighlightsValue) => void;
  disabled?: boolean;
}

const move = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/**
 * An entry's highlights as bullets, each edited in place, with the evidence
 * chips under it. Move up, Move down and Delete sit beside each highlight;
 * "Add a highlight" adds one at the end.
 */
export default function EntryHighlights({ highlights, evidence, showEvidence, onChange, disabled = false }: EntryHighlightsProps) {
  const [adding, setAdding] = useState(false);

  const remove = (index: number) =>
    onChange({ highlights: highlights.filter((_, other) => other !== index), evidence: evidenceAfterDelete(evidence, index) });

  const moveTo = (from: number, to: number) =>
    onChange({ highlights: move(highlights, from, to), evidence: evidenceAfterMove(evidence, from, to) });

  const edit = (index: number, text: string) => {
    // Cleared text deletes the highlight.
    if (text.trim() === "") return remove(index);
    onChange({ highlights: highlights.map((other, position) => (position === index ? text : other)), evidence });
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      {highlights.length > 0 && (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          {highlights.map((highlight, index) => {
            const label = `Highlight ${index + 1}`;
            const own = evidenceFor(evidence, index);
            return (
              <Box
                component="li"
                key={index}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "12px minmax(0, 1fr) auto",
                  columnGap: 1,
                  alignItems: "start",
                  "& .highlight-actions": { opacity: 0 },
                  "&:hover .highlight-actions, &:focus-within .highlight-actions": { opacity: 1 },
                }}
              >
                <Box
                  aria-hidden
                  sx={{ width: 5, height: 5, mt: "0.6em", borderRadius: "50%", bgcolor: "text.secondary" }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <InlineEditable value={highlight} onSave={(text) => edit(index, text)} label={label} variant="body2" multiline disabled={disabled} />
                  {showEvidence && (
                    <EvidenceChips
                      value={{ skills: own?.skills ?? [], metric: own?.metric }}
                      onChange={(next) => onChange({ highlights, evidence: setEvidenceFor(evidence, index, next) })}
                      highlightLabel={label}
                      disabled={disabled}
                    />
                  )}
                </Box>
                {!disabled && (
                  <Box
                    className="highlight-actions"
                    sx={(theme) => ({
                      display: "flex",
                      transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                      "@media (hover: none)": { opacity: 1 },
                    })}
                  >
                    <Tooltip title="Move up">
                      <span>
                        <IconButton size="small" aria-label={`Move ${label} up`} disabled={index === 0} onClick={() => moveTo(index, index - 1)} sx={{ color: "text.secondary" }}>
                          <ArrowUpwardIcon fontSize="inherit" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Move down">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Move ${label} down`}
                          disabled={index === highlights.length - 1}
                          onClick={() => moveTo(index, index + 1)}
                          sx={{ color: "text.secondary" }}
                        >
                          <ArrowDownwardIcon fontSize="inherit" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" aria-label={`Delete ${label}`} onClick={() => remove(index)} sx={{ color: "text.secondary" }}>
                        <DeleteOutlineIcon fontSize="inherit" />
                      </IconButton>
                    </Tooltip>
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
      )}
      {!disabled && adding && (
        <Box sx={{ display: "grid", gridTemplateColumns: "12px minmax(0, 1fr)", columnGap: 1 }}>
          <span />
          <InlineAdd
            label="New highlight"
            placeholder="New highlight"
            multiline
            onAdd={(text) => {
              setAdding(false);
              onChange({ highlights: [...highlights, text], evidence });
            }}
            onCancel={() => setAdding(false)}
          />
        </Box>
      )}
      {!disabled && !adding && (
        <Button
          size="small"
          variant="text"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={() => setAdding(true)}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          Add a highlight
        </Button>
      )}
    </Box>
  );
}
