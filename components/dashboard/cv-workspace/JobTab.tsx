"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EmptyState from "@/components/ui/EmptyState";
import MatchRing from "@/components/ui/MatchRing";
import JobRequirementChips, { requirementChipEntries } from "@/components/jobs/JobRequirementChips";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

export interface JobTabProps {
  cv: Pick<CvWithTemplate, "job_title" | "company_name" | "job_description" | "job_post_url" | "posting_id">;
}

/**
 * The job the CV was made for. A CV tailored for a Jobs posting shows that
 * posting: its match ring and requirement chips (met, partial, missing);
 * otherwise the job as stored on the CV.
 */
export default function JobTab({ cv }: JobTabProps) {
  const { job_title: storedTitle, company_name: storedCompany, job_description: description, job_post_url: storedUrl } = cv;
  const { item } = usePostingDetail(cv.posting_id ?? null);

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

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
        {item && company && (
          <Box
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
              fontFamily: theme.tokens.font.display,
              fontWeight: 650,
            })}
          >
            {company.trim().charAt(0).toUpperCase()}
          </Box>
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
        <Box>
          <Typography
            component="h3"
            sx={(theme) => ({
              mb: 1,
              fontFamily: theme.tokens.font.mono,
              fontSize: theme.typography.pxToRem(10.5),
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "text.secondary",
            })}
          >
            Requirements
          </Typography>
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            <JobRequirementChips entries={requirements} max={requirements.length} />
          </Box>
        </Box>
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
