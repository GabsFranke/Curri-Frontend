"use client";

import React from "react";
import Box from "@mui/material/Box";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { useTranslations } from "next-intl";
import { getThemeConfig, getThemesByCategory, getTint, type ThemeVariant } from "@/styles/theme";

export type ThemeCategory = "light" | "dark" | "accessible";

const CATEGORIES: { id: ThemeCategory }[] = [{ id: "light" }, { id: "dark" }, { id: "accessible" }];

/** The group a theme is listed under (the one to open first). */
export const categoryOf = (theme: ThemeVariant): ThemeCategory | null =>
  CATEGORIES.find((category) => getThemesByCategory(category.id).some((config) => config.id === theme))?.id ?? null;

/** A theme's display name (the id itself if the registry does not know it). */
export const themeName = (theme: ThemeVariant): string => getThemeConfig(theme)?.metadata.name ?? theme;

/** A theme's page background, main colour and tint (the tint shown on that background). */
function ColorPalette({ background, primary, tint }: { background: string; primary: string; tint: string }) {
  return (
    <Box aria-hidden="true" sx={{ display: "flex", position: "relative", width: 52, height: 20, flexShrink: 0 }}>
      {[
        { color: background, left: 0, zIndex: 3 },
        { color: primary, left: 12, zIndex: 2 },
        { color: background, image: `linear-gradient(${tint}, ${tint})`, left: 24, zIndex: 1 },
      ].map((circle, idx) => (
        <Box
          key={idx}
          sx={{
            width: 20,
            height: 20,
            borderRadius: "50%",
            backgroundColor: circle.color,
            backgroundImage: circle.image,
            border: 2,
            borderColor: "background.paper",
            position: "absolute",
            left: circle.left,
            zIndex: circle.zIndex,
          }}
        />
      ))}
    </Box>
  );
}

const ROW_HEIGHT = 36;

const rowSx = (theme: Theme) => ({
  minHeight: ROW_HEIGHT,
  mx: 0.75,
  px: 1.25,
  gap: 1.25,
  borderRadius: `${theme.tokens.radius.sm}px`,
});

/**
 * The theme choices as menu items: a heading per group (it opens and closes
 * its themes), then each theme as a radio item with its swatch. Returned as a
 * keyed array, not a component, so a Menu sees every item as its own child
 * and the arrow keys reach them.
 *
 * Every theme stays mounted and slides itself open or shut (its own height and
 * opacity), as a wrapper around a group would hide its items from the arrow
 * keys. A closed theme is inert and aria-hidden (not focusable, not announced)
 * and aria-disabled (the Menu skips it). It is not `disabled`, which would move
 * the Menu's focus off a selected theme whose group closes.
 */
export function themeMenuItems({
  currentTheme,
  expanded,
  onToggle,
  onSelect,
  t,
}: {
  currentTheme: ThemeVariant;
  expanded: ThemeCategory | null;
  onToggle: (category: ThemeCategory) => void;
  onSelect: (theme: ThemeVariant) => void;
  /** The "common" translator, for the group names. */
  t: ReturnType<typeof useTranslations<"common">>;
}): React.ReactElement[] {
  return CATEGORIES.flatMap((category) => {
    const isExpanded = expanded === category.id;
    const heading = (
      <MenuItem
        key={`group-${category.id}`}
        onClick={() => onToggle(category.id)}
        aria-expanded={isExpanded}
        sx={(theme) => ({ ...rowSx(theme), justifyContent: "space-between" })}
      >
        <Typography variant="eyebrow" sx={{ color: "text.secondary" }}>
          {t(`theme.groups.${category.id}`)}
        </Typography>
        <ExpandMoreIcon
          fontSize="small"
          sx={(theme) => ({
            color: "text.secondary",
            transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
            transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
          })}
        />
      </MenuItem>
    );
    return [
      heading,
      ...getThemesByCategory(category.id).map((config) => {
        const selected = currentTheme === config.id;
        return (
          <MenuItem
            key={`theme-${config.id}`}
            role="menuitemradio"
            aria-checked={selected}
            aria-hidden={!isExpanded}
            aria-disabled={!isExpanded}
            inert={!isExpanded}
            selected={selected}
            // MUI 9 no longer moves focus to a changed child list: when the menu turns into the themes, this is what lands focus on the current one.
            autoFocus={selected}
            onClick={() => onSelect(config.id)}
            sx={(theme) => {
              const { slow, easing } = theme.tokens.motion;
              const height = isExpanded ? ROW_HEIGHT : 0;
              return {
                ...rowSx(theme),
                pl: 2.5,
                py: 0,
                typography: "body2",
                justifyContent: "space-between",
                height,
                minHeight: height,
                overflow: "hidden",
                transition: `height ${slow}ms ${easing}, min-height ${slow}ms ${easing}, opacity ${slow}ms ${easing}, background-color ${theme.tokens.motion.fast}ms`,
                opacity: isExpanded ? 1 : 0,
                // The content keeps its full row height, so the row's height clips it from the bottom instead of squeezing it.
                "& > *": { alignSelf: "flex-start", display: "flex", alignItems: "center", height: ROW_HEIGHT, my: 0 },
                "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              };
            }}
          >
            <ListItemText primary={config.metadata.name} slotProps={{ primary: { variant: "body2", sx: { fontWeight: 500 } } }} />
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <ColorPalette
                background={config.palette.background.default}
                primary={config.palette.primary.main}
                tint={getTint(config.palette.primary, config.metadata.mode).soft}
              />
              <CheckIcon fontSize="small" color="primary" sx={{ visibility: selected ? "visible" : "hidden" }} />
            </Box>
          </MenuItem>
        );
      }),
    ];
  });
}
