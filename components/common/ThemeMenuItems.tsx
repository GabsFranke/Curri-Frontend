"use client";

import React from "react";
import Box from "@mui/material/Box";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { getThemeConfig, getThemesByCategory, getTint, type ThemeVariant } from "@/styles/theme";

export type ThemeCategory = "light" | "dark" | "accessible";

const CATEGORIES: { id: ThemeCategory; label: string }[] = [
  { id: "light", label: "Light themes" },
  { id: "dark", label: "Dark themes" },
  { id: "accessible", label: "Accessible themes" },
];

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

const rowSx = (theme: Theme) => ({
  minHeight: 36,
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
 */
export function themeMenuItems({
  currentTheme,
  expanded,
  onToggle,
  onSelect,
}: {
  currentTheme: ThemeVariant;
  expanded: ThemeCategory | null;
  onToggle: (category: ThemeCategory) => void;
  onSelect: (theme: ThemeVariant) => void;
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
        <Typography variant="eyebrow" color="text.secondary">
          {category.label}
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
    if (!isExpanded) return [heading];
    return [
      heading,
      ...getThemesByCategory(category.id).map((config) => {
        const selected = currentTheme === config.id;
        return (
          <MenuItem
            key={`theme-${config.id}`}
            role="menuitemradio"
            aria-checked={selected}
            selected={selected}
            onClick={() => onSelect(config.id)}
            sx={(theme) => ({ ...rowSx(theme), pl: 2.5, typography: "body2", justifyContent: "space-between" })}
          >
            <ListItemText primary={config.metadata.name} slotProps={{ primary: { variant: "body2", fontWeight: 500 } }} />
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
