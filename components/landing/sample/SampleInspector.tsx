"use client";

import React from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { RequirementRow } from "@/components/dashboard/cv-workspace/RequirementRow";
import CompanyTile from "@/components/jobs/CompanyTile";
import Inspector from "@/components/ui/Inspector";
import MatchRing from "@/components/ui/MatchRing";
import TemplateSheet from "@/components/dashboard/templates/gallery/TemplateSheet";
import type { SamplePerson } from "../samplePersonas";
import { thumbnailUrl, type PersonaFile } from "./sampleFiles";
import { plainText, sampleKeywords } from "./sampleRun";

export interface SampleInspectorProps {
  person: SamplePerson;
  /** The language of the sample: where its thumbnails are. */
  locale: string;
  /** The persona's file: its templates, once it has loaded. */
  file: PersonaFile | null;
  tab: string;
  onTab: (tab: string) => void;
  /** The analysis has landed: the ring, the requirement marks and the notes show. */
  scored: boolean;
  /** The template the CV shows. */
  slug: string | null;
  onTemplate: (slug: string) => void;
}

/** The workspace's inspector with the tabs a sample needs: Job (as `JobTab` lays it out) and Design (the person's templates). */
export default function SampleInspector({ person, locale, file, tab, onTab, scored, slug, onTemplate }: SampleInspectorProps) {
  const t = useTranslations("marketing");
  const tabs = [
    { value: "job", label: t("landing.sample.tabs.job") },
    { value: "design", label: t("landing.sample.tabs.design") },
  ];
  return (
    <Inspector tabs={tabs} value={tab} onChange={onTab} label={t("landing.sample.inspectorLabel")}>
      {tab === "job" ? (
        <JobPanel person={person} scored={scored} />
      ) : (
        <DesignPanel person={person} locale={locale} file={file} slug={slug} onTemplate={onTemplate} />
      )}
    </Inspector>
  );
}

function JobPanel({ person, scored }: { person: SamplePerson; scored: boolean }) {
  const t = useTranslations("marketing");
  const { posting } = person;
  const keywords = sampleKeywords(person);
  const met = posting.requirements.filter((requirement) => requirement.status === "met").length;
  const total = posting.requirements.length;

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
        <CompanyTile name={posting.company} size={32} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" component="p" sx={{ color: "text.secondary", fontWeight: 600 }}>
            {posting.company}
          </Typography>
          <Typography variant="h6" component="h2">
            {posting.title}
          </Typography>
          <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 0.25 }}>
            {posting.meta}
          </Typography>
        </Box>
      </Box>

      {scored && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <MatchRing score={posting.match} />
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {posting.summary}
          </Typography>
        </Box>
      )}

      <Box>
        <Typography variant="eyebrow" component="h3" sx={{ color: "text.secondary", mb: 1 }}>
          {t("landing.sample.requirements")}
        </Typography>
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.125 }}>
          {posting.requirements.map((requirement, index) =>
            scored ? (
              <RequirementRow
                key={index}
                entry={{ label: plainText(requirement.text), status: requirement.status }}
                keywords={keywords}
                why={requirement.note}
              />
            ) : (
              <Typography key={index} component="li" variant="body2" sx={{ pl: "22px" }}>
                {plainText(requirement.text)}
              </Typography>
            )
          )}
        </Box>
      </Box>

      {scored && (
        <Box
          sx={(theme) => ({
            display: "flex",
            flexDirection: "column",
            gap: 1,
            p: 1.5,
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.lg}px`,
            bgcolor: "background.paper",
          })}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between" }}>
            <Typography variant="body2" id="sample-requirements-met">
              {t("landing.sample.requirementsMet")}
            </Typography>
            <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500 })}>
              {met}/{total}
            </Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            color="success"
            value={(met / total) * 100}
            aria-labelledby="sample-requirements-met"
            sx={(theme) => ({ height: 6, borderRadius: `${theme.tokens.radius.pill}px`, bgcolor: "background.alternate" })}
          />
        </Box>
      )}
    </>
  );
}

function DesignPanel({ person, locale, file, slug, onTemplate }: Pick<SampleInspectorProps, "person" | "locale" | "file" | "slug" | "onTemplate">) {
  const t = useTranslations("marketing");
  const templates = file?.templates ?? [];
  const current = slug ?? templates[0]?.slug ?? null;

  /** Arrow keys move the choice, as in the app's template picker. */
  const move = (event: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step || templates.length === 0) return;
    event.preventDefault();
    const index = templates.findIndex((template) => template.slug === current);
    const next = templates[(index + step + templates.length) % templates.length];
    onTemplate(next.slug);
    (event.currentTarget.querySelector(`[data-slug="${next.slug}"]`) as HTMLElement | null)?.focus();
  };

  if (templates.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {t("landing.sample.loadingTemplates")}
      </Typography>
    );
  }

  return (
    <Box>
      <Typography variant="eyebrow" component="h3" sx={{ color: "text.secondary", mb: 1 }}>
        {t("landing.sample.template")}
      </Typography>
      <Box role="radiogroup" aria-label={t("landing.sample.template")} onKeyDown={move} sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 1 }}>
        {templates.map((template) => {
          const checked = template.slug === current;
          return (
            <Box
              key={template.slug}
              component="button"
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              data-slug={template.slug}
              onClick={() => onTemplate(template.slug)}
              sx={(theme) => ({
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                gap: 0.625,
                minWidth: 0,
                p: 0.75,
                borderRadius: `${theme.tokens.radius.md}px`,
                border: 1,
                borderColor: checked ? "primary.main" : "divider",
                boxShadow: checked ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
                bgcolor: "background.paper",
                color: "text.primary",
                cursor: "pointer",
                font: "inherit",
                typography: "caption",
                textAlign: "center",
                transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                "&:hover": { borderColor: checked ? "primary.main" : "primary.line" },
                "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              })}
            >
              <TemplateSheet
                src={thumbnailUrl(person.id, template.slug, locale)}
                sx={{ borderRadius: "4px", "& img": { objectPosition: "top" } }}
              />
              <Box component="span">{template.name}</Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
