"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";

/*
 * Static product visuals for the feature pages' heroes, drawn from the app's
 * own pieces (a tailored line as tracked changes, a profile filled from a PDF,
 * one CV in three templates). Sample data, no motion.
 */

const monoCaption = (theme: Theme) => ({ fontFamily: theme.tokens.font.mono, lineHeight: 1.3 });

/** The panel every visual sits in. */
function Frame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      role="img"
      aria-label={label}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 2,
        minHeight: 300,
        p: 3,
        bgcolor: "background.paper",
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: `${theme.tokens.radius.lg}px`,
        boxShadow: theme.tokens.shadow.lg,
        overflow: "hidden",
      })}
    >
      {children}
    </Box>
  );
}

function Tag({ children }: { children: ReactNode }) {
  return (
    <Typography
      variant="caption"
      component="span"
      sx={(theme) => ({
        ...monoCaption(theme),
        fontWeight: 500,
        px: "7px",
        py: "3px",
        borderRadius: `${theme.tokens.radius.sm}px`,
        border: `1px solid ${theme.palette.divider}`,
        color: "text.primary",
      })}
    >
      {children}
    </Typography>
  );
}

const delSx = (theme: Theme) => ({
  color: theme.palette.error.text,
  bgcolor: theme.palette.error.soft,
  textDecorationThickness: "1px",
  borderRadius: "3px",
  px: "2px",
});

const insSx = (theme: Theme) => ({
  textDecoration: "none",
  color: "text.primary",
  bgcolor: theme.palette.primary.soft,
  boxShadow: `inset 0 -1px 0 ${theme.palette.primary.line}`,
  borderRadius: "3px",
  px: "2px",
});

type DiffPart = { keep: string } | { del: string } | { ins: string };

const DIFF: DiffPart[] = [
  { keep: "Built " },
  { del: "pages for the clinic website" },
  { ins: "patient booking screens" },
  { keep: " in React" },
  { del: " and fixed accessibility issues" },
  { ins: ", bringing every form to WCAG 2.1 AA" },
  { keep: "." },
];

/** A CV line tailored to a posting, shown as tracked changes. */
export function DiffVisual() {
  return (
    <Frame label="A CV line tailored to a job posting, with removed words struck out and added words highlighted">
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
        <Typography variant="caption" color="text.secondary" sx={monoCaption}>
          Experience · Junior Frontend Developer
        </Typography>
        <Box sx={{ display: "flex", gap: 1.5 }}>
          <Typography variant="caption" color="text.secondary">
            <Box component="del" sx={delSx}>
              Removed
            </Box>
          </Typography>
          <Typography variant="caption" color="text.secondary">
            <Box component="ins" sx={insSx}>
              Added
            </Box>
          </Typography>
        </Box>
      </Box>
      <Typography variant="h5" component="p" sx={{ fontWeight: 400, lineHeight: 1.6 }}>
        {DIFF.map((part, index) =>
          "keep" in part ? (
            part.keep
          ) : "del" in part ? (
            <Box component="del" key={index} sx={delSx}>
              {part.del}
            </Box>
          ) : (
            <Box component="ins" key={index} sx={insSx}>
              {part.ins}
            </Box>
          )
        )}
      </Typography>
      <Box
        sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center", pt: 2, borderTop: 1, borderColor: "divider" }}
      >
        <Typography variant="caption" color="text.secondary">
          Matched
        </Typography>
        <Tag>WCAG 2.1 AA</Tag>
        <Tag>React</Tag>
        <Typography variant="caption" color="text.secondary">
          for Bloom Health Tech
        </Typography>
      </Box>
    </Frame>
  );
}

const IMPORT_FIELDS = [
  { label: "Name", value: "Maya Patel" },
  { label: "Headline", value: "Junior Frontend Developer" },
  { label: "Location", value: "Brooklyn, NY" },
];

const IMPORT_SKILLS = ["React", "TypeScript", "Accessibility", "Jest", "Figma"];

