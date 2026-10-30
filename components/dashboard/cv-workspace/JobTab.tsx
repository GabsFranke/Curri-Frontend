"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EmptyState from "@/components/ui/EmptyState";
import { ErrorAlert } from "@/components/ui/ErrorComponents";
import MatchRing from "@/components/ui/MatchRing";
import { RequirementMark } from "@/components/ui/RequirementChip";
import JobFactChips from "@/components/jobs/JobFactChips";
import { requirementChipEntries, type RequirementChipEntry } from "@/components/jobs/JobRequirementChips";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { postingKeywords, splitByKeywords } from "./jobKeywords";

const STATUS_WORD = { met: "Met", partial: "Partly met", missing: "Missing" } as const;

const visuallyHiddenSx = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

export interface JobTabProps {
  cv: Pick<CvWithTemplate, "job_title" | "company_name" | "job_description" | "job_post_url" | "posting_id">;
}

/**
 * The job the CV was made for. A CV tailored for a Jobs posting shows that
 * posting: its facts, match ring, the requirements checklist (met, partial,
 * missing, the posting's keywords picked out) and how many are met;
 * otherwise the job as stored on the CV.
 */
export default function JobTab({ cv }: JobTabProps) {
  const { job_title: storedTitle, company_name: storedCompany, job_description: description, job_post_url: storedUrl } = cv;
  const { item, error: postingError, notFound, refresh } = usePostingDetail(cv.posting_id ?? null);

  const title = item?.job.title || storedTitle;
  const company = item?.job.company || storedCompany;
  const url = item?.job.url || storedUrl;

  if (!title && !company && !description) {
    return (
      <EmptyState
        icon={<WorkOutlineIcon />}
        title="This CV is not tied to a job"
        description="Tailor a CV from a job on the Jobs page and its posting shows here."
        action={{ label: "Pick from Jobs", href: SHELL_PATHS.jobs }}
      />
    );
  }

  const match = item?.match ?? null;
  const requirements = requirementChipEntries(match);
  const keywords = postingKeywords(item?.requirements);
  const evidence = new Map((match?.requirements ?? []).map((requirement) => [requirement.text, requirement.evidence]));
  const metCount = requirements.filter((requirement) => requirement.status === "met").length;

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
        {item && company && (
          <Typography
            variant="monogram"
            component="span"
            aria-hidden
            sx={(theme) => ({
              flex: "none",
              width: 32,
              height: 32,
              display: "grid",
              placeItems: "center",
              borderRadius: `${theme.tokens.radius.sm}px`,
              border: 1,
              borderColor: "divider",
              bgcolor: "background.alternate",
            })}
          >
            {company.trim().charAt(0).toUpperCase()}
          </Typography>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {company && (
            <Typography variant="caption" color="text.secondary" component="p" sx={{ fontWeight: item ? 600 : undefined }}>
              {company}
              {item?.job.location ? ` · ${item.job.location}` : ""}
            </Typography>
          )}
          <Typography variant="h6" component="h2">
            {title || "Job"}
          </Typography>
        </Box>
        <AddToChatButton
          item={{
            id: `job-${title ?? ""}-${company ?? ""}`,
            type: "job",
            data: { jobTitle: title, companyName: company, jobDescription: description ?? "", jobPostUrl: url },
            label: title || company || "Job",
          }}
        />
      </Box>

      {postingError && !notFound && !item && (
        <ErrorAlert message="Could not load the job's match and requirements." onRetry={() => void refresh()} />
      )}

      {item && <JobFactChips job={item.job} requirements={item.requirements} showSkills={false} />}

      {match && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <MatchRing score={match.overall} />
          {match.summary && (
            <Typography variant="body2" color="text.secondary">
              {match.summary}
            </Typography>
          )}
        </Box>
      )}

      {requirements.length > 0 && (
        <>
          <Box>
            <Typography variant="eyebrow" component="h3" color="text.secondary" sx={{ mb: 1 }}>
              Requirements
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.125 }}>
              {requirements.map((requirement, index) => (
                <RequirementRow
                  key={`${index}:${requirement.label}`}
                  entry={requirement}
                  keywords={keywords}
                  why={requirement.note ?? evidence.get(requirement.label) ?? null}
                />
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
              <Typography variant="body2" id="job-requirements-met">
                Requirements you meet
              </Typography>
              <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500 })}>
                {metCount}/{requirements.length}
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              color="success"
              value={(metCount / requirements.length) * 100}
              aria-labelledby="job-requirements-met"
              sx={(theme) => ({ height: 6, borderRadius: `${theme.tokens.radius.pill}px`, bgcolor: "background.alternate" })}
            />
          </Box>
        </>
      )}

      {description && <Description text={description} />}

      {url && (
        <Button
          size="small"
          variant="outlined"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          startIcon={<OpenInNewIcon fontSize="small" />}
          sx={{ alignSelf: "flex-start" }}
        >
          View the full posting
        </Button>
      )}
    </>
  );
}

/** One requirement of the checklist: its mark, its text with the posting's keywords picked out, and why. */
function RequirementRow({ entry, keywords, why }: { entry: RequirementChipEntry; keywords: string[]; why: string | null }) {
  return (
    <Box component="li" data-status={entry.status} sx={{ display: "grid", gridTemplateColumns: "14px minmax(0, 1fr)", columnGap: 1, alignItems: "start" }}>
      <Box sx={{ display: "flex", pt: 0.375 }}>
        <RequirementMark status={entry.status} />
      </Box>
      <Typography variant="body2" component="span">
        <Box component="span" sx={visuallyHiddenSx}>
          {STATUS_WORD[entry.status]}:{" "}
        </Box>
        {splitByKeywords(entry.label, keywords).map((part, index) =>
          part.hit ? (
            <Box
              key={index}
              component="span"
              sx={(theme) => ({
                px: 0.375,
                borderRadius: `${theme.tokens.radius.sm}px`,
                bgcolor: "primary.soft",
                color: "primary.text",
                boxShadow: `0 0 0 1px ${theme.palette.primary.line}`,
              })}
            >
              {part.text}
            </Box>
          ) : (
            part.text
          )
        )}
      </Typography>
      {why && (
        <Typography variant="caption" color="text.secondary" sx={{ gridColumn: 2 }}>
          {why}
        </Typography>
      )}
    </Box>
  );
}

/** The job description as stored on the CV, 12 lines until opened. */
function Description({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" component="h3" sx={{ fontWeight: 600, mb: 0.5 }}>
        Description
      </Typography>
      <Typography
        variant="body2"
        sx={{
          whiteSpace: "pre-wrap",
          ...(expanded ? {} : { display: "-webkit-box", WebkitLineClamp: 12, WebkitBoxOrient: "vertical", overflow: "hidden" }),
        }}
      >
        {text}
      </Typography>
      <Button size="small" variant="text" onClick={() => setExpanded((value) => !value)} sx={{ mt: 0.5, px: 0 }}>
        {expanded ? "Show less" : "Show more"}
      </Button>
    </Box>
  );
}
