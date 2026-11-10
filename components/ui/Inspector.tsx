"use client";

import { useId, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";

export interface InspectorTab {
  value: string;
  label: string;
}

export interface InspectorProps {
  tabs: InspectorTab[];
  value: string;
  onChange: (value: string) => void;
  /** Accessible name of the tab bar, e.g. "CV inspector". */
  label: string;
  /** The selected tab's content, usually InspectorGroups. */
  children: ReactNode;
}

/** The side panel of a workspace: a tab bar over a body that scrolls on its own. */
export default function Inspector({ tabs, value, onChange, label, children }: InspectorProps) {
  const id = useId();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, height: "100%" }}>
      <Tabs
        value={value}
        onChange={(_event, next: string) => onChange(next)}
        aria-label={label}
        variant="scrollable"
        scrollButtons={false}
        sx={{ flex: "none", minHeight: 0, px: 1.5, pt: 1.25, borderBottom: 1, borderColor: "divider" }}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.value}
            value={tab.value}
            label={tab.label}
            id={`${id}-tab-${tab.value}`}
            aria-controls={`${id}-panel`}
            sx={{ minHeight: 0, minWidth: 0, px: 1.25, py: 1, typography: "body2", fontWeight: 500 }}
          />
        ))}
      </Tabs>
      <Box
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${value}`}
        sx={[
          { flex: 1, minHeight: 0, overflow: "auto", p: 2, display: "flex", flexDirection: "column", gap: 2 },
          thinScrollbarSx,
        ]}
      >
        {children}
      </Box>
    </Box>
  );
}

export interface InspectorGroupProps {
  title: string;
  /** Shown on the right of the title, e.g. how many variables the group holds. */
  count?: number;
  defaultOpen?: boolean;
  /** Opens or closes it from outside (a search opening the groups it matches); pass `onToggle` with it. */
  open?: boolean;
  /** Called with the new state when the user opens or closes it. */
  onToggle?: (open: boolean) => void;
  children: ReactNode;
}

/** A collapsible group in the inspector body, with an optional count. */
export function InspectorGroup({ title, count, defaultOpen = false, open, onToggle, children }: InspectorGroupProps) {
  return (
    <Box
      component="details"
      open={open ?? defaultOpen}
      onToggle={(event) => {
        const next = (event.currentTarget as HTMLDetailsElement).open;
        if (next !== open) onToggle?.(next);
      }}
      sx={(theme) => ({
        borderRadius: `${theme.tokens.radius.lg - 2}px`,
        border: 1,
        borderColor: "divider",
        bgcolor: "background.paper",
        "& > summary": {
          listStyle: "none",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 1,
          px: 1.5,
          py: 1.375,
          typography: "body2",
          fontWeight: 600,
          borderRadius: `${theme.tokens.radius.lg - 2}px`,
          "&::-webkit-details-marker": { display: "none" },
          // A plus when closed, a minus sign (U+2212) when open.
          "&::after": { content: '"+"', fontFamily: theme.tokens.font.mono, color: "text.secondary" },
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        },
        "&[open] > summary::after": { content: '"\\2212"' },
      })}
    >
      <summary>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          {title}
        </Box>
        {count !== undefined && (
          <Box
            component="span"
            sx={(theme) => ({ typography: "caption", fontFamily: theme.tokens.font.mono, color: "text.secondary" })}
          >
            {count}
          </Box>
        )}
      </summary>
      <Box sx={{ px: 1.5, pt: 0.25, pb: 1.75, display: "flex", flexDirection: "column", gap: 1.75 }}>{children}</Box>
    </Box>
  );
}
