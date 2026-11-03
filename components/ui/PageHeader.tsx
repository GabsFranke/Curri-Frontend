"use client";

import type { ReactNode, Ref } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

export interface PageHeaderProps {
  title: ReactNode;
  /** One sentence under the title. */
  description?: ReactNode;
  /** Buttons on the right; at most one primary button per screen. */
  actions?: ReactNode;
  /** Makes the title a focus target (tabIndex -1, no outline), e.g. for focus to land on after a dialog. */
  titleRef?: Ref<HTMLHeadingElement>;
}

/** The title row of a page: title, one sentence, and the page's actions. */
export default function PageHeader({ title, description, actions, titleRef }: PageHeaderProps) {
  return (
    <Box
      component="header"
      sx={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography
          ref={titleRef}
          tabIndex={titleRef ? -1 : undefined}
          variant="h3"
          component="h1"
          sx={{ textWrap: "balance", overflowWrap: "anywhere", outline: "none" }}
        >
          {title}
        </Typography>
        {description && (
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              mt: 0.5
            }}>
            {description}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>{actions}</Box>}
    </Box>
  );
}
