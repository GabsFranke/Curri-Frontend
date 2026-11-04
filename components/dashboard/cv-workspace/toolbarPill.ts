import type { MouseEvent } from "react";
import { alpha, type Theme } from "@mui/material/styles";

/** A button of the ink pill: white text, a faint white fill on hover and a white focus ring. */
export const pillButtonSx = (theme: Theme) => ({
  typography: "caption",
  fontWeight: 600,
  lineHeight: 1.2,
  px: 1,
  py: 0.625,
  minWidth: 0,
  gap: 0.25,
  borderRadius: `${theme.tokens.radius.sm}px`,
  color: "common.white",
  whiteSpace: "nowrap",
  transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "& .MuiButton-startIcon": { mr: 0.5, ml: 0, "& svg": { fontSize: theme.typography.pxToRem(13) } },
  "&:hover": { bgcolor: alpha(theme.palette.common.white, 0.12) },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.common.white}`, outlineOffset: -2 },
});

/** The question of a two-step confirm in the pill ("Delete this entry?"), muted white. */
export const pillQuestionSx = (theme: Theme) => ({
  px: 1,
  color: alpha(theme.palette.common.white, 0.72),
  typography: "caption",
});

/** The destructive button of that confirm: the pill button in the error tint. */
export const pillDangerButtonSx = (theme: Theme) => ({ ...pillButtonSx(theme), color: "error.light" });

/** Opens over the element when there is room for it, under it otherwise. */
const opensAbove = (theme: Theme, top: number) => top > parseFloat(theme.spacing(6));

/**
 * The dark ink pill of the toolbars over the CV page (the line toolbar, the
 * photo toolbar), the same in every theme. `top` and `left` are px from the
 * canvas's top left, where the element starts.
 */
export const pillSx = (theme: Theme, top: number, left: number) => ({
  position: "absolute",
  top: Math.max(0, top),
  left: `max(${theme.spacing(0.5)}, ${left}px)`,
  transform: opensAbove(theme, top) ? `translateY(calc(-100% - ${theme.spacing(0.75)}))` : "none",
  zIndex: theme.zIndex.speedDial,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: 0.25,
  p: 0.375,
  maxWidth: `calc(100% - ${theme.spacing(1)})`,
  borderRadius: `${theme.tokens.radius.md}px`,
  bgcolor: theme.tokens.paper.ink,
  color: "common.white",
  // A thin light edge keeps the pill apart from a dark part of a template.
  border: 1,
  borderColor: alpha(theme.palette.common.white, 0.2),
  boxShadow: theme.tokens.shadow.lg,
  animation: `curri-line-toolbar-in ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
  "@keyframes curri-line-toolbar-in": {
    from: {
      opacity: 0,
      transform: opensAbove(theme, top)
        ? `translateY(calc(-100% - ${theme.spacing(0.25)}))`
        : `translateY(${theme.spacing(0.25)})`,
    },
  },
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});

/** Keeps the focus where it is (the page's line stays in edit mode) when a button is pressed. */
export const keepFocus = (event: MouseEvent) => event.preventDefault();
