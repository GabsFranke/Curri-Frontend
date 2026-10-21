"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR, { useSWRConfig } from "swr";
import { Alert, Box, Button, Card, Chip, CircularProgress, Collapse, Skeleton, Typography } from "@mui/material";
import {
  CheckCircleOutline as FinalizeIcon,
  ExpandMore as ExpandMoreIcon,
  FileDownloadOutlined as DownloadIcon,
  FileOpenOutlined as FileOpenIcon,
  LocalOfferOutlined as TagIcon,
} from "@mui/icons-material";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import CVPagePreview from "../cv-gallery/CVPagePreview";
import { STATUS_DOT_COLORS, STATUS_LABELS } from "../cv-gallery/groupCvs";
import EditableField from "../cv-management/EditableField";
import { cvPath } from "../cv-management/cvRoutes";
import { toolbarButtonSx } from "../views/jobs-for-you/components/SortMenuButton";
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

/** The CV's actions: labeled outlined buttons, as the Jobs For You toolbar. */
const actionButtonSx = [toolbarButtonSx, focusRingSx];

/** The CV fields the card edits. */
type CvField = "cv_name" | "job_title" | "company_name" | "job_post_url" | "job_description";

const FIELD_NAMES: Record<CvField, string> = {
  cv_name: "CV name",
  job_title: "job title",
  company_name: "company",
  job_post_url: "job post URL",
  job_description: "job description",
};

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
 * The CV the Applications page is filtered to: its page, its name (edited in
 * place), its status and job, Open CV, Finalize PDF until it is finalized
 * and Download PDF after, and its job details (job title, company, job post
 * URL, description and tags) behind a disclosure, each edited in place.
 */
export default function CVHeaderCard({ cvId }: { cvId: string }) {
  const router = useRouter();
  const detailsId = useId();
  const { mutate } = useSWRConfig();
  const { patchCvMetadata } = useApiClient();
  const { downloadCv, finalizeCv } = useCvActions();
  const { showSnackbar } = useSnackbar();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const { cv, error, isLoading, refresh: refreshCv } = useCvMetadata(cvId);

  if (isLoading && !cv) {
    return (
      <Card variant="outlined" sx={{ p: 2, display: "flex", gap: 2 }}>
        <Skeleton variant="rectangular" sx={{ width: 88, height: 118, borderRadius: 1, flexShrink: 0 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Skeleton variant="text" width="60%" height={32} />
          <Skeleton variant="text" width="40%" />
          <Box sx={{ display: "flex", gap: 1, mt: 1.5 }}>
            <Skeleton variant="rounded" width={100} height={36} />
            <Skeleton variant="rounded" width={130} height={36} />
          </Box>
        </Box>
      </Card>
    );
  }

  if (error || !cv) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refreshCv()} sx={{ fontWeight: 600 }}>
            Retry
          </Button>
        }
      >
        Could not load this CV. Please try again.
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
      showSnackbar(`Could not save the ${FIELD_NAMES[field]}. Please try again.`, "error");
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

  const statusLabel = cv.status ? (STATUS_LABELS[cv.status] ?? cv.status) : null;
  const jobLine = [cv.job_title, cv.company_name].filter(Boolean).join(" at ");

  return (
    <Card variant="outlined">
      {/* The page beside the name; on a phone the actions take the card's width under both */}
      <Box sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: { xs: 1.5, sm: 2 }, p: 2 }}>
        <Box sx={{ gridRow: { sm: "span 2" }, alignSelf: "start", p: 1, bgcolor: "action.hover", borderRadius: 1 }}>
          <CVPagePreview cv={cv} size="small" sx={{ width: { xs: 56, sm: 72 } }} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ mx: -0.5 }}>
            <EditableField
              label="CV name"
              hideLabel
              value={cv.cv_name || ""}
              onSave={handleUpdateField("cv_name")}
              placeholder="Enter CV name..."
              variant="h6"
              emptyText="Untitled CV"
            />
          </Box>
          {(statusLabel || jobLine) && (
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
              {statusLabel && cv.status && (
                <>
                  <Box
                    component="span"
                    aria-hidden
                    sx={{
                      display: "inline-block",
                      width: 8,
                      height: 8,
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
        </Box>

        <Box sx={{ gridColumn: { xs: "1 / -1", sm: "auto" }, minWidth: 0 }}>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 1.5 }}>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<FileOpenIcon />}
              onClick={() => router.push(cvPath(cvId))}
              sx={actionButtonSx}
            >
              Open CV
            </Button>
            {/* Finalize while not finalized, Download once finalized */}
            {cv.status !== CvStatus.FINALIZED ? (
              <Button
                variant="outlined"
                color="inherit"
                startIcon={isFinalizing ? <CircularProgress size={16} color="inherit" /> : <FinalizeIcon />}
                onClick={() => void handleFinalize()}
                disabled={isFinalizing}
                sx={actionButtonSx}
              >
                Finalize PDF
              </Button>
            ) : (
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<DownloadIcon />}
                onClick={() => void downloadCv(cvId)}
                sx={actionButtonSx}
              >
                Download PDF
              </Button>
            )}
          </Box>

          <Button
            size="small"
            onClick={() => setDetailsOpen(!detailsOpen)}
            aria-expanded={detailsOpen}
            aria-controls={detailsId}
            endIcon={
              <ExpandMoreIcon
                sx={{ transition: "transform 0.2s ease-in-out", transform: detailsOpen ? "rotate(180deg)" : "none" }}
              />
            }
            sx={{ mt: 1, ml: -1, color: "text.secondary", ...focusRingSx }}
          >
            Job details
          </Button>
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
              // EditableField sets its labels in capitals; here they read in sentence case.
              "& .MuiTypography-caption": { textTransform: "none", letterSpacing: 0, fontSize: "0.75rem" },
            }}
          >
            <EditableField
              label="Job title"
              value={cv.job_title || ""}
              onSave={handleUpdateField("job_title")}
              placeholder="e.g., Senior Software Engineer"
              emptyText="No job title"
            />
            <EditableField
              label="Company"
              value={cv.company_name || ""}
              onSave={handleUpdateField("company_name")}
              placeholder="e.g., Acme Corp"
              emptyText="No company"
            />
            <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
              <EditableField
                label="Job post URL"
                value={cv.job_post_url || ""}
                onSave={handleUpdateField("job_post_url")}
                placeholder="https://..."
                emptyText="No URL"
                isUrl
              />
            </Box>
            <Box sx={{ gridColumn: { xs: "1", md: "1 / -1" } }}>
              <EditableField
                label="Job description"
                value={cv.job_description || ""}
                onSave={handleUpdateField("job_description")}
                placeholder="Paste the job description here..."
                multiline
                rows={3}
                emptyText="No job description"
              />
            </Box>
          </Box>

          {cv.tags && cv.tags.length > 0 && (
            <Box sx={{ px: 0.5 }}>
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.75, display: "block" }}>
                Tags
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
    </Card>
  );
}
