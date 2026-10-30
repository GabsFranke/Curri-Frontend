"use client";

import Box, { type BoxProps } from "@mui/material/Box";

export type PublicContainerProps = BoxProps;

/** The public site's one column: up to 1200px, with a 16px gutter (or the safe area, when wider). */
export default function PublicContainer({ sx, ...props }: PublicContainerProps) {
  return (
    <Box
      {...props}
      sx={[
        {
          maxWidth: 1200,
          mx: "auto",
          pl: "max(16px, env(safe-area-inset-left, 0px))",
          pr: "max(16px, env(safe-area-inset-right, 0px))",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}
