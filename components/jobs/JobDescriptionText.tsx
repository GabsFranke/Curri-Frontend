"use client";

import React, { useMemo } from "react";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { parseJobDescription } from "@/lib/jobs/jobUtils";

export interface JobDescriptionTextProps {
  /** Plain text from a provider or the user; it is never rendered as HTML. */
  text: string;
  /** Element of the headings found in the text, one level under the section's heading. Defaults to h4. */
  headingComponent?: React.ElementType;
  sx?: SxProps<Theme>;
}

/**
 * A plain-text job description set for reading: lines of about 72
 * characters at most, a comfortable line height and space between
 * paragraphs. Its structure comes from `parseJobDescription`: "-", "*", "•"
 * and "·" lines become a list, short lines ending with ":" or in capitals
 * become small headings, and blank lines split paragraphs.
 */
export default function JobDescriptionText({ text, headingComponent = "h4", sx }: JobDescriptionTextProps) {
  const blocks = useMemo(() => parseJobDescription(text), [text]);

  return (
    <Box
      sx={[
        {
          maxWidth: "72ch",
          fontSize: "0.9375rem",
          lineHeight: 1.7,
          color: "text.primary",
          overflowWrap: "anywhere",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {blocks.map((block, index) => {
        // More space above a heading than between paragraphs, and little under it.
        const previous = blocks[index - 1];
        const mt = !previous ? 0 : block.type === "heading" ? 3 : previous.type === "heading" ? 0.5 : 1.5;
        if (block.type === "heading") {
          return (
            <Typography
              key={index}
              component={headingComponent}
              variant="subtitle2"
              sx={{ mt, fontWeight: 600, lineHeight: 1.4 }}
            >
              {block.text}
            </Typography>
          );
        }
        if (block.type === "list") {
          return (
            <Box
              key={index}
              component="ul"
              sx={{ m: 0, mt, pl: 2.5, "& > li + li": { mt: 0.5 }, "& > li::marker": { color: "text.secondary" } }}
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{item}</li>
              ))}
            </Box>
          );
        }
        return (
          <Typography key={index} component="p" sx={{ mt, font: "inherit", whiteSpace: "pre-line" }}>
            {block.text}
          </Typography>
        );
      })}
    </Box>
  );
}
