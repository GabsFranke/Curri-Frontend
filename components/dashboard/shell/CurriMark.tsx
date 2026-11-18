"use client";

import Box from "@mui/material/Box";
import { CurriGlyph } from "@/components/public/CurriGlyph";

/** Curri's mark, a C drawn as a chat bubble: the logo, the chat header and Curri's replies. */
export default function CurriMark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <Box aria-hidden="true" sx={{ flex: "none", display: "flex", color: "primary.text" }}>
      <CurriGlyph size={size === "sm" ? 20 : 26} />
    </Box>
  );
}
