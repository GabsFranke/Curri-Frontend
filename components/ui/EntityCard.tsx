"use client";

import type { ChangeEvent, MouseEvent, ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Checkbox from "@mui/material/Checkbox";
import Typography from "@mui/material/Typography";

export interface EntityCardProps {
  title: string;
  /** The preview on top (a CV's first page, a template). */
  thumbnail?: ReactNode;
  /** Opens the entity, from the thumbnail (the click's modifier keys let a collection select instead). */
  onOpen?: (event: MouseEvent<HTMLElement>) => void;
  /** One row under the title: status, date, counts. */
  meta?: ReactNode;
  tags?: string[];
  /** Icon buttons next to the title (Add to chat, favorite). */
  actions?: ReactNode;
  /** The EntityMenu, after the actions. */
  menu?: ReactNode;
  /** Shows the selection checkbox when set. */
  selected?: boolean;
  /** The checkbox changed; `range` when it was Shift-clicked (a collection selects a range). */
  onSelectedChange?: (selected: boolean, range: boolean) => void;
}

/** A checkbox change comes from a click (or Space): Shift on it asks for a range. */
const isShiftChange = (event: ChangeEvent<HTMLInputElement>) =>
  "shiftKey" in event.nativeEvent && Boolean((event.nativeEvent as globalThis.MouseEvent).shiftKey);

/** A card in a collection: thumbnail, title with its actions and menu, a meta row, and tags. */
export default function EntityCard({
  title,
  thumbnail,
  onOpen,
  meta,
  tags,
  actions,
  menu,
  selected,
  onSelectedChange,
}: EntityCardProps) {
  const selectable = selected !== undefined;

  return (
    <Box
      component="article"
      aria-label={title}
      sx={(theme) => ({
        position: "relative",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        borderRadius: `${theme.tokens.radius.lg}px`,
        border: 1,
        borderColor: selected ? "primary.main" : "divider",
        boxShadow: selected ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
        bgcolor: "background.paper",
        transition: `border-color ${theme.tokens.motion.fast}ms, box-shadow ${theme.tokens.motion.fast}ms`,
      })}
    >
      {selectable && (
        <Checkbox
          size="small"
          checked={selected}
          onChange={(event) => onSelectedChange?.(event.target.checked, isShiftChange(event))}
          inputProps={{ "aria-label": `Select ${title}` }}
          sx={(theme) => ({
            position: "absolute",
            top: 6,
            left: 6,
            zIndex: 2,
            p: 0.5,
            borderRadius: `${theme.tokens.radius.sm}px`,
            bgcolor: "background.paper",
            "&:hover": { bgcolor: "background.paper" },
          })}
        />
      )}
      {thumbnail && (
        <ButtonBase
          component="div"
          onClick={onOpen}
          disabled={!onOpen}
          aria-label={onOpen ? `Open ${title}` : undefined}
          sx={(theme) => ({
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            height: 210,
            pt: 1.75,
            overflow: "hidden",
            borderRadius: `${theme.tokens.radius.lg - 1}px ${theme.tokens.radius.lg - 1}px 0 0`,
            borderBottom: 1,
            borderColor: "divider",
            bgcolor: "background.default",
            cursor: onOpen ? "pointer" : "default",
          })}
        >
          {thumbnail}
        </ButtonBase>
      )}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.875, p: 1.5, pt: 1.375 }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
          <Typography
            variant="body2"
            component="h3"
            sx={{ flex: 1, minWidth: 0, fontWeight: 600, lineHeight: 1.3, pt: 0.5, overflowWrap: "anywhere" }}
          >
            {title}
          </Typography>
          {actions}
          {menu}
        </Box>
        {meta && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", color: "text.secondary", typography: "caption" }}>
            {meta}
          </Box>
        )}
        {tags && tags.length > 0 && (
          <Box component="ul" aria-label="Tags" sx={{ display: "flex", gap: 0.625, flexWrap: "wrap", listStyle: "none", m: 0, p: 0 }}>
            {tags.map((tag) => (
              <Box
                component="li"
                key={tag}
                sx={{
                  typography: "caption",
                  fontWeight: 400,
                  px: 1,
                  py: 0.25,
                  borderRadius: "999px",
                  border: 1,
                  borderColor: "divider",
                  bgcolor: "background.alternate",
                  color: "text.secondary",
                }}
              >
                {tag}
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
