"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";

/** Width of a page's side panel on the left: a workspace's inspector, the Jobs filters. */
export const SIDE_PANEL_WIDTH = 400;

export interface WorkspaceLayoutProps {
  /** The Inspector, in a SIDE_PANEL_WIDTH column on the left. */
  inspector: ReactNode;
  /** The canvas toolbar (undo, zoom, page count, the one primary action). */
  toolbar?: ReactNode;
  /** The canvas: the A4 page, a template preview. */
  children: ReactNode;
}

/**
 * A page for working on one entity (a CV, a template): the inspector on the
 * left and a canvas with its own toolbar. It fills its container and
 * collapses by the container's width, not the window's, so it fits beside an
 * open chat panel; below 900px the inspector moves under the canvas and the
 * whole page scrolls.
 */
export default function WorkspaceLayout({ inspector, toolbar, children }: WorkspaceLayoutProps) {
  return (
    <Box sx={{ containerType: "inline-size", height: "100%", minHeight: 0 }}>
      <Box
        sx={(theme) => ({
          display: "grid",
          gridTemplateColumns: `${SIDE_PANEL_WIDTH}px minmax(0, 1fr)`,
          height: "100%",
          minHeight: 0,
          [theme.containerQueries.down("md")]: { gridTemplateColumns: "minmax(0, 1fr)", height: "auto" },
        })}
      >
        <Box
          component="aside"
          aria-label="Inspector"
          sx={(theme) => ({
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
            minHeight: 0,
            borderRight: 1,
            borderColor: "divider",
            [theme.containerQueries.down("md")]: { order: 2, borderRight: 0, borderTop: 1, borderColor: "divider" },
          })}
        >
          {inspector}
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0 }}>
          {toolbar && (
            <Box
              role="toolbar"
              aria-label="Canvas"
              sx={{
                display: "flex",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 0.75,
                flex: "none",
                px: 1.75,
                py: 1.125,
                borderBottom: 1,
                borderColor: "divider",
              }}
            >
              {toolbar}
            </Box>
          )}
          <Box
            sx={(theme) => ({
              flex: 1,
              minHeight: 0,
              overflow: "auto",
              px: 2.25,
              pt: 2.75,
              pb: 5,
              bgcolor: "background.default",
              [theme.containerQueries.down("md")]: { overflow: "visible", overflowX: "auto", px: 0 },
            })}
          >
            {children}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
