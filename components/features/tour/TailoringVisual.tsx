"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import JobDescription from "@/components/dashboard/cv-workspace/JobDescription";
import { RequirementRow } from "@/components/dashboard/cv-workspace/RequirementRow";
import type { RequirementChipEntry } from "@/components/jobs/JobRequirementChips";
import CompanyTile from "@/components/jobs/CompanyTile";
import JobFactChips from "@/components/jobs/JobFactChips";
import Inspector from "@/components/ui/Inspector";
import MatchRing from "@/components/ui/MatchRing";
import type { JobListing } from "@/types/jobs.types";
import { FitWidth, tourFrameSx } from "./parts";

/** The inspector's width in the workspace (300px) with room for the tour's longer lines. */
const PANEL_WIDTH = 380;

/** The workspace's tabs, with the Job tab open. */
const TABS = [
  { value: "job", label: "Job" },
  { value: "design", label: "Design" },
  { value: "outline", label: "Outline" },
];

const JOB: JobListing = {
  id: "bloom-frontend-developer",
  source: "sample",
  title: "Frontend Developer",
  company: "Bloom Health Tech",
  description: "",
  url: "https://curri-ai.com/jobs",
  location: "Remote",
  isRemote: true,
  postedDate: "2026-11-08T00:00:00.000Z",
};

/** Fixed, so the posting's age chip reads the same on the server and in the browser. */
const NOW = new Date("2026-11-11T00:00:00.000Z");

const MATCH = 78;
const SUMMARY = "React, TypeScript and accessibility are all on your profile. GraphQL is not.";

/** The job description as stored on the CV. */
const DESCRIPTION =
  "We are hiring a Frontend Developer to build patient-facing screens in React and TypeScript, with accessible interfaces and deploys through GitHub Actions. You will work with Docker in development.";

/**
 * The match's checklist, in the tab's order: the must-haves, the experience,
 * then the nice-to-haves. One list, as the tab draws it. Only the experience
 * row can be partly met (`experienceChipEntry`), with what the user has as its note.
 */
const REQUIREMENTS: Array<RequirementChipEntry & { why: string | null }> = [
  { label: "React and TypeScript", status: "met", why: null },
  { label: "Accessible interfaces (WCAG 2.1 AA)", status: "met", why: null },
  { label: "CI/CD with GitHub Actions", status: "met", why: null },
  { label: "3+ years", status: "partial", why: "you have 2 years" },
  { label: "Docker", status: "met", why: null },
  { label: "GraphQL", status: "missing", why: "Not found in your profile" },
];

/** The words of the requirements the posting stands on, picked out as in the app. */
const KEYWORDS = ["React", "TypeScript", "WCAG 2.1 AA", "GitHub Actions", "Docker", "GraphQL"];

const met = REQUIREMENTS.filter((requirement) => requirement.status === "met").length;

/**
 * The Job tab of a CV's inspector as the workspace draws a CV made for a job
 * on the board (`JobTab`): the company and title, the posting's facts, the
 * match ring with its summary, the one Requirements list (each marked met,
 * partly met or missing), how many are met, the description and the link to
 * the posting. Static sample data. A picture: it is inert and its labels are
 * not headings, so the page's outline holds only the band titles. Drawn at
 * the inspector's desktop width and scaled down on phones.
 */
export default function TailoringVisual() {
  return (
    <Box
      role="img"
      aria-label="The Job tab of a CV: the posting, an overall match of 78%, its requirements marked met, partly met or missing, and the job description"
      sx={(theme) => ({ ...tourFrameSx(theme), display: "flex", alignItems: "center" })}
    >
      <FitWidth width={PANEL_WIDTH}>
        <Box
          inert
          sx={(theme) => ({
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: `${theme.tokens.radius.lg}px`,
            bgcolor: "background.default",
            overflow: "hidden",
          })}
        >
          <Inspector tabs={TABS} value="job" onChange={() => {}} label="CV inspector">
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
              <CompanyTile name={JOB.company} size={32} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" component="p" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  {`${JOB.company} · ${JOB.location}`}
                </Typography>
                <Typography variant="h6" component="p">
                  {JOB.title}
                </Typography>
              </Box>
            </Box>

            <JobFactChips job={JOB} now={NOW} showSkills={false} />

            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <MatchRing score={MATCH} />
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {SUMMARY}
              </Typography>
            </Box>

            <Box>
              <Typography variant="eyebrow" component="p" sx={{ color: "text.secondary", mb: 1 }}>
                Requirements
              </Typography>
              <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.125 }}>
                {REQUIREMENTS.map(({ why, ...entry }) => (
                  <RequirementRow key={entry.label} entry={entry} keywords={KEYWORDS} why={why} />
                ))}
              </Box>
            </Box>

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
                <Typography variant="body2" id="tour-requirements-met">
                  Requirements you meet
                </Typography>
                <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500 })}>
                  {met}/{REQUIREMENTS.length}
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                color="success"
                value={(met / REQUIREMENTS.length) * 100}
                aria-labelledby="tour-requirements-met"
                sx={(theme) => ({ height: 6, borderRadius: `${theme.tokens.radius.pill}px`, bgcolor: "background.alternate" })}
              />
            </Box>

            <JobDescription text={DESCRIPTION} titleComponent="p" />

            <Button
              size="small"
              variant="outlined"
              href={JOB.url}
              startIcon={<OpenInNewIcon fontSize="small" />}
              sx={{ alignSelf: "flex-start" }}
            >
              View the full posting
            </Button>
          </Inspector>
        </Box>
      </FitWidth>
    </Box>
  );
}
