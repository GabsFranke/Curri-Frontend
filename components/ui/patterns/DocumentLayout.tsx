"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Page from "./Page";

export interface DocumentOutlineItem {
  /** The id of the section the link scrolls to. */
  id: string;
  label: string;
  count?: number;
}

export interface DocumentLayoutProps {
  /** A PageHeader above the outline and the document. */
  header?: ReactNode;
  outline: DocumentOutlineItem[];
  /** The document's sections; each needs the id its outline link points to. */
  children: ReactNode;
}

/**
 * A long page read and edited in place (the profile): a sticky outline on the
 * left and one document column up to 820px. Below 1000px of container width
 * the outline hides and the document takes the full width.
 */
export default function DocumentLayout({ header, outline, children }: DocumentLayoutProps) {
  return (
    <Page>
      {header}
      <Box sx={{ containerType: "inline-size" }}>
        <Box
          sx={(theme) => ({
            display: "grid",
            gridTemplateColumns: "210px minmax(0, 1fr)",
            gap: 3.5,
            alignItems: "start",
            [theme.containerQueries.down(1000)]: { gridTemplateColumns: "minmax(0, 1fr)" },
          })}
        >
          <Box
            component="nav"
            aria-label="Outline"
            sx={(theme) => ({
              position: "sticky",
              top: 0,
              display: "flex",
              flexDirection: "column",
              gap: 0.25,
              pt: 0.5,
              [theme.containerQueries.down(1000)]: { display: "none" },
            })}
          >
            {outline.map((item) => (
              <Box
                component="a"
                key={item.id}
                href={`#${item.id}`}
                sx={(theme) => ({
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 1,
                  px: 1.25,
                  py: 0.875,
                  borderRadius: `${theme.tokens.radius.sm + 2}px`,
                  textDecoration: "none",
                  typography: "body2",
                  color: "text.secondary",
                  "&:hover": { bgcolor: "background.alternate", color: "text.primary" },
                  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                })}
              >
                {item.label}
                {item.count !== undefined && (
                  <Box component="span" sx={(theme) => ({ typography: "caption", fontFamily: theme.tokens.font.mono })}>
                    {item.count}
                  </Box>
                )}
              </Box>
            ))}
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.75, minWidth: 0, maxWidth: 820 }}>{children}</Box>
        </Box>
      </Box>
    </Page>
  );
}
