"use client";

import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "@mui/utils";
import { useUiStore } from "@/store/uiStore";
import { DEFAULT_THEME_ID, getThemesByCategory, getTint, type ThemeConfig } from "@/styles/themes";

const GROUPS = [
  { category: "dark", label: "Dark" },
  { category: "light", label: "Light" },
  { category: "accessible", label: "Accessible" },
] as const;

/** A theme's colours: its page grey, its main colour and the tint of it (shown on that grey). */
function Swatches({ config }: { config: ThemeConfig }) {
  const { background, primary } = config.palette;
  const tint = getTint(primary, config.metadata.mode).soft;
  const swatches = [
    { key: "background", color: background.default },
    { key: "main", color: primary.main },
    { key: "tint", color: background.default, image: `linear-gradient(${tint}, ${tint})` },
  ];
  return (
    <Box aria-hidden sx={{ display: "flex", gap: 0.75 }}>
      {swatches.map((swatch) => (
        <Box
          key={swatch.key}
          sx={{
            width: 22,
            height: 22,
            borderRadius: "50%",
            bgcolor: swatch.color,
            backgroundImage: swatch.image,
            border: 1,
            borderColor: "divider",
          }}
        />
      ))}
    </Box>
  );
}

/**
 * The Appearance setting: every theme in the registry as a small swatch card,
 * grouped dark, light and accessible. A card is a radio (one name across the
 * groups): arrow keys move the choice, and the theme applies at once.
 */
export default function ThemePicker() {
  const current = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {GROUPS.map((group) => (
        <Box
          key={group.category}
          role="radiogroup"
          aria-labelledby={`theme-group-${group.category}`}
          sx={{ display: "flex", flexDirection: "column", gap: 1 }}
        >
          <Typography
            id={`theme-group-${group.category}`}
            variant="caption"
            component="h3"
            sx={[{
              color: "text.secondary"
            }, (theme) => ({ fontFamily: theme.tokens.font.mono, letterSpacing: "0.1em", textTransform: "uppercase" })]}>
            {group.label}
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1 }}>
            {getThemesByCategory(group.category).map((config) => {
              const checked = config.id === current;
              return (
                <Box
                  key={config.id}
                  component="label"
                  sx={(theme) => ({
                    display: "flex",
                    flexDirection: "column",
                    gap: 1,
                    p: 1.5,
                    minWidth: 0,
                    cursor: "pointer",
                    borderRadius: `${theme.tokens.radius.md}px`,
                    border: 1,
                    borderColor: checked ? "primary.main" : "divider",
                    boxShadow: checked ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
                    bgcolor: checked ? theme.palette.primary.soft : "transparent",
                    transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                    "&:hover": { borderColor: checked ? "primary.main" : "text.secondary" },
                    "&:has(input:focus-visible)": {
                      outline: `2px solid ${theme.palette.primary.main}`,
                      outlineOffset: 2,
                    },
                  })}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={config.id}
                    checked={checked}
                    onChange={() => setTheme(config.id)}
                    style={visuallyHidden}
                  />
                  <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>
                      {config.metadata.name}
                    </Typography>
                    {config.id === DEFAULT_THEME_ID && (
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        Default
                      </Typography>
                    )}
                  </Box>
                  <Swatches config={config} />
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