/** A PDF CV and the profile fields Curri filled from it. */
export function ImportVisual() {
  return (
    <Frame label="A PDF CV and the profile fields Curri filled from it">
      <Box
        sx={(theme) => ({
          display: "flex",
          alignItems: "center",
          gap: 1.25,
          p: 1.25,
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: `${theme.tokens.radius.md}px`,
          bgcolor: "background.alternate",
        })}
      >
        <DescriptionOutlinedIcon sx={{ color: "primary.text" }} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
            Maya_Patel_CV.pdf
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={monoCaption}>
            143.7 KB
          </Typography>
        </Box>
      </Box>
      <Box component="dl" sx={{ m: 0, mt: 2, display: "grid", gap: 1 }}>
        {IMPORT_FIELDS.map((field) => (
          <Box
            key={field.label}
            sx={{ display: "grid", gridTemplateColumns: "76px minmax(0, 1fr)", gap: 1.25, alignItems: "center" }}
          >
            <Typography component="dt" variant="caption" color="text.secondary">
              {field.label}
            </Typography>
            <Typography
              component="dd"
              variant="body2"
              noWrap
              sx={(theme) => ({
                m: 0,
                px: 1,
                py: 0.5,
                borderRadius: `${theme.tokens.radius.sm}px`,
                bgcolor: "background.default",
                border: `1px solid ${theme.palette.divider}`,
              })}
            >
              {field.value}
            </Typography>
          </Box>
        ))}
        <Box sx={{ display: "grid", gridTemplateColumns: "76px minmax(0, 1fr)", gap: 1.25, alignItems: "start" }}>
          <Typography component="dt" variant="caption" color="text.secondary" sx={{ pt: 0.5 }}>
            Skills
          </Typography>
          <Box component="dd" sx={{ m: 0, display: "flex", flexWrap: "wrap", gap: 0.5 }}>
            {IMPORT_SKILLS.map((skill) => (
              <Typography
                key={skill}
                variant="caption"
                component="span"
                sx={(theme) => ({
                  px: "7px",
                  py: "2px",
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  bgcolor: "primary.soft",
                  border: `1px solid ${theme.palette.primary.line}`,
                  color: "text.primary",
                })}
              >
                {skill}
              </Typography>
            ))}
          </Box>
        </Box>
      </Box>
      <Typography variant="caption" component="p" color="text.secondary" sx={(theme) => ({ ...monoCaption(theme), mt: 2.5 })}>
        Found 12 skills, 2 roles and 2 schools
      </Typography>
    </Frame>
  );
}

type TemplateLook = "classic" | "modern" | "compact";

const TEMPLATES: { look: TemplateLook; name: string }[] = [
  { look: "classic", name: "Classic" },
  { look: "modern", name: "Modern" },
  { look: "compact", name: "Compact" },
];

/** A few grey text lines on CV paper. */
function PaperLines({ widths }: { widths: string[] }) {
  return (
    <Box sx={{ display: "grid", gap: "5px", mt: 0.75 }}>
      {widths.map((width, index) => (
        <Box key={index} sx={(theme) => ({ height: 4, width, borderRadius: "2px", bgcolor: theme.tokens.paper.line })} />
      ))}
    </Box>
  );
}

function MiniCv({ look }: { look: TemplateLook }) {
  const heading = (
    <Typography
      variant="caption"
      component="p"
      sx={(theme) => ({
        mt: 1.5,
        fontWeight: 600,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        lineHeight: 1.2,
        color: look === "modern" ? theme.tokens.paper.accent : theme.tokens.paper.ink,
        borderBottom: look === "classic" ? `1px solid ${theme.tokens.paper.line}` : "none",
        pb: look === "classic" ? 0.5 : 0,
      })}
    >
      Experience
    </Typography>
  );
  return (
    <Box
      sx={(theme) => ({
        aspectRatio: "1 / 1.414",
        p: 1.5,
        bgcolor: theme.tokens.paper.bg,
        color: theme.tokens.paper.ink,
        border: `1px solid ${theme.tokens.paper.line}`,
        borderRadius: "4px",
        overflow: "hidden",
        textAlign: look === "classic" ? "center" : "left",
      })}
    >
      <Box
        sx={(theme) => ({
          ...(look === "compact" && { pb: 0.75, borderBottom: `2px solid ${theme.tokens.paper.ink}` }),
        })}
      >
        <Typography
          variant="subtitle2"
          component="p"
          sx={(theme) => ({
            lineHeight: 1.15,
            fontFamily: look === "modern" ? theme.tokens.font.display : theme.tokens.font.body,
          })}
        >
          Maya Patel
        </Typography>
        <Typography
          variant="caption"
          component="p"
          noWrap
          sx={(theme) => ({ lineHeight: 1.3, color: look === "modern" ? theme.tokens.paper.accent : theme.tokens.paper.muted })}
        >
          Frontend Developer
        </Typography>
      </Box>
      {heading}
      <PaperLines widths={["100%", "86%", "92%", "64%"]} />
      {look !== "compact" && (
        <>
          {heading}
          <PaperLines widths={["94%", "72%"]} />
        </>
      )}
      {look === "compact" && <PaperLines widths={["90%", "100%", "78%", "96%", "58%"]} />}
    </Box>
  );
}

/** The same CV in three templates, the middle one chosen. */
export function TemplatesVisual() {
  return (
    <Frame label="The same CV shown in three templates: Classic, Modern and Compact">
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1.5, alignItems: "end" }}>
        {TEMPLATES.map((template) => {
          const chosen = template.look === "modern";
          return (
            <Box key={template.look} sx={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
              <Box
                sx={(theme) => ({
                  borderRadius: "6px",
                  outline: chosen ? `2px solid ${theme.palette.primary.main}` : "none",
                  outlineOffset: 3,
                  transform: chosen ? "translateY(-8px)" : "none",
                })}
              >
                <MiniCv look={template.look} />
              </Box>
              <Typography
                variant="caption"
                align="center"
                sx={(theme) => ({ ...monoCaption(theme), color: chosen ? "primary.text" : "text.secondary" })}
              >
                {template.name}
              </Typography>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center", mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
        <Typography variant="caption" color="text.secondary">
          Design
        </Typography>
        <Tag>Font: Bricolage</Tag>
        <Tag>Accent: amber</Tag>
        <Tag>Margins: 18mm</Tag>
      </Box>
    </Frame>
  );
}
