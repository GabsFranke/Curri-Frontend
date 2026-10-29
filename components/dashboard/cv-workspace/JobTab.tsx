"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EmptyState from "@/components/ui/EmptyState";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";

export interface JobTabProps {
  cv: Pick<CvMetadata, "job_title" | "company_name" | "job_description" | "job_post_url">;
}

/** The job the CV was made for, as stored on the CV. */
export default function JobTab({ cv }: JobTabProps) {
  const [expanded, setExpanded] = useState(false);
  const { job_title: title, company_name: company, job_description: description, job_post_url: url } = cv;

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

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {company && (
            <Typography variant="caption" color="text.secondary" component="p">
              {company}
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

      {description && (
        <Box>
          <Typography variant="caption" color="text.secondary" component="h3" sx={{ fontWeight: 600, mb: 0.5 }}>
            Description
          </Typography>
          <Typography
            variant="body2"
            sx={{
              whiteSpace: "pre-wrap",
              ...(expanded
                ? {}
                : { display: "-webkit-box", WebkitLineClamp: 12, WebkitBoxOrient: "vertical", overflow: "hidden" }),
            }}
          >
            {description}
          </Typography>
          <Button size="small" variant="text" onClick={() => setExpanded((value) => !value)} sx={{ mt: 0.5, px: 0 }}>
            {expanded ? "Show less" : "Show more"}
          </Button>
        </Box>
      )}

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
