"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { useBulkBarPresence } from "@/store/uiStore";
import Page from "./Page";
import { useTranslations } from "next-intl";

export interface CollectionLayoutProps {
  /** A PageHeader. */
  header: ReactNode;
  /** A Toolbar (search and filter chips). */
  toolbar?: ReactNode;
  /** The cards (EntityCard), or an EmptyState when there are none. */
  children: ReactNode;
  /** Narrowest card width in px before the grid drops a column. */
  minCardWidth?: number;
  /** How many cards are selected; the bulk bar shows while it is above 0. */
  selectedCount?: number;
  /** Buttons in the bulk bar (Add tag, Archive, Delete, Clear). */
  bulkActions?: ReactNode;
}

/** A page that lists one kind of entity (CVs, templates, jobs): header, toolbar, a grid of cards, a bulk bar. */
export default function CollectionLayout({
  header,
  toolbar,
  children,
  minCardWidth = 230,
  selectedCount = 0,
  bulkActions,
}: CollectionLayoutProps) {
  const t = useTranslations("common");
  useBulkBarPresence(selectedCount > 0 && Boolean(bulkActions));
  return (
    <Page>
      {header}
      {toolbar}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: `repeat(auto-fill, minmax(min(${minCardWidth}px, 100%), 1fr))`,
          gap: 2,
        }}
      >
        {children}
      </Box>
      {selectedCount > 0 && bulkActions && (
        <Box
          role="region"
          aria-label={t("ui.collection.bulkActions")}
          sx={(theme) => ({
            position: "sticky",
            bottom: 12,
            zIndex: 5,
            alignSelf: "center",
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1,
            maxWidth: "100%",
            py: 1,
            pl: 2,
            pr: 1.25,
            borderRadius: `${theme.tokens.radius.lg - 2}px`,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            boxShadow: theme.tokens.shadow.lg,
            typography: "body2",
          })}
        >
          <Box component="b" sx={{ fontWeight: 600, mr: 0.5 }}>
            {selectedCount} selected
          </Box>
          {bulkActions}
        </Box>
      )}
    </Page>
  );
}
