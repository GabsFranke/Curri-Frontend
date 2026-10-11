"use client";

import React from "react";
import { Box, Chip, Tooltip } from "@mui/material";
import { alpha, darken, decomposeColor, getContrastRatio, recomposeColor } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import type { JobMatchScore, JobRequirements } from "@/types/jobs.types";

/** Skill chips shown before "+N" in a chip row. */
export const MAX_SKILL_CHIPS = 4;

/**
 * The match's skill lists. The matched lists hold the user's own skill names
 * (the profile entry that met a requirement), the missing lists the
 * requirements as written.
 */
export type SkillMatch = Pick<
  JobMatchScore,
  "matchedMustHaveSkills" | "matchedNiceToHaveSkills" | "missingMustHaveSkills" | "missingNiceToHaveSkills"
>;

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

/** The keys of the user's skills the match credited (profile names, not requirements). */
export function matchedSkillKeys(match: SkillMatch | null | undefined): Set<string> {
  return new Set([...(match?.matchedMustHaveSkills ?? []), ...(match?.matchedNiceToHaveSkills ?? [])].map(skillKey));
}

/**
 * The keys of the requirement skills the match met. The match credits a
 * requirement under the user's own skill name ("React" for "react.js", or
 * for "React or Vue") and lists an unmet one as written, so a requirement
 * counts as met when it is not in its tier's missing list, as long as the
 * match covers exactly this tier's requirements: matched plus missing is
 * their number and every missing skill is one of them. A credited name
 * never overrides the missing list (["React.js", "React"] met by the one
 * profile "React" leaves one of them missing). When the match does not
 * cover them (the requirements changed after scoring), or the match is
 * outdated (a pasted description is extracted again with other skills), only
 * a requirement named like a credited profile skill counts.
 */
export function matchedRequirementKeys(
  requirements: JobRequirements | null | undefined,
  match: SkillMatch | null | undefined,
  outdated = false
): Set<string> {
  const keys = new Set<string>();
  if (!match) return keys;
  const credited = matchedSkillKeys(match);
  const tier = (skills: readonly string[], matched: readonly string[], missing: readonly string[]) => {
    const unique = uniqueSkills(skills);
    const requirementKeys = new Set(unique.map(skillKey));
    const missingKeys = new Set(missing.map(skillKey));
    const counted = matched.length + missing.length;
    const covers =
      !outdated &&
      (counted === unique.length || counted === skills.length) &&
      [...missingKeys].every((key) => requirementKeys.has(key));
    for (const key of requirementKeys) {
      if (covers ? !missingKeys.has(key) : credited.has(key)) keys.add(key);
    }
  };
  tier(requirements?.mustHaveSkills ?? [], match.matchedMustHaveSkills, match.missingMustHaveSkills);
  tier(requirements?.niceToHaveSkills ?? [], match.matchedNiceToHaveSkills, match.missingNiceToHaveSkills);
  return keys;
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
  /** The job's extracted requirements; nothing shows without them. */
  requirements: JobRequirements | null | undefined;
  /** The user's match: the requirements it met show as in the profile; without it every skill is plain. */
  match?: SkillMatch | null;
  /** The match is outdated: only skills named like the profile skills it credited get a check. */
  matchOutdated?: boolean;
  /** Chips before "+N"; defaults to 4. */
  max?: number;
}

/**
 * The skills a job asks for, for a chip row: must-have skills first, then
 * nice-to-have ones, at most `max` chips plus "+N" whose tooltip lists the
 * rest. Renders the chips without a wrapper (they join the caller's row),
 * and nothing without requirements.
 */
export default function JobSkillChips({ requirements, match, matchOutdated = false, max = MAX_SKILL_CHIPS }: JobSkillChipsProps) {
  const skills = requiredSkills(requirements);
  if (skills.length === 0) return null;
  const matched = matchedRequirementKeys(requirements, match, matchOutdated);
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
