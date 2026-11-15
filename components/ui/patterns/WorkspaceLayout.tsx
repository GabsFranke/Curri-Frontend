"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import ViewSidebarOutlinedIcon from "@mui/icons-material/ViewSidebarOutlined";
import SidePanel, { useRememberedOpen } from "./SidePanel";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { useTranslations } from "next-intl";

/** localStorage key of the viewer's choice to hide or show the inspector, one for every workspace. */
export const INSPECTOR_OPEN_KEY = "curri_workspace_inspector_open";

/** The inspector docks while the workspace is this wide: its 400px and a readable page beside it. */
export const INSPECTOR_DOCKED_MIN_WIDTH = 880;

export interface WorkspaceLayoutProps {
  /** The Inspector, in a SIDE_PANEL_WIDTH side panel on the left. */
  inspector: ReactNode;
  /** The canvas toolbar (undo, zoom, page count, the one primary action), after the Panel button. */
  toolbar?: ReactNode;
  /** The canvas: the A4 page, a template preview. */
  children: ReactNode;
  /** Opens or closes the inspector from outside (a canvas control that sends the user to a group in it); pass `onInspectorOpenChange` with it, and keep the choice remembered with `useRememberedOpen(INSPECTOR_OPEN_KEY)`. */
  inspectorOpen?: boolean;
  onInspectorOpenChange?: (open: boolean) => void;
}

/**
 * A page for working on one entity (a CV, a template): the inspector in a
 * side panel on the left and a canvas with its own toolbar. It fills its
 * container and decides by the container's width, not the window's, so it
 * fits beside an open chat panel: the inspector docks beside the canvas when
 * there is room for both, and floats over the canvas's left side when
 * there is not (`SidePanel`), below the toolbar so it stays usable. The
 * toolbar starts with a Panel button that opens and closes it (the edge tab
 * closes it too), and the viewer's choice is remembered. On a phone the
 * inspector moves under the canvas, with no Panel button, and the whole page
 * scrolls.
 */
export default function WorkspaceLayout({ inspector, toolbar, children, inspectorOpen, onInspectorOpenChange }: WorkspaceLayoutProps) {
  const t = useTranslations("common");
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const panelId = useId();
  const [remembered, remember] = useRememberedOpen(INSPECTOR_OPEN_KEY);
  const open = inspectorOpen ?? remembered;
  const setOpen = onInspectorOpenChange ?? remember;
  const toolbarRef = useRef<HTMLDivElement>(null);
  /** The toolbar's height, which wraps onto more rows when narrow: the floating inspector starts below it. */
  const [toolbarHeight, setToolbarHeight] = useState(0);
  // The Panel button is the toolbar's first item, wherever the inspector is a side panel.
  const hasToolbar = Boolean(toolbar) || !phone;

  useLayoutEffect(() => {
    const element = toolbarRef.current;
    if (!element) {
      setToolbarHeight(0);
      return;
    }
    const measure = () => setToolbarHeight(element.getBoundingClientRect().height);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasToolbar]);

  const canvas = (
    <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, flex: 1 }}>
      {hasToolbar && (
        <Box
          ref={toolbarRef}
          role="toolbar"
          aria-label={t("ui.workspace.canvas")}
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
          {!phone && (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<ViewSidebarOutlinedIcon />}
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              sx={(buttonTheme) => ({
                flexShrink: 0,
                whiteSpace: "nowrap",
                borderColor: "divider",
                // Pressed while the panel is open.
                ...(open && {
                  bgcolor: buttonTheme.palette.primary.soft,
                  borderColor: buttonTheme.palette.primary.line,
                }),
              })}
            >
              {t("ui.workspace.panel")}
            </Button>
          )}
          {toolbar}
        </Box>
      )}
      <Box
        sx={[
          {
            flex: 1,
            minHeight: 0,
            overflow: "auto",
            px: 2.25,
            pt: 2.75,
            pb: 5,
            bgcolor: "background.default",
            ...(phone && { overflow: "visible", overflowX: "auto", px: 0 }),
          },
          thinScrollbarSx,
        ]}
      >
        {children}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ containerType: "inline-size", height: phone ? "auto" : "100%", minHeight: 0 }}>
      {phone ? (
        // A grid, not a flex row: a stretched grid item has a height of its own, which the page's iframe needs
        // to size itself (a block or flex wrapper of auto height leaves it at the browser's default 150px).
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)" }}>
          {canvas}
          <Box component="aside" aria-label={t("ui.workspace.inspector")} sx={{ borderTop: 1, borderColor: "divider" }}>
            {inspector}
          </Box>
        </Box>
      ) : (
        <SidePanel
          id={panelId}
          name="inspector"
          label={t("ui.workspace.inspector")}
          role="complementary"
          open={open}
          onOpenChange={setOpen}
          dockedMinWidth={INSPECTOR_DOCKED_MIN_WIDTH}
          fill
          floatingTop={toolbarHeight}
          panel={inspector}
        >
          {canvas}
        </SidePanel>
      )}
    </Box>
  );
}
