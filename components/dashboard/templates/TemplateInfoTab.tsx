"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import InlineEditable from "@/components/ui/InlineEditable";
import StyleSelect from "@/components/dashboard/template-management/StyleSelect";
import { useTemplateStyles } from "@/hooks/useTemplates";
import type { Template } from "@/types/style.types";

/** What the Info tab changes on a template. */
export type TemplateDetails = Pick<Partial<Template>, "description" | "styleIds">;

export interface TemplateInfoTabProps {
  template: Template;
  /** One of Curri's templates: its details are shown, not edited. */
  curri: boolean;
  onSave: (changes: TemplateDetails) => void;
}

/** The template's details beside Design: its description and style tags, edited in place on the user's own. */
export default function TemplateInfoTab({ template, curri, onSave }: TemplateInfoTabProps) {
  const t = useTranslations("cv.templateInfo");
  const { styles } = useTemplateStyles();
  const styleIds = template.styleIds ?? [];

  if (curri) {
    const styleNames = styleIds.map((styleId) => styles.find((style) => style.id === styleId)?.name ?? styleId);
    return (
      <>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {t("curriNote")}
        </Typography>
        {template.description && (
          <Box>
            <Typography variant="caption" component="div" sx={{ color: "text.secondary" }}>
              {t("description")}
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
              {template.description}
            </Typography>
          </Box>
        )}
        {styleNames.length > 0 && (
          <Box>
            <Typography variant="caption" component="div" sx={{ color: "text.secondary" }}>
              {t("styles")}
            </Typography>
            <Typography variant="body2">{styleNames.join(", ")}</Typography>
          </Box>
        )}
      </>
    );
  }

  return (
    <>
      <Box>
        <Typography variant="caption" component="div" sx={{ color: "text.secondary" }}>
          {t("description")}
        </Typography>
        <InlineEditable
          value={template.description ?? ""}
          label={t("descriptionLabel")}
          placeholder={t("descriptionPlaceholder")}
          multiline
          variant="body2"
          onSave={(description) => onSave({ description: description.trim() })}
        />
      </Box>
      <StyleSelect styles={styles} selectedStyles={styleIds} onChange={(next) => onSave({ styleIds: next })} />
    </>
  );
}
