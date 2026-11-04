"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import type { TemplateCheck } from "@/types/style.types";
import { fieldLabel } from "./fieldLabel";

/** The warning note's look: soft warning fill and line, radius md. */
export const warningNoteSx = (theme: Theme) => ({
  display: "flex",
  flexDirection: "column",
  gap: 0.75,
  px: 1.5,
  py: 1.25,
  borderRadius: `${theme.tokens.radius.md}px`,
  border: 1,
  borderColor: theme.palette.warning.line,
  bgcolor: theme.palette.warning.soft,
  typography: "body2",
  color: "text.primary",
});

/** What the note says about the photo spot, by what the server found. */
const PHOTO_NOTES: Partial<Record<TemplateCheck["photo"], string>> = {
  hidden: "The photo spot cannot be seen.",
  covered: "Something sits on top of the photo spot, so it cannot be clicked to change the photo.",
  not_editable: "The photo spot is not set up so the photo can be changed.",
  as_text: "The photo spot is not set up so the photo can be changed.",
};

function FieldList({ paths }: { paths: string[] }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {paths.map((path) => (
        <li key={path}>{fieldLabel(path)}</li>
      ))}
    </Box>
  );
}

export interface TemplateCheckNoteProps {
  /** The server's check of the template; null or absent when it was not checked. */
  check: TemplateCheck | null | undefined;
}

/**
 * What the server found when it rendered the template with a full CV: fields
 * it leaves out, fields the page cannot edit, a photo spot that cannot be used,
 * or that it does not render. It only informs, and renders nothing when the
 * template is clean. Goes first in the template workspace's Design tab.
 */
export default function TemplateCheckNote({ check }: TemplateCheckNoteProps) {
  if (!check) return null;

  if (check.render_failed) {
    return (
      <Box role="note" aria-label="Template check" sx={warningNoteSx}>
        <Typography variant="body2">This template does not render.</Typography>
      </Box>
    );
  }

  const missing = check.missing_fields;
  const notEditable = check.not_editable_fields;
  const photo = PHOTO_NOTES[check.photo];
  if (missing.length === 0 && notEditable.length === 0 && !photo) return null;

  return (
    <Box role="note" aria-label="Template check" sx={warningNoteSx}>
      {missing.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          <Typography variant="subtitle2" sx={{ color: "warning.text" }}>
            {missing.length === 1 ? "1 CV field does not show on this template" : `${missing.length} CV fields do not show on this template`}
          </Typography>
          <Typography variant="body2">Someone using it would not see what they wrote here:</Typography>
          <FieldList paths={missing} />
        </Box>
      )}
      {notEditable.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          <Typography variant="body2">These show but cannot be edited on the page:</Typography>
          <FieldList paths={notEditable} />
        </Box>
      )}
      {photo && <Typography variant="body2">{photo}</Typography>}
    </Box>
  );
}
