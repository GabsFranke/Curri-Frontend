"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Theme } from "@mui/material/styles";
import TemplateSheet from "@/components/dashboard/templates/gallery/TemplateSheet";
import type { PublicTemplate } from "./types";

/*
 * The templates page's hero visual: one CV in three templates.
 * The other feature pages headline with the home page's step widgets.
 * Sample data, no motion.
 */

const monoCaption = (theme: Theme) => ({ fontFamily: theme.tokens.font.mono, lineHeight: 1.3 });

/** The panel the visual sits in; the feature page gives it the hero visuals' height and shadow. */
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
        p: 3,
        bgcolor: "background.paper",
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: `${theme.tokens.radius.lg}px`,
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

type TemplateLook = "classic" | "modern" | "compact";

const LOOKS: TemplateLook[] = ["classic", "modern", "compact"];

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
  const t = useTranslations("pages");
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
      {t("features.visuals.templates.experience")}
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
        borderRadius: `${theme.tokens.radius.sm}px`,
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
          {t("features.visuals.templates.personName")}
        </Typography>
        <Typography
          variant="caption"
          component="p"
          noWrap
          sx={(theme) => ({ lineHeight: 1.3, color: look === "modern" ? theme.tokens.paper.accent : theme.tokens.paper.muted })}
        >
          {t("features.visuals.templates.personRole")}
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
  const t = useTranslations("pages");
  return (
    <Frame label={t("features.visuals.templates.label")}>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1.5, alignItems: "end" }}>
        {LOOKS.map((look) => {
          const chosen = look === "modern";
          return (
            <Box key={look} sx={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
              <Box
                sx={(theme) => ({
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  outline: chosen ? `2px solid ${theme.palette.primary.main}` : "none",
                  outlineOffset: 3,
                  transform: chosen ? "translateY(-8px)" : "none",
                })}
              >
                <MiniCv look={look} />
              </Box>
              <Typography
                variant="caption"
                align="center"
                sx={(theme) => ({ ...monoCaption(theme), color: chosen ? "primary.text" : "text.secondary" })}
              >
                {t(`features.visuals.templates.${look}`)}
              </Typography>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, alignItems: "center", mt: 2, pt: 2, borderTop: 1, borderColor: "divider" }}>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {t("features.visuals.templates.design")}
        </Typography>
        <Tag>{t("features.visuals.templates.tagFont")}</Tag>
        <Tag>{t("features.visuals.templates.tagAccent")}</Tag>
        <Tag>{t("features.visuals.templates.tagMargins")}</Tag>
      </Box>
    </Frame>
  );
}

/**
 * The templates hero with real templates in place of the drawn ones: the same
 * frame, three card images, the middle one chosen. Shows the first three of
 * `templates`; `TemplatesVisual` is for when there are fewer.
 */
export function RealTemplatesVisual({ templates }: { templates: PublicTemplate[] }) {
  const t = useTranslations("pages");
  const shown = templates.slice(0, 3);
  const names = shown.map((template) => template.name);
  return (
    <Box
      role="img"
      aria-label={t("features.visuals.templates.realLabel", { start: names.slice(0, -1).join(", "), last: names.at(-1) ?? "" })}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        p: 3,
        bgcolor: "background.paper",
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: `${theme.tokens.radius.lg}px`,
        overflow: "hidden",
      })}
    >
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 1.5, alignItems: "end" }}>
        {shown.map((template, index) => {
          const chosen = index === 1;
          return (
            <Box key={template.id} sx={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
              <Box
                sx={(theme) => ({
                  borderRadius: `${theme.tokens.radius.sm}px`,
                  outline: chosen ? `2px solid ${theme.palette.primary.main}` : "none",
                  outlineOffset: 3,
                  transform: chosen ? "translateY(-8px)" : "none",
                })}
              >
                <TemplateSheet src={template.card} sx={(theme) => ({ borderRadius: `${theme.tokens.radius.sm}px` })} />
              </Box>
              <Typography
                variant="caption"
                align="center"
                sx={(theme) => ({
                  fontFamily: theme.tokens.font.mono,
                  lineHeight: 1.3,
                  color: chosen ? "primary.text" : "text.secondary",
                })}
              >
                {template.name}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
