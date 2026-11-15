"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import type { TemplateCheck } from "@/types/style.types";
import { fieldLabel, type FieldLabelTranslator } from "./fieldLabel";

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

/** The message of what the note says about the photo spot, by what the server found. */
const PHOTO_NOTES: Partial<Record<TemplateCheck["photo"], "hidden" | "covered" | "notEditable">> = {
  hidden: "hidden",
  covered: "covered",
  not_editable: "notEditable",
  as_text: "notEditable",
};

function FieldList({ paths, t }: { paths: string[]; t: FieldLabelTranslator }) {
  return (
    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
      {paths.map((path) => (
        <li key={path}>{fieldLabel(path, t)}</li>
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
  const t = useTranslations("cv.templateCheck");
  const tFields = useTranslations("cv.fieldLabels");
  if (!check) return null;

  if (check.render_failed) {
    return (
      <Box role="note" aria-label={t("ariaLabel")} sx={warningNoteSx}>
        <Typography variant="body2">{t("renderFailed")}</Typography>
      </Box>
    );
  }

  const missing = check.missing_fields;
  const notEditable = check.not_editable_fields;
  const photo = PHOTO_NOTES[check.photo];
  if (missing.length === 0 && notEditable.length === 0 && !photo) return null;

  return (
    <Box role="note" aria-label={t("ariaLabel")} sx={warningNoteSx}>
      {missing.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          <Typography variant="subtitle2" sx={{ color: "warning.text" }}>
            {t("missingTitle", { count: missing.length })}
          </Typography>
          <Typography variant="body2">{t("missingNote")}</Typography>
          <FieldList paths={missing} t={tFields} />
        </Box>
      )}
      {notEditable.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          <Typography variant="body2">{t("notEditableNote")}</Typography>
          <FieldList paths={notEditable} t={tFields} />
        </Box>
      )}
      {photo && <Typography variant="body2">{t(`photo.${photo}`)}</Typography>}
    </Box>
  );
}
