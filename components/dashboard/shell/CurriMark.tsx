"use client";

import Box from "@mui/material/Box";

/** Curri's round "C" mark: the logo, the chat button and the chat header. */
export default function CurriMark({ size = "md" }: { size?: "sm" | "md" }) {
  const px = size === "sm" ? 20 : 26;
  return (
    <Box
      aria-hidden="true"
      sx={(theme) => ({
        ...(size === "sm" ? theme.typography.caption : theme.typography.body2),
        flex: "none",
        width: px,
        height: px,
        borderRadius: "50%",
        bgcolor: "primary.main",
        color: "primary.contrastText",
        display: "grid",
        placeItems: "center",
        fontFamily: theme.tokens.font.display,
        fontWeight: 700,
        lineHeight: 1,
      })}
    >
      C
    </Box>
  );
}
