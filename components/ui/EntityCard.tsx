"use client";

import { useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from "react";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Checkbox from "@mui/material/Checkbox";
import Link from "@mui/material/Link";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import { useTranslations } from "next-intl";

/** The height of a card's preview area, by `thumbnailSize`. */
export const ENTITY_THUMBNAIL_AREA_HEIGHT = { small: 210, medium: 322 } as const;

export interface EntityCardProps {
  title: string;
  /** The preview on top (a CV's first page, a template). */
  thumbnail?: ReactNode;
  /** How tall the preview's area is: `small` (the default) or `medium`, for a gallery where the preview is the point (templates). */
  thumbnailSize?: keyof typeof ENTITY_THUMBNAIL_AREA_HEIGHT;
  /** Opens the entity, from the thumbnail or the title (the click's modifier keys let a collection select instead). */
  onOpen?: (event: MouseEvent<HTMLElement>) => void;
  /** Where the entity opens: the thumbnail and the title become links (a new tab, a copied address). */
  href?: string;
  /** One row under the title: status, date, counts. */
  meta?: ReactNode;
  tags?: string[];
  /** Tags shown before "+N", whose tooltip lists the rest; every tag without it. */
  maxTags?: number;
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

/** Keyboard focus on an open target: the 2px accent ring, drawn inside so the card never clips it. */
const focusRingSx = { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" } as const;

const tagSx = (theme: Theme) => ({
  typography: "caption",
  fontWeight: 400,
  px: 1,
  py: 0.25,
  borderRadius: `${theme.tokens.radius.pill}px`,
  border: 1,
  borderColor: "divider",
  bgcolor: "background.alternate",
  color: "text.secondary",
});

// Sizes are px strings: a bare 1 in sx is 100%.
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

/** The title's two lines at most: a longer one ends in an ellipsis, and its tooltip has it whole. */
const clampSx = {
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
} as const;

/** A card in a collection: thumbnail, title (two lines at most) with its actions and menu, a meta row, and tags. */
export default function EntityCard({
  title,
  thumbnail,
  thumbnailSize = "small",
  onOpen,
  href,
  meta,
  tags,
  maxTags,
  actions,
  menu,
  selected,
  onSelectedChange,
}: EntityCardProps) {
  const t = useTranslations("common");
  const selectable = selected !== undefined;
  const opens = Boolean(onOpen || href);
  // A link when the card has an address; a button otherwise.
  const thumbnailTarget = href ? { component: LocaleLink, href } : { component: "div" as const };
  const titleTarget = href ? { component: LocaleLink, href } : { component: "button" as const, type: "button" as const };
  const shownTags = maxTags === undefined ? (tags ?? []) : (tags ?? []).slice(0, maxTags);
  const hiddenTags = maxTags === undefined ? [] : (tags ?? []).slice(maxTags);
  // The full title shows in a tooltip only when the clamp cut it.
  const titleRef = useRef<HTMLSpanElement>(null);
  const [titleTipOpen, setTitleTipOpen] = useState(false);
  const openTitleTip = () => {
    const element = titleRef.current;
    setTitleTipOpen(Boolean(element && element.scrollHeight > element.clientHeight + 1));
  };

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
          slotProps={{
            input: { "aria-label": t("ui.entityCard.select", { title }) }
          }}
        />
      )}
      {thumbnail && (
        <ButtonBase
          {...thumbnailTarget}
          onClick={onOpen}
          disabled={!opens}
          aria-label={opens ? t("ui.entityCard.open", { title }) : undefined}
          sx={(theme) => ({
            display: "flex",
            justifyContent: "center",
            alignItems: "flex-start",
            height: ENTITY_THUMBNAIL_AREA_HEIGHT[thumbnailSize],
            pt: 1.75,
            overflow: "hidden",
            borderRadius: `${theme.tokens.radius.lg - 1}px ${theme.tokens.radius.lg - 1}px 0 0`,
            borderBottom: 1,
            borderColor: "divider",
            bgcolor: "background.default",
            cursor: opens ? "pointer" : "default",
            // ButtonBase removes the outline: keyboard focus shows the ring instead.
            "&.Mui-focusVisible": focusRingSx,
          })}
        >
          {thumbnail}
        </ButtonBase>
      )}
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.875, p: 1.5, pt: 1.375 }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
          <Tooltip
            // A node, not the string: MUI copies a string title onto the heading as a native
            // tooltip, which would show on titles the clamp didn't cut.
            title={<>{title}</>}
            open={titleTipOpen}
            onOpen={openTitleTip}
            onClose={() => setTitleTipOpen(false)}
            describeChild
            placement="top-start"
          >
            <Typography
              variant="body2"
              component="h3"
              sx={{ flex: 1, minWidth: 0, fontWeight: 600, lineHeight: 1.3, pt: 0.5, overflowWrap: "anywhere" }}
            >
              {opens ? (
                <Link
                  {...titleTarget}
                  underline="hover"
                  onClick={onOpen}
                  sx={(theme) => ({
                    display: "block",
                    color: "inherit",
                    font: "inherit",
                    textAlign: "left",
                    borderRadius: `${theme.tokens.radius.sm}px`,
                    "&:focus-visible": { ...focusRingSx, outlineOffset: "2px" },
                  })}
                >
                  <Box component="span" ref={titleRef} sx={clampSx}>
                    {title}
                  </Box>
                </Link>
              ) : (
                <Box component="span" ref={titleRef} sx={clampSx}>
                  {title}
                </Box>
              )}
            </Typography>
          </Tooltip>
          {actions}
          {menu}
        </Box>
        {meta && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", color: "text.secondary", typography: "caption" }}>
            {meta}
          </Box>
        )}
        {(shownTags.length > 0 || hiddenTags.length > 0) && (
          <Box component="ul" aria-label={t("ui.entityCard.tags")} sx={{ display: "flex", gap: 0.625, flexWrap: "wrap", listStyle: "none", m: 0, p: 0 }}>
            {shownTags.map((tag, index) => (
              // A tag can repeat another one's text (a seniority and a tag both "Senior").
              <Box component="li" key={`${index}:${tag}`} sx={tagSx}>
                {tag}
              </Box>
            ))}
            {hiddenTags.length > 0 && (
              <Tooltip title={hiddenTags.join(", ")} describeChild>
                <Box
                  component="li"
                  tabIndex={0}
                  sx={(theme) => ({ ...tagSx(theme), "&:focus-visible": { ...focusRingSx, outlineOffset: "2px" } })}
                >
                  {`+${hiddenTags.length}`}
                  <Box component="span" sx={visuallyHidden}>
                    {` ${t("ui.entityCard.moreTags", { count: hiddenTags.length })}`}
                  </Box>
                </Box>
              </Tooltip>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
}
