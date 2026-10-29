"use client";

import React, { useId, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import Typography from "@mui/material/Typography";
import { CONTEXT_TYPE_LABELS, type ChatContextItem } from "@/store/chatContextStore";
import ChatContextDetails from "../ChatContextDetails";
import { describeContextItems } from "./turnModel";

/**
 * The context a message carried: "With CV: Backend CV, Job: ...", which
 * opens to each item's details (its job, description and posting link).
 */
export default function SentContext({ items }: { items: ChatContextItem[] }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  if (items.length === 0) return null;

  return (
    <Box sx={{ mt: 0.625 }}>
      <ButtonBase
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        onClick={() => setOpen(!open)}
        sx={(theme) => ({
          ...theme.typography.caption,
          fontWeight: 400,
          color: "text.secondary",
          textAlign: "left",
          borderRadius: `${theme.tokens.radius.sm}px`,
          "&:hover": { color: "text.primary" },
          "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        })}
      >
        With {describeContextItems(items)}
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box id={detailsId} sx={{ mt: 0.75, display: "flex", flexDirection: "column", gap: 1 }}>
          {items.map((item) => (
            <Box key={item.id}>
              <Typography variant="caption" component="div" sx={{ color: "primary.text" }}>
                {CONTEXT_TYPE_LABELS[item.type]}: {item.label}
              </Typography>
              <ChatContextDetails item={item} />
            </Box>
          ))}
        </Box>
      </Collapse>
    </Box>
  );
}
