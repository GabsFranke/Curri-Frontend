import type { Theme } from "@mui/material/styles";

/** The CV paper's template font (CV paper keeps a serif template face; Source Serif is not loaded). */
export const CV_SERIF = 'Georgia, "Times New Roman", serif';

/** The type sizes and spacing of the paper, in px. */
const SIZES = { font: 11.6, padding: "22px 22px 24px", name: 21, heading: "13px 0 6px" };

/**
 * A sample CV page: the paper colours, the template's serif, and its parts
 * (`.cv-name`, `.cv-title`, `.cv-contact`, section titles as `.cv-h` (divs, not headings), `.cv-role`
 * rows, paragraphs and bullets). The hero scene draws Maya Patel's CV on it.
 */
export const cvPaperSx = (theme: Theme) => {
  const { paper, radius, shadow, font } = theme.tokens;
  const rem = theme.typography.pxToRem;
  const sizes = SIZES;
  return {
    bgcolor: paper.bg,
    color: paper.ink,
    borderRadius: `${radius.sm}px`,
    boxShadow: shadow.lg,
    border: `1px solid ${paper.line}`,
    fontFamily: CV_SERIF,
    fontSize: rem(sizes.font),
    lineHeight: 1.5,
    p: sizes.padding,
    "& .cv-name": { fontSize: rem(sizes.name), fontWeight: 600, letterSpacing: "-0.01em", lineHeight: 1.15 },
    "& .cv-title": {
      fontFamily: font.body,
      fontWeight: 500,
      fontSize: rem(10.5),
      lineHeight: 1.4,
      letterSpacing: "0.15em",
      textTransform: "uppercase",
      color: paper.muted,
      mt: "3px",
    },
    "& .cv-contact": { fontFamily: font.body, fontSize: rem(11), lineHeight: 1.4, color: paper.muted, mt: "6px" },
    "& .cv-h": {
      fontFamily: font.body,
      fontWeight: 600,
      fontSize: rem(10),
      lineHeight: 1,
      letterSpacing: "0.15em",
      textTransform: "uppercase",
      m: sizes.heading,
      pb: "5px",
      borderBottom: `1px solid ${paper.line}`,
      color: paper.ink,
    },
    "& p": { m: 0 },
    "& ul": { m: "4px 0 8px", pl: "16px" },
    "& li": { my: "2px" },
    "& .cv-role": {
      display: "flex",
      justifyContent: "space-between",
      gap: "12px",
      fontSize: rem(12),
      mt: "6px",
      "& span": { fontFamily: font.body, fontSize: rem(11), lineHeight: 1.6, color: paper.muted, whiteSpace: "nowrap" },
    },
  } as const;
};
