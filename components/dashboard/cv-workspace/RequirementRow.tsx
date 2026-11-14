"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { RequirementMark } from "@/components/ui/RequirementChip";
import type { RequirementChipEntry } from "@/components/jobs/JobRequirementChips";
import { splitByKeywords } from "./jobKeywords";

const visuallyHiddenSx = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/** One requirement of the checklist: its mark, its text with the posting's keywords picked out, and why. */
export function RequirementRow({ entry, keywords, why }: { entry: RequirementChipEntry; keywords: string[]; why: string | null }) {
  const t = useTranslations("cv.requirementRow");
  return (
    <Box component="li" data-status={entry.status} sx={{ display: "grid", gridTemplateColumns: "14px minmax(0, 1fr)", columnGap: 1, alignItems: "start" }}>
      <Box sx={{ display: "flex", pt: 0.375 }}>
        <RequirementMark status={entry.status} />
      </Box>
      <Typography variant="body2" component="span">
        <Box component="span" sx={visuallyHiddenSx}>
          {t("statusPrefix", { status: t(`status.${entry.status}`) })}{" "}
        </Box>
        {splitByKeywords(entry.label, keywords).map((part, index) =>
          part.hit ? (
            <Box
              key={index}
              component="span"
              sx={(theme) => ({
                px: 0.375,
                borderRadius: `${theme.tokens.radius.sm}px`,
                bgcolor: "primary.soft",
                color: "primary.text",
                boxShadow: `0 0 0 1px ${theme.palette.primary.line}`,
              })}
            >
              {part.text}
            </Box>
          ) : (
            part.text
          )
        )}
      </Typography>
      {why && (
        <Typography
          variant="caption"
          sx={{
            color: "text.secondary",
            gridColumn: 2
          }}>
          {why}
        </Typography>
      )}
    </Box>
  );
}
