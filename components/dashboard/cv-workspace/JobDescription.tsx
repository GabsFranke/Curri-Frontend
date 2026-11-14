"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

export interface JobDescriptionProps {
  text: string;
  /** The label's element: a heading by default, a paragraph where the tab is only a picture. */
  titleComponent?: "h3" | "p";
}

/** The job description as stored on the CV, 12 lines until opened. */
export default function JobDescription({ text, titleComponent = "h3" }: JobDescriptionProps) {
  const t = useTranslations("cv.jobDescription");
  const [expanded, setExpanded] = useState(false);
  return (
    <Box>
      <Typography
        variant="caption"
        component={titleComponent}
        sx={{
          color: "text.secondary",
          fontWeight: 600,
          mb: 0.5
        }}>
        {t("title")}
      </Typography>
      <Typography
        variant="body2"
        sx={{
          whiteSpace: "pre-wrap",
          ...(expanded ? {} : { display: "-webkit-box", WebkitLineClamp: 12, WebkitBoxOrient: "vertical", overflow: "hidden" }),
        }}
      >
        {text}
      </Typography>
      <Button size="small" variant="text" onClick={() => setExpanded((value) => !value)} sx={{ mt: 0.5, px: 0 }}>
        {expanded ? t("showLess") : t("showMore")}
      </Button>
    </Box>
  );
}
