"use client";

import { useTranslations } from "next-intl";
import { useId, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import OutlineTab from "@/components/dashboard/cv-workspace/OutlineTab";
import { useSamplePersonas } from "@/hooks/useSamplePersonas";
import type { SamplePersona } from "@/lib/api/templates";
import { useTemplatePreviewStore, useTemplatePreviewStoreInstance } from "@/store/templatePreview/TemplatePreviewProvider";
import { selectSample } from "@/store/templatePreview/selectors";
import { DEFAULT_SAMPLE } from "@/store/templatePreview/templatePreviewStore";

/** A face's size in the picker; the avatars are twice this. */
const FACE_WIDTH = 40;
const FACE_HEIGHT = 50;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

interface PersonaPickerProps {
  labelId: string;
  personas: SamplePersona[];
  value: string | null;
  onChange: (id: string) => void;
}

/**
 * One person out of all of them: their faces as a radio group, the chosen one
 * ringed in the accent, the name and job title on hover. Tab reaches the
 * chosen face; arrow keys move the choice and the focus.
 */
function PersonaPicker({ labelId, personas, value, onChange }: PersonaPickerProps) {
  const t = useTranslations("cv.templateSample");
  const index = personas.findIndex((persona) => persona.id === value);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (Math.max(index, 0) + step + personas.length) % personas.length;
    onChange(personas[next].id);
    event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  };

  return (
    <Box
      role="radiogroup"
      aria-labelledby={labelId}
      onKeyDown={handleKeyDown}
      sx={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${FACE_WIDTH}px, 1fr))`, gap: 1 }}
    >
      {personas.map((persona, i) => {
        const checked = i === index;
        return (
          <Tooltip key={persona.id} title={t("personLabel", { name: persona.full_name, title: persona.target_job_title })} disableInteractive>
            <Box
              component="button"
              type="button"
              role="radio"
              aria-checked={checked}
              aria-label={t("personLabel", { name: persona.full_name, title: persona.target_job_title })}
              tabIndex={checked || (index === -1 && i === 0) ? 0 : -1}
              onClick={() => onChange(persona.id)}
              sx={(theme) => ({
                position: "relative",
                width: "100%",
                aspectRatio: `${FACE_WIDTH} / ${FACE_HEIGHT}`,
                p: 0,
                overflow: "hidden",
                cursor: "pointer",
                border: 0,
                borderRadius: `${theme.tokens.radius.sm}px`,
                bgcolor: "background.alternate",
                color: "text.secondary",
                boxShadow: `0 0 0 ${checked ? 2 : 1}px ${checked ? theme.palette.primary.main : theme.palette.divider}`,
                transition: `box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                "@media (prefers-reduced-motion: reduce)": { transition: "none" },
              })}
            >
              {persona.avatar ? (
                <Box
                  component="img"
                  src={persona.avatar}
                  alt=""
                  sx={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <Typography variant="caption" component="span" aria-hidden sx={{ fontWeight: 600 }}>
                  {initials(persona.full_name)}
                </Typography>
              )}
            </Box>
          </Tooltip>
        );
      })}
    </Box>
  );
}

export interface TemplateSampleTabProps {
  templateId: string;
}

/**
 * The Sample tab of the template workspace: whose made-up CV fills the
 * preview, and which of its sections show, in what order. Only the preview
 * changes; the template and its gallery images stay as they are.
 */
export default function TemplateSampleTab({ templateId }: TemplateSampleTabProps) {
  const t = useTranslations("cv.templateSample");
  const labelId = useId();
  const { personas, defaultPersona, defaultSections, error } = useSamplePersonas(templateId);
  const sample = useTemplatePreviewStore(selectSample);
  const store = useTemplatePreviewStoreInstance();
  const chosenId = sample.persona ?? defaultPersona;
  const chosen = personas?.find((persona) => persona.id === chosenId) ?? null;
  const changed =
    sample.persona !== null || Object.keys(sample.section_visibility).length > 0 || sample.section_order.length > 0;

  return (
    <>
      <Typography variant="body2" sx={{ color: "text.secondary", m: 0 }}>
        {t("intro")}
      </Typography>

      <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Typography id={labelId} variant="eyebrow" component="h3" sx={{ color: "text.secondary", m: 0 }}>
          {t("person")}
        </Typography>
        {personas ? (
          <PersonaPicker
            labelId={labelId}
            personas={personas}
            value={chosenId}
            // The template's own person is no change: the page stays the gallery's
            onChange={(persona) => store.getState().setSample({ persona: persona === defaultPersona ? null : persona })}
          />
        ) : error ? (
          <Typography variant="body2" sx={{ color: "text.secondary", m: 0 }}>
            {t("loadFailed")}
          </Typography>
        ) : (
          <Box
            aria-hidden
            sx={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${FACE_WIDTH}px, 1fr))`, gap: 1 }}
          >
            {Array.from({ length: 14 }, (_, i) => (
              <Skeleton key={i} variant="rounded" sx={{ width: "100%", height: "auto", aspectRatio: `${FACE_WIDTH} / ${FACE_HEIGHT}` }} />
            ))}
          </Box>
        )}
        {chosen && (
          <Box aria-live="polite">
            <Typography variant="body2" sx={{ m: 0 }}>
              {chosen.full_name}
            </Typography>
            <Typography variant="caption" component="p" sx={{ color: "text.secondary", m: 0 }}>
              {chosen.target_job_title}
            </Typography>
          </Box>
        )}
      </Box>

      {/* The sample's own defaults (Projects off) over a new CV's, then what the user changed. Shown once
          they are known: before, the eyes would say a new CV's defaults while the page shows the sample's. */}
      {defaultSections && (
        <OutlineTab
          cv={{
            template_id: templateId,
            section_order: sample.section_order,
            section_visibility: { ...defaultSections, ...sample.section_visibility },
          }}
          onChange={(updates) => store.getState().setSample(updates)}
        />
      )}

      <Box>
        <Button variant="text" size="small" disabled={!changed} onClick={() => store.getState().setSample(DEFAULT_SAMPLE)}>
          {t("reset")}
        </Button>
      </Box>
    </>
  );
}
