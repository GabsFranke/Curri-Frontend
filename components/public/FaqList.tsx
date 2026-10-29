"use client";

import Box from "@mui/material/Box";
import { focusRing } from "./constants";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface FaqListProps {
  /** Shown exactly as given: pages pass the same strings to `FAQStructuredData`. */
  items: FaqItem[];
  /** The index of the item open at first; none when left out. */
  defaultOpen?: number;
}

/** Questions that open to their answers (native details and summary, so the keyboard works). */
export default function FaqList({ items, defaultOpen }: FaqListProps) {
  return (
    <Box>
      {items.map((item, index) => (
        <Box
          component="details"
          key={item.question}
          open={index === defaultOpen}
          sx={{ borderBottom: 1, borderColor: "divider", py: 0.5 }}
        >
          <Box
            component="summary"
            sx={(theme) => ({
              cursor: "pointer",
              listStyle: "none",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 2,
              py: "14px",
              fontWeight: 600,
              borderRadius: `${theme.tokens.radius.sm}px`,
              "&::-webkit-details-marker": { display: "none" },
              "&::after": {
                typography: "h5",
                content: '"+"',
                flex: "none",
                fontFamily: theme.tokens.font.mono,
                fontWeight: 400,
                lineHeight: 1,
                color: "primary.text",
              },
              "details[open] > &::after": { content: '"−"' },
              "&:focus-visible": focusRing(theme),
            })}
          >
            {item.question}
          </Box>
          <Box component="p" sx={{ m: 0, pb: 2, maxWidth: "38rem", color: "text.secondary" }}>
            {item.answer}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
