"use client";

import React from "react";
import { Box, Chip, Tooltip } from "@mui/material";
import { alpha, darken, decomposeColor, getContrastRatio, recomposeColor } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import type { JobMatchScore, JobRequirements } from "@/types/jobs.types";

/** Skill chips shown before "+N" in a chip row. */
export const MAX_SKILL_CHIPS = 4;

/** The match's checklist: its must-have and nice-to-have requirements give the chips their met state. */
export type SkillMatch = Pick<JobMatchScore, "requirements">;

/** A skill's identity: the same skill in another case is the same skill. */
export const skillKey = (skill: string) => skill.trim().toLowerCase();

/** Skills without repeats (case-insensitive), in order. */
export function uniqueSkills(skills: readonly string[]): string[] {
  const seen = new Set<string>();
  return skills.filter((skill) => {
    const key = skillKey(skill);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Must-have skills first, then nice-to-have ones, without repeats. */
export function requiredSkills(requirements: JobRequirements | null | undefined): string[] {
  return uniqueSkills([...(requirements?.mustHaveSkills ?? []), ...(requirements?.niceToHaveSkills ?? [])]);
}

/** One chip of a skills row: the skill, and whether the user's profile meets it. */
export interface SkillChipEntry {
  skill: string;
  matched: boolean;
}

/** Order of the match's skills in a row: core must-haves, the other must-haves, then nice-to-haves. */
const skillRank = (requirement: JobMatchScore["requirements"][number]) =>
  requirement.kind === "must" ? (requirement.core ? 0 : 1) : 2;

/**
 * The chips of a job's skills row. With a match that checked any skill:
 * its must-have and nice-to-have requirements (core ones first), met ones
 * checked and missing ones plain; its other requirements (kinds of work,
 * not skills) are the drawer's. Else the extracted requirements, all plain:
 * must-have skills, then nice-to-have ones. Without repeats (the first
 * wins).
 */
export function skillChipEntries(
  requirements: JobRequirements | null | undefined,
  match: SkillMatch | null | undefined
): SkillChipEntry[] {
  const checked = (match?.requirements ?? [])
    .filter((requirement) => requirement.kind === "must" || requirement.kind === "nice")
    .sort((a, b) => skillRank(a) - skillRank(b));
  if (checked.length === 0) return requiredSkills(requirements).map((skill) => ({ skill, matched: false }));
  const seen = new Set<string>();
  return checked
    .filter((requirement) => {
      const key = skillKey(requirement.text);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((requirement) => ({ skill: requirement.text, matched: requirement.met }));
}

const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

export interface SkillChipProps {
  skill: string;
  /** In the user's profile (the match found it): a check icon and a primary tint. */
  matched?: boolean;
  sx?: SxProps<Theme>;
}

/** The opacity of the primary tint behind a matched skill (and the search bar's auto-score while on). */
export const matchedTintOpacity = (theme: Theme) => (theme.palette.mode === "dark" ? 0.16 : 0.08);

/** `color` laid over `base` at `opacity`, as an opaque colour. */
function over(base: string, color: string, opacity: number): string {
  const below = decomposeColor(base).values;
  const above = decomposeColor(color).values;
  const mix = (index: number) => Math.round(below[index] + (above[index] - below[index]) * opacity);
  return recomposeColor({ type: "rgb", values: [mix(0), mix(1), mix(2)] });
}

/**
 * The text and icon colour of a matched skill. In light mode the primary
 * colours are too pale on their own tint, so the dark primary is darkened
 * until it reads at 4.5:1 on the tinted paper; dark mode keeps the primary.
 */
export function matchedTextColor(theme: Theme): string {
  if (theme.palette.mode === "dark") return theme.palette.primary.main;
  const behind = over(theme.palette.background.paper, theme.palette.primary.main, matchedTintOpacity(theme));
  let color = theme.palette.primary.dark;
  for (let step = 0; step < 20 && getContrastRatio(color, behind) < 4.5; step += 1) color = darken(color, 0.05);
  return color;
}

/**
 * One skill a job asks for, as a small outlined chip: plain, or with a check
 * icon on a primary tint when it is in the user's profile (also said to
 * screen readers, so the colour is never the only signal).
 */
export function SkillChip({ skill, matched = false, sx }: SkillChipProps) {
  return (
    <Chip
      size="small"
      variant="outlined"
      color={matched ? "primary" : "default"}
      icon={matched ? <CheckIcon /> : undefined}
      label={
        <>
          {skill}
          {matched && (
            <Box component="span" sx={visuallyHiddenSx}>
              , in your profile
            </Box>
          )}
        </>
      }
      data-matched={matched || undefined}
      sx={[
        { maxWidth: "100%" },
        matched &&
          ((theme: Theme) => {
            const color = matchedTextColor(theme);
            return {
              bgcolor: alpha(theme.palette.primary.main, matchedTintOpacity(theme)),
              color,
              "& .MuiChip-icon": { color },
            };
          }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}

/** A chip with a tooltip is focusable and sits above a card's stretched title link, so it receives hover. */
const tooltipChipSx = { position: "relative", zIndex: 1 } as const;

export interface JobSkillChipsProps {
  /** The job's extracted requirements: plain chips while there is no match that checked any skill. */
  requirements: JobRequirements | null | undefined;
  /** The user's match: its checklist's skills, those met shown as in the profile (see `skillChipEntries`). */
  match?: SkillMatch | null;
  /** Chips before "+N"; defaults to 4. */
  max?: number;
}

/**
 * The skills a job asks for, for a chip row (`skillChipEntries`): at most
 * `max` chips plus "+N" whose tooltip lists the rest. Renders the chips
 * without a wrapper (they join the caller's row), and nothing without
 * skills.
 */
export default function JobSkillChips({ requirements, match, max = MAX_SKILL_CHIPS }: JobSkillChipsProps) {
  const skills = skillChipEntries(requirements, match);
  if (skills.length === 0) return null;
  const shown = skills.slice(0, max);
  const rest = skills.slice(max);

  return (
    <>
      {shown.map(({ skill, matched }) => (
        <SkillChip key={skillKey(skill)} skill={skill} matched={matched} />
      ))}
      {rest.length > 0 && (
        <Tooltip title={rest.map(({ skill }) => skill).join(", ")} describeChild arrow>
          <Chip
            size="small"
            variant="outlined"
            label={
              <>
                {`+${rest.length}`}
                <Box component="span" sx={visuallyHiddenSx}>
                  {` more ${rest.length === 1 ? "skill" : "skills"}`}
                </Box>
              </>
            }
            tabIndex={0}
            sx={tooltipChipSx}
          />
        </Tooltip>
      )}
    </>
  );
}
