"use client";

import { Box, Tooltip } from "@mui/material";
import RequirementChip, { type RequirementStatus } from "@/components/ui/RequirementChip";
import { formatYears } from "@/lib/jobs/jobUtils";
import { englishText, type JobsText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { ExperienceVerdict, JobMatchScore, MatchExperience } from "@/types/jobs.types";
import { skillKey } from "./JobSkillChips";

/** Requirement chips shown before "+N" on a card. */
export const MAX_REQUIREMENT_CHIPS = 4;

/** One chip of a scored job: the requirement, its mark and an optional note. */
export interface RequirementChipEntry {
  label: string;
  status: RequirementStatus;
  note?: string;
}

/**
 * The experience verdict as a mark: meets and above are met, close is the
 * only partial, below is missing. A posting that states no experience gets
 * no chip.
 */
const EXPERIENCE_STATUS: Record<ExperienceVerdict, RequirementStatus | null> = {
  meets: "met",
  above: "met",
  close: "partial",
  below: "missing",
  not_stated: null,
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "3+ years", else "Senior level", else nothing (the judge said the posting asks something but not what). */
function experienceLabel(experience: MatchExperience, { t }: JobsText): string | null {
  if (experience.requiredYears !== null && experience.requiredYears > 0) {
    return t("experience.askedYears", { years: Math.round(experience.requiredYears * 10) / 10 });
  }
  return experience.requiredLevel ? t("requirementChips.level", { level: capitalize(experience.requiredLevel) }) : null;
}

/** The experience chip, or null when the score has none to show. */
export function experienceChipEntry(
  experience: MatchExperience | null | undefined,
  text: JobsText = englishText
): RequirementChipEntry | null {
  if (!experience) return null;
  const status = EXPERIENCE_STATUS[experience.verdict];
  const label = experienceLabel(experience, text);
  if (!status || !label) return null;
  // Only a requirement not fully met says what the user has.
  const note =
    status !== "met" && experience.candidateYears !== null
      ? text.t("requirementChips.youHave", { duration: formatYears(experience.candidateYears, text) })
      : undefined;
  return { label, status, note };
}

/**
 * The chips of a scored job, from its stored match: the must-have
 * requirements, the experience, then the nice-to-have requirements, each met
 * or missing (the experience is partial when the judge found it close).
 * Without repeats (case-insensitive): a must-have wins over a nice-to-have,
 * else the first wins.
 * Empty for a score with neither requirements nor an experience chip (an
 * older score).
 */
export function requirementChipEntries(
  match: Pick<JobMatchScore, "requirements" | "experience"> | null | undefined,
  text: JobsText = englishText
): RequirementChipEntry[] {
  const requirements = match?.requirements ?? [];
  const experience = experienceChipEntry(match?.experience, text);
  if (requirements.length === 0 && !experience) return [];
  const seen = new Set<string>();
  const toEntries = (kind: "must" | "nice") =>
    requirements
      .filter((requirement) => requirement.kind === kind)
      .filter((requirement) => {
        const key = skillKey(requirement.text);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((requirement): RequirementChipEntry => ({ label: requirement.text, status: requirement.met ? "met" : "missing" }));
  const musts = toEntries("must");
  return [...musts, ...(experience ? [experience] : []), ...toEntries("nice")];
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

/** A requirement in the "+N" tooltip: "5+ years (partly met, you have 1.5 years)". */
const restText = (entry: RequirementChipEntry, { t }: JobsText) => {
  const status = t(`requirementChips.${entry.status}`);
  return entry.note
    ? t("requirementChips.restWithNote", { label: entry.label, status, note: entry.note })
    : t("requirementChips.rest", { label: entry.label, status });
};

export interface JobRequirementChipsProps {
  entries: RequirementChipEntry[];
  /** Chips before "+N"; defaults to 4. */
  max?: number;
}

/**
 * A scored job's requirement chips for a chip row: at most `max`, then
 * "+N" whose tooltip lists the rest with their marks in words. Renders the
 * chips without a wrapper (they join the caller's row), and nothing without
 * entries.
 */
export default function JobRequirementChips({ entries, max = MAX_REQUIREMENT_CHIPS }: JobRequirementChipsProps) {
  const text = useJobsText();
  if (entries.length === 0) return null;
  const shown = entries.slice(0, max);
  const rest = entries.slice(max);
  return (
    <>
      {shown.map((entry, index) => (
        // The experience chip can read like a requirement ("5+ years"): the index keeps keys apart.
        <RequirementChip key={`${index}:${entry.label}`} label={entry.label} status={entry.status} note={entry.note} />
      ))}
      {rest.length > 0 && (
        <Tooltip title={rest.map((entry) => restText(entry, text)).join(", ")} describeChild arrow>
          <Box
            component="span"
            tabIndex={0}
            data-more
            sx={(theme) => ({
              // Above a card's stretched title link, so it receives hover and focus.
              position: "relative",
              zIndex: 1,
              display: "inline-flex",
              alignItems: "center",
              minHeight: theme.spacing(3.25),
              px: 1.125,
              borderRadius: `${theme.tokens.radius.pill}px`,
              border: 1,
              borderColor: "divider",
              typography: "caption",
              fontWeight: 400,
              color: "text.secondary",
              "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            })}
          >
            {`+${rest.length}`}
            <Box component="span" sx={visuallyHiddenSx}>
              {text.t("requirementChips.more", { count: rest.length })}
            </Box>
          </Box>
        </Tooltip>
      )}
    </>
  );
}
