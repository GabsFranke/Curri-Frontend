"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import useSWR, { useSWRConfig } from "swr";
import { Alert, Box, Button, Chip, CircularProgress, Collapse, Skeleton, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import {
  CheckCircleOutlined as FinalizeIcon,
  ExpandMore as ExpandMoreIcon,
  FileDownloadOutlined as DownloadIcon,
  FileOpenOutlined as FileOpenIcon,
  LocalOfferOutlined as TagIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import CVPagePreview from "../cv-gallery/CVPagePreview";
import { STATUS_DOT_COLORS, statusLabels } from "../cv-gallery/groupCvs";
import EditableField from "../cv-management/EditableField";
import { cvPath } from "../cv-management/cvRoutes";
import { swrFetcher } from "@/lib/swrFetchers";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/hooks/useApiClient";
import { useCvActions } from "@/hooks/useCvActions";
import { isCvListKey } from "@/hooks/useCvList";
import { APPLICATIONS_KEY } from "@/hooks/useApplications";
import { useSnackbar } from "@/hooks/useSnackbar";

/** A visible ring on keyboard focus, for the card's buttons. */
const focusRingSx = {
  "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
} as const;

/** The CV's actions: small labeled outlined buttons. */
const actionButtonSx = { flexShrink: 0, whiteSpace: "nowrap", borderColor: "divider", height: 30, ...focusRingSx } as const;

/** The banner: one line on the paper, its job details folding out under it. */
const bannerSx = (theme: Theme) => ({
  border: 1,
  borderColor: "divider",
  borderRadius: `${theme.tokens.radius.md}px`,
  bgcolor: "background.paper",
  overflow: "hidden",
});

/** The CV fields the card edits. */
type CvField = "cv_name" | "job_title" | "company_name" | "job_post_url" | "job_description";

/**
 * One CV's metadata (`GET /cvs/:id`, the card's data), loaded once.
 * `notFound` once the server says the CV is not there (deleted).
 */
export function useCvMetadata(cvId: string | null) {
  const { data, error, isLoading, mutate } = useSWR<CvMetadata>(
    cvId ? `/api/v1/cvs/${cvId}` : null,
    swrFetcher as (url: string) => Promise<CvMetadata>,
    { revalidateOnFocus: false, revalidateOnReconnect: false, shouldRetryOnError: false }
  );
  return {
    cv: data,
    error: error as unknown,
    isLoading,
    notFound: error instanceof ApiError && error.statusCode === 404,
    refresh: () => mutate(),
  };
}

/**
 * CVHeaderCard Component
 *
 * The CV the Applications page is filtered to, as a one-line banner: a small
 * page, its name (edited in place), its status and job, then Job details,
 * Open CV, and Finalize PDF until it is finalized or Download PDF after. Job
 * details (job title, company, job post URL, description and tags) fold out
 * under the line, each edited in place. It wraps on a narrow page.
 */
export default function CVHeaderCard({ cvId }: { cvId: string }) {
  const t = useTranslations("app.applications.cvCard");
  const tCv = useTranslations("cv");
  const locale = useLocale();
  const router = useRouter();
  const detailsId = useId();
  const { mutate } = useSWRConfig();
  const { patchCvMetadata } = useApiClient();
  const { downloadCv, finalizeCv } = useCvActions();
  const { showSnackbar } = useSnackbar();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const { cv, isLoading, refresh: refreshCv } = useCvMetadata(cvId);

  if (isLoading && !cv) {
    return (
      <Box sx={[bannerSx, { display: "flex", alignItems: "center", gap: 1.5, px: 1.5, py: 1 }]}>
        <Skeleton variant="rectangular" sx={{ width: 24, height: 32, borderRadius: 0.5, flexShrink: 0 }} />
        <Skeleton variant="text" width="30%" />
        <Skeleton variant="text" width="20%" sx={{ mr: "auto" }} />
        <Skeleton variant="rounded" width={90} height={30} />
        <Skeleton variant="rounded" width={110} height={30} />
      </Box>
    );
  }

  // A failed refetch keeps the CV in hand (SWR retries on its own): only a CV that never loaded shows the alert.
  if (!cv) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refreshCv()} sx={{ fontWeight: 600 }}>
            {t("retry")}
          </Button>
        }
      >
        {t("loadFailed")}
      </Alert>
    );
  }

  const handleUpdateField = (field: CvField) => async (value: string) => {
    try {
      await patchCvMetadata(cvId, { [field]: value || null });
      // The CV here and in the CV lists; a new name also shows on its applications.
      await mutate(isCvListKey);
      if (field === "cv_name") void mutate(APPLICATIONS_KEY);
    } catch (updateError) {
      showSnackbar(t("saveFailed", { field }), "error");
      throw updateError;
    }
  };

  const handleFinalize = async () => {
    setIsFinalizing(true);
    try {
      await finalizeCv(cvId);
      await refreshCv();
    } catch {
      // finalizeCv says what went wrong.
    } finally {
      setIsFinalizing(false);
    }
  };

  const statusLabel = cv.status ? (statusLabels({ t: tCv, locale })[cv.status] ?? cv.status) : null;
  const jobLine = cv.job_title && cv.company_name ? t("jobAtCompany", { job: cv.job_title, company: cv.company_name }) : (cv.job_title || cv.company_name || "");

  return (
    <Box component="section" aria-label={t("region")} sx={bannerSx}>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          columnGap: 1.5,
          rowGap: 0.75,
          minHeight: 48,
          px: 1.5,
          py: 0.75,
        }}
      >
        <CVPagePreview cv={cv} size="small" sx={{ width: 24, flexShrink: 0 }} />
        <Box sx={{ minWidth: 0, maxWidth: "100%", mx: -0.5, "& .MuiTypography-root": { fontWeight: 600 } }}>
          <EditableField
            label={t("cvName")}
            hideLabel
            value={cv.cv_name || ""}
            onSave={handleUpdateField("cv_name")}
            placeholder={t("cvNamePlaceholder")}
            variant="body2"
            emptyText={t("untitledCv")}
          />
        </Box>
        {(statusLabel || jobLine) && (
          <Typography
            variant="body2"
            title={jobLine || undefined}
            sx={{
              color: "text.secondary",
              flex: "1 1 12rem",
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap"
            }}>
            {statusLabel && cv.status && (
              <>
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    display: "inline-block",
                    width: 7,
                    height: 7,
                    mr: 0.75,
                    borderRadius: "50%",
                    verticalAlign: "middle",
                    bgcolor: STATUS_DOT_COLORS[cv.status] ?? "text.disabled",
                  }}
                />
                <span>{statusLabel}</span>
              </>
            )}
            {statusLabel && jobLine && " · "}
            {jobLine && <span>{jobLine}</span>}
          </Typography>
        )}
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, ml: "auto" }}>
          <Button
            size="small"
            onClick={() => setDetailsOpen(!detailsOpen)}
            aria-expanded={detailsOpen}
            aria-controls={detailsId}
            endIcon={
              <ExpandMoreIcon
                sx={(theme) => ({
                  transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                  transform: detailsOpen ? "rotate(180deg)" : "none",
                })}
              />
            }
            sx={{ color: "text.secondary", height: 30, ...focusRingSx }}
          >
            {t("jobDetails")}
          </Button>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={<FileOpenIcon />}
            onClick={() => router.push(cvPath(cvId))}
            sx={actionButtonSx}
          >
            {t("openCv")}
          </Button>
          {/* Finalize while not finalized, Download once finalized */}
          {cv.status !== CvStatus.FINALIZED ? (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={isFinalizing ? <CircularProgress size={14} color="inherit" /> : <FinalizeIcon />}
              onClick={() => void handleFinalize()}
              disabled={isFinalizing}
              sx={actionButtonSx}
            >
              {t("finalizePdf")}
            </Button>
          ) : (
            <Button
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<DownloadIcon />}
              onClick={() => void downloadCv(cvId)}
              sx={actionButtonSx}
            >
              {t("downloadPdf")}
            </Button>
          )}
        </Box>
      </Box>

      {/* Job details: the CV's job fields, editable */}
      <Collapse in={detailsOpen} timeout={300}>
        <Box id={detailsId} sx={{ px: 2, pt: 1.5, pb: 2, borderTop: 1, borderColor: "divider" }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              columnGap: 2,
            }}
          >
            <EditableField
              label={t("jobTitle")}
              value={cv.job_title || ""}
              onSave={handleUpdateField("job_title")}
              placeholder={t("jobTitlePlaceholder")}
              emptyText={t("noJobTitle")}
            />
            <EditableField
              label={t("company")}
              value={cv.company_name || ""}
              onSave={handleUpdateField("company_name")}
              placeholder={t("companyPlaceholder")}
              emptyText={t("noCompany")}
            />
            <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
              <EditableField
                label={t("jobPostUrl")}
                value={cv.job_post_url || ""}
                onSave={handleUpdateField("job_post_url")}
                placeholder="https://..."
                emptyText={t("noUrl")}
                isUrl
              />
            </Box>
            <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
              <EditableField
                label={t("jobDescription")}
                value={cv.job_description || ""}
                onSave={handleUpdateField("job_description")}
                placeholder={t("jobDescriptionPlaceholder")}
                multiline
                rows={3}
                emptyText={t("noJobDescription")}
              />
            </Box>
          </Box>

          {cv.tags && cv.tags.length > 0 && (
            <Box sx={{ px: 0.5 }}>
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary",
                  mb: 0.75,
                  display: "block"
                }}>
                {t("tags")}
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                {cv.tags.map((tag: string) => (
                  <Chip key={tag} label={tag} size="small" variant="outlined" icon={<TagIcon />} />
                ))}
              </Box>
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}
