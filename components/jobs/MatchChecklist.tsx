"use client";

import { useId } from "react";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutlined";
import { describeExperienceVerdict, describeMatchExperience, describeRoleVerdict } from "@/lib/jobs/jobUtils";
import { englishText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobMatchScore, MatchRequirement, MatchRequirementKind } from "@/types/jobs.types";

export interface MatchChecklistProps {
  /** The stored match: the judge's requirements, experience and role. */
  match: JobMatchScore;
  sx?: SxProps<Theme>;
}

/** What a missing requirement says when the judge gave no evidence (English). */
export const NOT_FOUND_TEXT = englishText.t("checklist.notFound");

/** The requirement groups, in this order. */
const GROUPS: Array<{ kind: MatchRequirementKind; title: "checklist.mustHave" | "checklist.niceToHave" }> = [
  { kind: "must", title: "checklist.mustHave" },
  { kind: "nice", title: "checklist.niceToHave" },
];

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

const listResetSx = { listStyle: "none", p: 0, m: 0, display: "flex", flexDirection: "column", gap: 1.25 } as const;

/**
 * One requirement: a check (met) or a minus (missing) whose meaning is also
 * said in words to screen readers, the requirement, and the judge's
 * evidence, muted ("Not found in your profile" for a missing one without
 * evidence).
 */
function RequirementRow({ requirement }: { requirement: MatchRequirement }) {
  const { t } = useJobsText();
  const Mark = requirement.met ? CheckCircleIcon : RemoveCircleOutlineIcon;
  const evidence = requirement.evidence?.trim() || (requirement.met ? null : t("checklist.notFound"));
  return (
    <Box component="li" sx={{ display: "flex", alignItems: "flex-start", gap: 1 }} data-met={requirement.met}>
      <Mark fontSize="small" color={requirement.met ? "success" : "error"} aria-hidden sx={{ mt: 0.25 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="body2" component="p" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>
          <Box component="span" sx={visuallyHiddenSx}>
            {requirement.met ? t("checklist.met") : t("checklist.missing")}
          </Box>
          {requirement.text}
        </Typography>
        {evidence && (
          <Typography
            variant="caption"
            component="p"
            sx={{
              color: "text.secondary",
              overflowWrap: "anywhere"
            }}>
            {evidence}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/** A titled list of requirements. */
function RequirementGroup({ title, requirements }: { title: string; requirements: MatchRequirement[] }) {
  const headingId = useId();
  return (
    <Box>
      <Typography id={headingId} component="h4" variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>
        {title}
      </Typography>
      {/* role="list": Safari drops the list semantics of a list without bullets. */}
      <Box component="ul" role="list" aria-labelledby={headingId} sx={listResetSx}>
        {requirements.map((requirement, index) => (
          <RequirementRow key={`${requirement.text}-${index}`} requirement={requirement} />
        ))}
      </Box>
    </Box>
  );
}

const subheadingSx = { fontWeight: 600, mb: 0.5 } as const;

/** A titled block of one or two lines: the judge's verdict with its note, then the facts it rests on, muted. */
function VerdictBlock({ title, verdict, facts }: { title: string; verdict: string; facts?: string | null }) {
  return (
    <Box>
      <Typography component="h4" variant="subtitle2" sx={subheadingSx}>
        {title}
      </Typography>
      <Typography variant="body2">{verdict}</Typography>
      {facts && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {facts}
        </Typography>
      )}
    </Box>
  );
}

/**
 * The judge's reading of a job (the drawer's "How you match", under the
 * summary): the requirements in groups ("Must-have", "Nice-to-have"), each
 * met or missing with its evidence; the "Experience" line (the verdict in
 * words and the judge's note, then "You: ... Asks: ..." where known); and
 * the "Role" line (the role's category, the verdict and the note). Each
 * piece shows only when the score has it; a score that lacks a list (an
 * out-of-step backend) shows less, never fails.
 */
export default function MatchChecklist({ match, sx }: MatchChecklistProps) {
  const text = useJobsText();
  const { t } = text;
  const requirements = match.requirements ?? [];
  const groups = GROUPS.map(({ kind, title }) => ({
    title: t(title),
    requirements: requirements.filter((requirement) => requirement.kind === kind),
  })).filter((group) => group.requirements.length > 0);
  const experience = describeExperienceVerdict(match.experience, text);
  const role = describeRoleVerdict(match.role, text);

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 2.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {groups.map((group) => (
        <RequirementGroup key={group.title} title={group.title} requirements={group.requirements} />
      ))}
      {experience && (
        <VerdictBlock
          title={t("checklist.experience")}
          verdict={experience}
          facts={describeMatchExperience(match.experience, text)}
        />
      )}
      {role && <VerdictBlock title={t("checklist.role")} verdict={role} />}
    </Box>
  );
}
