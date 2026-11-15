"use client";

import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import WorkOutlineIcon from "@mui/icons-material/WorkOutlined";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EmptyState from "@/components/ui/EmptyState";
import { ErrorAlert } from "@/components/ui/ErrorComponents";
import MatchRing from "@/components/ui/MatchRing";
import CompanyTile from "@/components/jobs/CompanyTile";
import JobFactChips from "@/components/jobs/JobFactChips";
import { requirementChipEntries } from "@/components/jobs/JobRequirementChips";
import { usePostingDetail } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import { getPathname } from "@/i18n/navigation";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { isHttpUrl } from "@/lib/jobs/jobUtils";
import { postingKeywords } from "./jobKeywords";
import JobDescription from "./JobDescription";
import { RequirementRow } from "./RequirementRow";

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
  const t = useTranslations("cv.jobTab");
  const locale = useLocale();
  const { job_title: storedTitle, company_name: storedCompany, job_description: description, job_post_url: storedUrl } = cv;
  const { item, error: postingError, notFound, refresh } = usePostingDetail(cv.posting_id ?? null);

  const title = item?.job.title || storedTitle;
  const company = item?.job.company || storedCompany;
  const url = item?.job.url || storedUrl;

  if (!title && !company && !description) {
    return (
      <EmptyState
        icon={<WorkOutlineIcon />}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={{ label: t("emptyAction"), href: getPathname({ href: SHELL_PATHS.jobs, locale }) }}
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
          <CompanyTile name={company} size={32} />
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {company && (
            <Typography
              variant="caption"
              component="p"
              sx={{
                color: "text.secondary",
                fontWeight: item ? 600 : undefined
              }}>
              {company}
              {item?.job.location ? ` · ${item.job.location}` : ""}
            </Typography>
          )}
          <Typography variant="h6" component="h2">
            {title || t("job")}
          </Typography>
        </Box>
        <AddToChatButton
          item={{
            id: `job-${title ?? ""}-${company ?? ""}`,
            type: "job",
            data: { jobTitle: title, companyName: company, jobDescription: description ?? "", jobPostUrl: url },
            label: title || company || t("job"),
          }}
        />
      </Box>

      {postingError && !notFound && !item && (
        <ErrorAlert message={t("loadFailed")} onRetry={() => void refresh()} />
      )}

      {item && <JobFactChips job={item.job} requirements={item.requirements} showSkills={false} />}

      {match && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <MatchRing score={match.overall} />
          {match.summary && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {match.summary}
            </Typography>
          )}
        </Box>
      )}

      {requirements.length > 0 && (
        <>
          <Box>
            <Typography
              variant="eyebrow"
              component="h3"
              sx={{
                color: "text.secondary",
                mb: 1
              }}>
              {t("requirements")}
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
                {t("requirementsMet")}
              </Typography>
              <Typography variant="body2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 500 })}>
                {t("metOfTotal", { met: metCount, total: requirements.length })}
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

      {description && <JobDescription text={description} />}

      {url && isHttpUrl(url) && (
        <Button
          size="small"
          variant="outlined"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          startIcon={<OpenInNewIcon fontSize="small" />}
          sx={{ alignSelf: "flex-start" }}
        >
          {t("viewPosting")}
        </Button>
      )}
    </>
  );
}
