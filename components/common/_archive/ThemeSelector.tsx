"use client";

import React, { useState, useRef } from "react";
import {
  IconButton,
  MenuItem,
  ListItemText,
  Box,
  Typography,
  Divider,
  Collapse,
  Paper,
  Popper,
  ClickAwayListener,
  MenuList,
} from "@mui/material";
import {
  Palette as PaletteIcon,
  Check as CheckIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
import { useUiStore } from "@/store/uiStore";
import { getThemesByCategory, getTint, type ThemeVariant } from "@/styles/theme";
import { SxProps, Theme } from "@mui/material/styles";

interface ThemeSelectorProps {
  sx?: SxProps<Theme>;
}

type ThemeCategory = "light" | "dark" | "accessible";

interface CategoryConfig {
  id: ThemeCategory;
  label: string;
}

const CATEGORIES: CategoryConfig[] = [
  { id: "light", label: "Light themes" },
  { id: "dark", label: "Dark themes" },
  { id: "accessible", label: "Accessible themes" },
];

/** A theme's page background, main colour and tint (the tint shown on that background). */
const ColorPalette: React.FC<{
  background: string;
  primary: string;
  tint: string;
}> = ({ background, primary, tint }) => (
  <Box sx={{ display: "flex", position: "relative", width: 52, height: 20 }}>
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

const ThemeCategorySection: React.FC<{
  category: CategoryConfig;
  isExpanded: boolean;
  currentTheme: ThemeVariant;
  onToggle: () => void;
  onThemeSelect: (theme: ThemeVariant) => void;
}> = ({ category, isExpanded, currentTheme, onToggle, onThemeSelect }) => {
  const themes = getThemesByCategory(category.id);

  return (
    <>
      <MenuItem
        onClick={onToggle}
        sx={{
          py: 0.75,
          px: 1.5,
          justifyContent: "space-between",
          "&:hover": { backgroundColor: "action.hover" },
        }}
      >
        <Typography
          variant="caption"
          color="text.secondary"
          sx={(theme) => ({ fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })}
        >
          {category.label}
        </Typography>
        <ExpandMoreIcon
          fontSize="small"
          sx={{
            transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)",
            transition: (theme) => `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
          }}
        />
      </MenuItem>
      <Collapse in={isExpanded}>
        {themes.map((themeConfig) => (
          <MenuItem
            key={themeConfig.id}
            onClick={() => onThemeSelect(themeConfig.id)}
            selected={currentTheme === themeConfig.id}
            sx={{
              py: 0.75,
              minHeight: 40,
              justifyContent: "space-between",
              pl: 3,
            }}
          >
            <ListItemText
              primary={themeConfig.metadata.name}
              slotProps={{
                primary: {
                  variant: "body2",
                  fontWeight: 500,
                },
              }}
              sx={{ mr: 2 }}
            />
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <ColorPalette
                background={themeConfig.palette.background.default}
                primary={themeConfig.palette.primary.main}
                tint={getTint(themeConfig.palette.primary, themeConfig.metadata.mode).soft}
              />
              {currentTheme === themeConfig.id && (
                <CheckIcon fontSize="small" color="primary" />
              )}
            </Box>
          </MenuItem>
        ))}
      </Collapse>
    </>
  );
};

const ThemeSelector: React.FC<ThemeSelectorProps> = ({ sx }) => {
  const { theme: currentTheme, setTheme } = useUiStore();
  const [open, setOpen] = useState(false);
  const [expandedCategory, setExpandedCategory] =
    useState<ThemeCategory | null>("light");
  const anchorRef = useRef<HTMLButtonElement>(null);

  const handleClose = (event: Event | React.SyntheticEvent) => {
    if (
      anchorRef.current &&
      anchorRef.current.contains(event.target as HTMLElement)
    ) {
      return;
    }
    setOpen(false);
  };

  const handleThemeSelect = (theme: ThemeVariant) => {
    setTheme(theme);
  };

  return (
    <>
      <IconButton
        ref={anchorRef}
        sx={sx}
        onClick={() => setOpen((prev) => !prev)}
        color="inherit"
        aria-label="select theme"
        aria-controls={open ? "theme-menu" : undefined}
        aria-haspopup="true"
        aria-expanded={open ? "true" : undefined}
      >
        <PaletteIcon />
      </IconButton>

      <Popper
        open={open}
        anchorEl={(() => (open ? anchorRef.current : null))()}
        placement="bottom-end"
        modifiers={[
          {
            name: "flip",
            enabled: true,
            options: {
              fallbackPlacements: ["bottom-start", "top-end", "top-start"],
            },
          },
          {
            name: "preventOverflow",
            enabled: true,
            options: {
              boundary: "viewport",
              padding: 8,
            },
          },
          { name: "offset", options: { offset: [0, 8] } },
        ]}
        sx={{ zIndex: 1300 }}
      >
        <Paper
          sx={(theme) => ({
            width: 280,
            overflow: "auto",
            mt: 0.5,
            display: "flex",
            flexDirection: "column",
            borderRadius: `${theme.tokens.radius.lg}px`,
            border: 1,
            borderColor: "divider",
            boxShadow: theme.tokens.shadow.md,
          })}
        >
          <ClickAwayListener onClickAway={handleClose}>
            <MenuList
              id="theme-menu"
              sx={{ py: 0.5, flex: 1, overflow: "auto" }}
            >
              {CATEGORIES.flatMap((category, index) => [
                ...(index > 0
                  ? [
                      <Divider
                        key={`divider-${category.id}`}
                        sx={{ my: 0.5 }}
                      />,
                    ]
                  : []),
                <ThemeCategorySection
                  key={category.id}
                  category={category}
                  isExpanded={expandedCategory === category.id}
                  currentTheme={currentTheme}
                  onToggle={() =>
                    setExpandedCategory((prev) =>
                      prev === category.id ? null : category.id
                    )
                  }
                  onThemeSelect={handleThemeSelect}
                />,
              ])}
            </MenuList>
          </ClickAwayListener>
        </Paper>
      </Popper>
    </>
  );
};

export default ThemeSelector;
