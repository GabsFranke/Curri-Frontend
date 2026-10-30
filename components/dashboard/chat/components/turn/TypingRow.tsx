"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import CurriRow, { Spinner } from "./CurriRow";

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
`;

interface TypingRowProps {
  avatar: boolean;
  animate: boolean;
  /** What Curri is doing now; "Writing..." until it says. */
  status: string | null;
  /** Curri asked a question and waits for the user's answer. */
  isWaitingForUser: boolean;
}

/** The row under a running turn: what Curri is doing, or that it waits for an answer. */
export default function TypingRow({ avatar, animate, status, isWaitingForUser }: TypingRowProps) {
  return (
    <CurriRow avatar={avatar} animate={animate} data-testid="typing-row">
      <Box role="status" aria-live="polite" sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 22 }}>
        {isWaitingForUser ? (
          <Box component="span" aria-hidden="true" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "warning.main", flex: "none" }} />
        ) : (
          <Spinner />
        )}
        <Typography
          variant="body2"
          sx={{
            color: isWaitingForUser ? "warning.text" : "text.secondary",
            animation: `${pulse} 1.6s ease-in-out infinite`,
            "@media (prefers-reduced-motion: reduce)": { animation: "none" },
          }}
        >
          {status || "Writing..."}
        </Typography>
      </Box>
    </CurriRow>
  );
}
