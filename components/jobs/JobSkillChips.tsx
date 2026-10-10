"use client";

import React from "react";
import { Box, Chip, Tooltip } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import type { JobMatchScore, JobRequirements } from "@/types/jobs.types";

/** Skill chips shown before "+N" in a chip row. */
export const MAX_SKILL_CHIPS = 4;

/** The match's skills that are in the user's profile. */
export type SkillMatch = Pick<JobMatchScore, "matchedMustHaveSkills" | "matchedNiceToHaveSkills">;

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

/** The keys of the skills the match found in the user's profile. */
export function matchedSkillKeys(match: SkillMatch | null | undefined): Set<string> {
  return new Set([...(match?.matchedMustHaveSkills ?? []), ...(match?.matchedNiceToHaveSkills ?? [])].map(skillKey));
}

/** Must-have skills first, then nice-to-have ones, without repeats. */
export function requiredSkills(requirements: JobRequirements | null | undefined): string[] {
  return uniqueSkills([...(requirements?.mustHaveSkills ?? []), ...(requirements?.niceToHaveSkills ?? [])]);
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
          ((theme: Theme) => ({
            bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === "dark" ? 0.16 : 0.08),
          })),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
}

/** A chip with a tooltip is focusable and sits above a card's stretched title link, so it receives hover. */
const tooltipChipSx = { position: "relative", zIndex: 1 } as const;

export interface JobSkillChipsProps {
  /** The job's extracted requirements; nothing shows without them. */
  requirements: JobRequirements | null | undefined;
  /** The user's match: its matched skills show as in the profile; without it every skill is plain. */
  match?: SkillMatch | null;
  /** Chips before "+N"; defaults to 4. */
  max?: number;
}

/**
 * The skills a job asks for, for a chip row: must-have skills first, then
 * nice-to-have ones, at most `max` chips plus "+N" whose tooltip lists the
 * rest. Renders the chips without a wrapper (they join the caller's row),
 * and nothing without requirements.
 */
export default function JobSkillChips({ requirements, match, max = MAX_SKILL_CHIPS }: JobSkillChipsProps) {
  const skills = requiredSkills(requirements);
  if (skills.length === 0) return null;
  const matched = matchedSkillKeys(match);
  const shown = skills.slice(0, max);
  const rest = skills.slice(max);

  return (
    <>
      {shown.map((skill) => (
        <SkillChip key={skillKey(skill)} skill={skill} matched={matched.has(skillKey(skill))} />
      ))}
      {rest.length > 0 && (
        <Tooltip title={rest.join(", ")} describeChild arrow>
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
