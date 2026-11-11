"use client";

import Box from "@mui/material/Box";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { RequirementRow } from "@/components/dashboard/cv-workspace/RequirementRow";
import type { RequirementStatus } from "@/components/ui/RequirementChip";
import CompanyTile from "@/components/jobs/CompanyTile";
import Inspector from "@/components/ui/Inspector";
import MatchRing from "@/components/ui/MatchRing";
import { FitWidth, tourFrameSx } from "./parts";

/** The inspector's width in the workspace (300px) with room for the tour's longer lines. */
const PANEL_WIDTH = 380;

const COMPANY = "Bloom Health Tech";
const TITLE = "Frontend Developer";
const MATCH = 78;

interface Requirement {
  label: string;
  status: RequirementStatus;
  /** Why, in a muted line under the requirement. */
  why: string | null;
}

const GROUPS: Array<{ title: string; requirements: Requirement[] }> = [
  {
    title: "Must-have",
    requirements: [
      { label: "React and TypeScript", status: "met", why: null },
      { label: "Accessible interfaces (WCAG 2.1 AA)", status: "met", why: null },
      { label: "CI/CD with GitHub Actions", status: "partial", why: "Set up deploys on one project" },
    ],
  },
  {
    title: "Nice-to-have",
    requirements: [
      { label: "Docker", status: "met", why: null },
      { label: "GraphQL", status: "missing", why: "Not found in your profile" },
    ],
  },
];

/** The words of the requirements the posting stands on, picked out as in the app. */
const KEYWORDS = ["React", "TypeScript", "WCAG 2.1 AA", "GitHub Actions", "Docker", "GraphQL"];

const TABS = [{ value: "job", label: "Job" }];

const requirements = GROUPS.flatMap((group) => group.requirements);
const met = requirements.filter((requirement) => requirement.status === "met").length;

/**
 * The Job tab of a CV's inspector, as the home page's sample draws it: the
 * posting, its match, the requirements in must-have and nice-to-have groups
 * each marked met, partly met or missing, and how many are met. Static sample
 * data; drawn at the inspector's desktop width and scaled down on phones.
 */
export default function TailoringVisual() {
  return (
    <Box sx={(theme) => ({ ...tourFrameSx(theme), display: "flex", alignItems: "center" })}>
      <FitWidth width={PANEL_WIDTH}>
        <Box
          sx={(theme) => ({
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: `${theme.tokens.radius.lg}px`,
            bgcolor: "background.default",
            overflow: "hidden",
          })}
        >
          <Inspector tabs={TABS} value="job" onChange={() => {}} label="Job inspector">
            <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
              <CompanyTile name={COMPANY} size={32} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="caption" component="p" sx={{ color: "text.secondary", fontWeight: 600 }}>
                  {COMPANY}
                </Typography>
                <Typography variant="h6" component="h3">
                  {TITLE}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              <MatchRing score={MATCH} />
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Most of what the posting asks for is in your profile.
              </Typography>
            </Box>

            {GROUPS.map((group) => (
              <Box key={group.title}>
                <Typography variant="eyebrow" component="h4" sx={{ color: "text.secondary", mb: 1 }}>
                  {group.title}
                </Typography>
                <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.125 }}>
                  {group.requirements.map((requirement) => (
                    <RequirementRow
                      key={requirement.label}
                      entry={{ label: requirement.label, status: requirement.status }}
                      keywords={KEYWORDS}
                      why={requirement.why}
                    />
                  ))}
                </Box>
              </Box>
            ))}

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
                  {met}/{requirements.length}
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                color="success"
                value={(met / requirements.length) * 100}
                aria-labelledby="tour-requirements-met"
                sx={(theme) => ({ height: 6, borderRadius: `${theme.tokens.radius.pill}px`, bgcolor: "background.alternate" })}
              />
            </Box>
          </Inspector>
        </Box>
      </FitWidth>
    </Box>
  );
}
