"use client";

import Box from "@mui/material/Box";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import { CV_SECTIONS } from "@/config/cvSections";
import { DEFAULT_SECTION_VISIBILITY, type CVSectionVisibility } from "@/types/style.types";

export interface OutlineTabProps {
  /** The CV's section visibility (missing sections are shown). */
  visibility?: Record<string, boolean>;
  /** The CV's content, for the item count of each section. */
  content?: Record<string, unknown>;
  onChange: (visibility: CVSectionVisibility) => void;
}

/**
 * The CV's sections with a switch to show or hide each. The order comes from
 * the template's layout, so it is not editable here.
 */
export default function OutlineTab({ visibility, content, onChange }: OutlineTabProps) {
  const current = { ...DEFAULT_SECTION_VISIBILITY, ...visibility } as CVSectionVisibility;

  return (
    <>
      <Typography variant="caption" color="text.secondary">
        Hide a section to leave it off the page. The template sets the order.
      </Typography>
      <Box component="ul" aria-label="Sections" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.75 }}>
        {CV_SECTIONS.map((section) => {
          const shown = current[section.key as keyof CVSectionVisibility] ?? true;
          const items = content?.[section.key];
          return (
            <Box
              component="li"
              key={section.key}
              sx={(theme) => ({
                display: "flex",
                alignItems: "center",
                gap: 1,
                pl: 1.25,
                pr: 0.5,
                py: 0.25,
                borderRadius: `${theme.tokens.radius.md}px`,
                border: 1,
                borderColor: "divider",
                bgcolor: "background.paper",
                opacity: shown ? 1 : 0.6,
              })}
            >
              <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                {section.label}
              </Typography>
              {Array.isArray(items) && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}
                >
                  {items.length}
                </Typography>
              )}
              <Switch
                size="small"
                checked={shown}
                disabled={section.required}
                onChange={(event) => onChange({ ...current, [section.key]: event.target.checked })}
                slotProps={{
                  input: {
                    role: "switch",
                    "aria-label": section.required ? `${section.label} is always shown` : `Show ${section.label}`,
                  },
                }}
              />
            </Box>
          );
        })}
      </Box>
    </>
  );
}
