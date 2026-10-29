import type { Theme } from "@mui/material/styles";

/** The CV paper's template font (CV paper keeps a serif template face; Source Serif is not loaded). */
export const CV_SERIF = 'Georgia, "Times New Roman", serif';

/** How big the paper is drawn: mini in the hero scene, full in the sample session. */
export type CvPaperSize = "mini" | "full";

/** The type sizes and spacing of each paper size, in px. */
const SIZES: Record<CvPaperSize, { font: number; padding: string; name: number; heading: string }> = {
  mini: { font: 11.6, padding: "22px 22px 24px", name: 21, heading: "13px 0 6px" },
  full: { font: 12.5, padding: "28px 30px", name: 24, heading: "16px 0 7px" },
};

/**
 * A sample CV page: the paper colours, the template's serif, and its parts
 * (`.cv-name`, `.cv-title`, `.cv-contact`, section titles as `.cv-h` (divs, not headings), `.cv-role`
 * rows, paragraphs and bullets). The hero scene draws Maya Patel's CV on the
 * mini paper, the sample session on the full one.
 */
export const cvPaperSx = (theme: Theme, size: CvPaperSize = "mini") => {
  const { paper, radius, shadow, font } = theme.tokens;
  const rem = theme.typography.pxToRem;
  const sizes = SIZES[size];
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

/** The sample session's paper templates, in the order its switch lists them. */
export const CV_TEMPLATES = ["classic", "modern", "compact"] as const;

export type CvTemplate = (typeof CV_TEMPLATES)[number];

/**
 * How each template restyles the full paper (`cvPaperSx(theme, "full")`):
 * Classic centres the header; Modern sets the CV in the body face with a
 * display name and accent headings; Compact tightens the type and puts the
 * contact line beside the name (under it on a phone), over a rule.
 */
export const cvTemplateSx = (theme: Theme): Record<CvTemplate, object> => {
  const { paper, font } = theme.tokens;
  const rem = theme.typography.pxToRem;
  // A phone's paper is too narrow for the contact line beside the name.
  const phone = theme.breakpoints.down("sm");
  return {
    classic: { "& header": { textAlign: "center" } },
    modern: {
      fontFamily: font.body,
      fontSize: rem(12.2),
      "& .cv-name": { fontFamily: font.display, fontSize: rem(27), fontWeight: 650, lineHeight: 1.1, letterSpacing: "-0.03em" },
      "& .cv-title": { color: paper.accent, letterSpacing: "0.08em" },
      "& .cv-h": { border: 0, pb: 0, mt: "18px", color: paper.accent, letterSpacing: "0.1em" },
    },
    compact: {
      fontSize: rem(11.3),
      lineHeight: 1.42,
      p: "22px 24px",
      "& header": {
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        alignItems: "end",
        columnGap: "12px",
        pb: "8px",
        borderBottom: `2px solid ${paper.ink}`,
        [phone]: { display: "block" },
      },
      "& .cv-contact": { gridColumn: 2, gridRow: "1 / span 2", textAlign: "right", m: 0, [phone]: { textAlign: "left", mt: "6px" } },
      "& .cv-h": { m: "11px 0 5px", border: 0, pb: 0 },
    },
  };
};
