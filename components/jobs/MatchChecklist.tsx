"use client";

import React, { useId } from "react";
import { Box, Chip, Table, TableBody, TableCell, TableFooter, TableHead, TableRow, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import RemoveCircleOutlineIcon from "@mui/icons-material/RemoveCircleOutline";
import {
  NOT_STATED_PART_LABELS,
  describeMatchExperience,
  formatRoleCategory,
  percentShares,
} from "@/lib/jobs/jobUtils";
import type { JobMatchScore, MatchRequirement, MatchRequirementKind } from "@/types/jobs.types";

export interface MatchChecklistProps {
  /** The stored match: its requirements, experience, role and parts. */
  match: JobMatchScore;
  sx?: SxProps<Theme>;
}

/** The note on a score made from the Skills section alone, while the full profile is read. */
export const SKILLS_ONLY_NOTE = "Scored from your Skills section only; your full profile is being read.";

/** The requirement groups, in this order. */
const GROUPS: Array<{ kind: MatchRequirementKind; title: string }> = [
  { kind: "must", title: "Must-have" },
  { kind: "nice", title: "Nice-to-have" },
  { kind: "other", title: "Other must-have requirements" },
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

/** Points in tenths, as the table shows them (one decimal). */
const tenthsOf = (points: number): number => Math.round(points * 10);

/** Tenths of a point as text, without a trailing ".0". */
const formatTenths = (tenths: number): string => String(tenths / 10);

/** How a met requirement was found; a missing one is not found. */
function howFound(requirement: MatchRequirement): string {
  if (!requirement.met) return "Not found in your profile";
  if (requirement.via === "name") return "Matched by name";
  if (requirement.via === "meaning") return "Matched by meaning";
  return "Found in your profile";
}

/**
 * One requirement: a check (met) or a minus (missing) whose meaning is also
 * said in words to screen readers, the requirement, "Core" for a core
 * skill, how it was matched (or "Not found in your profile") and the
 * evidence from the profile, muted.
 */
function RequirementRow({ requirement }: { requirement: MatchRequirement }) {
  const Mark = requirement.met ? CheckCircleIcon : RemoveCircleOutlineIcon;
  return (
    <Box component="li" sx={{ display: "flex", alignItems: "flex-start", gap: 1 }} data-met={requirement.met}>
      <Mark fontSize="small" color={requirement.met ? "success" : "error"} aria-hidden sx={{ mt: 0.25 }} />
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 0.75, rowGap: 0.25 }}>
          <Typography variant="body2" component="span" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>
            <Box component="span" sx={visuallyHiddenSx}>
              {requirement.met ? "Met: " : "Missing: "}
            </Box>
            {requirement.text}
          </Typography>
          {requirement.core && <Chip size="small" variant="outlined" label="Core" sx={{ height: 20 }} />}
        </Box>
        <Typography variant="caption" color="text.secondary" component="p">
          {howFound(requirement)}
        </Typography>
        {requirement.met && requirement.evidence && (
          <Typography variant="caption" color="text.secondary" component="p" sx={{ overflowWrap: "anywhere" }}>
            {requirement.evidence}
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

const subheadingSx = { fontWeight: 600, mb: 0.75 } as const;

/**
 * The score as a checklist (the drawer's "How you match"): the
 * requirements in groups ("Must-have" with its core skills first and marked
 * "Core", "Nice-to-have", "Other must-have requirements"), each met or
 * missing with how it was matched and the evidence; the experience and role
 * lines; the parts of the score with their weight (whole percentages that
 * add up to 100) and points (one decimal), and the total of the points
 * shown; the parts the posting does not state; and a note on a score made
 * from the Skills section alone. Each piece shows only when the score has
 * it, and a score that lacks a list (an out-of-step backend) shows less,
 * never fails.
 */
export default function MatchChecklist({ match, sx }: MatchChecklistProps) {
  const partsId = useId();
  const requirements = match.requirements ?? [];
  const parts = match.parts ?? [];
  const notStated = match.notStated ?? [];
  const weights = percentShares(parts.map((part) => part.weight));
  const totalTenths = parts.reduce((sum, part) => sum + tenthsOf(part.points), 0);
  const groups = GROUPS.map(({ kind, title }) => ({
    title,
    requirements: requirements
      .filter((requirement) => requirement.kind === kind)
      // Core skills first, the rest in the posting's order (the sort is stable).
      .sort((a, b) => Number(b.core) - Number(a.core)),
  })).filter((group) => group.requirements.length > 0);
  const experience = describeMatchExperience(match.experience);
  const role = match.role
    ? `Role type: ${formatRoleCategory(match.role.category)}. Your fit: ${Math.round(match.role.strength)}/100.`
    : null;
  const background = experience && role ? "Experience and role" : experience ? "Experience" : "Role";

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 2.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {match.basedOnSkillsOnly && (
        <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start", color: "text.secondary" }}>
          <InfoOutlinedIcon fontSize="small" aria-hidden sx={{ mt: 0.25 }} />
          <Typography variant="body2">{SKILLS_ONLY_NOTE}</Typography>
        </Box>
      )}
      {groups.map((group) => (
        <RequirementGroup key={group.title} title={group.title} requirements={group.requirements} />
      ))}
      {(experience || role) && (
        <Box>
          <Typography component="h4" variant="subtitle2" sx={subheadingSx}>
            {background}
          </Typography>
          {experience && <Typography variant="body2">{experience}</Typography>}
          {role && <Typography variant="body2">{role}</Typography>}
        </Box>
      )}
      {parts.length > 0 && (
        <Box>
          <Typography id={partsId} component="h4" variant="subtitle2" sx={subheadingSx}>
            How the score adds up
          </Typography>
          <Table
            size="small"
            aria-labelledby={partsId}
            sx={{
              // Tighter than the theme's 12px 16px cells, so four columns fit a phone.
              "& th, & td": { px: 1, py: 1 },
              "& tfoot th, & tfoot td": { color: "text.primary", fontSize: "0.875rem", fontWeight: 600, borderBottom: 0 },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col">
                  Part
                </TableCell>
                <TableCell component="th" scope="col" align="right">
                  Score
                </TableCell>
                <TableCell component="th" scope="col" align="right">
                  Weight
                </TableCell>
                <TableCell component="th" scope="col" align="right">
                  Points
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {parts.map((part, index) => (
                <TableRow key={part.key}>
                  <TableCell component="th" scope="row">
                    {part.label}
                  </TableCell>
                  <TableCell align="right">{Math.round(part.score)}</TableCell>
                  <TableCell align="right">{`${weights[index]}%`}</TableCell>
                  <TableCell align="right">{formatTenths(tenthsOf(part.points))}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell component="th" scope="row" colSpan={3}>
                  Total
                </TableCell>
                {/* The sum of the points shown; the score rounds it to a whole number. */}
                <TableCell align="right">{formatTenths(totalTenths)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </Box>
      )}
      {notStated.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          {`Not stated in this posting: ${notStated.map((key) => NOT_STATED_PART_LABELS[key] ?? key).join(", ")}.`}
        </Typography>
      )}
    </Box>
  );
}
