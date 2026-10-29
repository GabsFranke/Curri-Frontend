"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import Suggestion from "@/components/ui/Suggestion";
import { CV_SECTIONS } from "@/config/cvSections";
import { changeText, type CvFieldChange } from "@/lib/cvDiff";

export interface SuggestedChangesProps {
  changes: CvFieldChange[];
  onAccept: (path: string) => void;
  onUndo: (path: string) => void;
  onAcceptAll: () => void;
  /** When set, Undo is disabled and this says why. */
  undoDisabledReason?: string;
}

const words = (key: string) => key.replace(/_/g, " ");

/** Where a change sits, e.g. "Work Experience 1 · highlights 3". */
export function changeLabel(path: string): string {
  const [section, ...rest] = path.split(".");
  const title = CV_SECTIONS.find((item) => item.key === section)?.label ?? words(section);
  const parts = rest.map((part) => (/^\d+$/.test(part) ? String(Number(part) + 1) : words(part)));
  const tail = parts.reduce<string[]>((out, part) => {
    // A number belongs to the name before it: "highlights 3".
    if (/^\d+$/.test(part) && out.length > 0) out[out.length - 1] = `${out[out.length - 1]} ${part}`;
    else out.push(part);
    return out;
  }, []);
  // The section's own number joins its title: "Work Experience 1".
  if (tail.length > 0 && /^\d+$/.test(tail[0])) return [`${title} ${tail[0]}`, ...tail.slice(1)].join(" · ");
  return [title, ...tail].join(" · ");
}

/** Curri's edits to the CV, as tracked changes above the pages. */
export default function SuggestedChanges({
  changes,
  onAccept,
  onUndo,
  onAcceptAll,
  undoDisabledReason,
}: SuggestedChangesProps) {
  return (
    <Box
      component="section"
      aria-label="Suggested changes"
      sx={(theme) => ({
        flex: "none",
        maxHeight: "40%",
        overflow: "auto",
        p: 1.5,
        borderRadius: `${theme.tokens.radius.lg}px`,
        border: 1,
        borderColor: theme.palette.primary.line,
        bgcolor: "background.paper",
      })}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
        <Typography variant="subtitle2" component="h2" sx={{ flex: 1 }}>
          Suggested changes{" "}
          <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.secondary" })}>
            {changes.length}
          </Box>
        </Typography>
        {changes.length > 1 && (
          <Button size="small" variant="text" onClick={onAcceptAll}>
            Accept all
          </Button>
        )}
      </Box>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5 }}>
        {changes.map((change) => (
          <Box component="li" key={change.path}>
            <Suggestion
              before={changeText(change.before)}
              after={changeText(change.after)}
              reason={changeLabel(change.path)}
              onAccept={() => onAccept(change.path)}
              onUndo={() => onUndo(change.path)}
              undoDisabledReason={undoDisabledReason}
            />
          </Box>
        ))}
      </Box>
    </Box>
  );
}
