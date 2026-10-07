"use client";

import React, { useRef, useState } from "react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import useSWR, { useSWRConfig } from "swr";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  Link,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import type { JobListing, TailorCvRequest, TailorCvResponse } from "@/types/jobs.types";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import type { InvokeAgentPayload } from "@/lib/apiClient";
import { tailorCv } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";
import { formatCurrencyValue } from "@/lib/formatters";
import {
  getJobsErrorMessage,
  jobKey,
  parseInsufficientFunds,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

/** SWR key of the user's CV list (shared with the My CVs view). */
export const CV_LIST_KEY = "/api/v1/cvs?page=1&limit=100";

const CV_NAME_MAX_LENGTH = 120;

// CVs tailored in this browser session, keyed by `${source}:${jobId}`, so
// Apply can preselect the CV the user just tailored for that job.
const tailoredCvIds = new Map<string, string>();

export function rememberTailoredCv(job: JobListing, cvId: string): void {
  tailoredCvIds.set(jobKey(job), cvId);
}

/**
 * The CV to preselect for a job: the one tailored for it in this session,
 * else a CV whose `job_post_url` is the job's URL, else none ("").
 */
export function getPreferredCvId(cvs: CvMetadata[] | undefined, job: JobListing): string {
  if (!cvs || cvs.length === 0) return "";
  const remembered = tailoredCvIds.get(jobKey(job));
  if (remembered && cvs.some((cv) => cv.id === remembered)) return remembered;
  if (!job.url) return "";
  return cvs.find((cv) => cv.job_post_url === job.url)?.id ?? "";
}

export const getCvLabel = (cv: CvMetadata): string => cv.cv_name?.trim() || "Untitled CV";

/** Matches the CV list revalidation used by `useUiActionHandler` (FOCUS_CV). */
export const isCvListKey = (key: unknown): boolean =>
  typeof key === "string" && key.startsWith("/api/v1/cvs");

type TailorMode = "new" | "existing";

export interface TailorCvDialogProps {
  open: boolean;
  job: JobListing;
  onClose: () => void;
  /** Called once the CV exists with the job fields written to it. */
  onTailored?: (result: TailorCvResponse) => void;
}

const defaultCvName = (job: JobListing): string =>
  (job.company ? `${job.title} at ${job.company}` : job.title).slice(0, CV_NAME_MAX_LENGTH);

function buildAgentMessage(jobTitle: string, companyName: string): string {
  if (jobTitle && companyName) return `Tailor my CV for the ${jobTitle} role at ${companyName}`;
  if (jobTitle) return `Tailor my CV for the ${jobTitle} role`;
  if (companyName) return `Tailor my CV for a position at ${companyName}`;
  return "Tailor my CV for this job opportunity";
}

interface TailorCvDialogContentProps extends Omit<TailorCvDialogProps, "open"> {
  /** Set while a request is in flight, so backdrop and Escape do not close the dialog. */
  busyRef: React.RefObject<boolean>;
}

function TailorCvDialogContent({ job, onClose, onTailored, busyRef }: TailorCvDialogContentProps) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();

  // Agent start, mirroring CVGeneratorPanel.
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const addJobToContext = useChatContextStore((state) => state.addJobToContext);
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

  const { templates, isLoading: templatesLoading, error: templatesError } = useTemplates({ limit: 100 });
  const { data: cvs, error: cvsError, isLoading: cvsLoading } = useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs);

  const [mode, setMode] = useState<TailorMode>("new");
  const [templateChoice, setTemplateChoice] = useState<string | null>(null);
  const [cvChoice, setCvChoice] = useState<string | null>(null);
  const [cvName, setCvName] = useState("");
  const [tailorWithAi, setTailorWithAi] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [fundsError, setFundsError] = useState<InsufficientFundsInfo | null>(null);
  // Set once the backend has written the job onto a CV; a retry then only
  // repeats the remaining steps, so it never creates a second CV.
  const [tailored, setTailored] = useState<TailorCvResponse | null>(null);

  // Defaults until the user picks: the first template, the preferred CV.
  const templateId = templateChoice ?? templates[0]?.id ?? "";
  const cvId = cvChoice ?? getPreferredCvId(cvs, job);
  const cvList = cvs ?? [];

  const canSubmit =
    !submitting && (tailored !== null || (mode === "new" ? templateId !== "" : cvId !== ""));

  const startAiTailoring = (result: TailorCvResponse) => {
    const { jobTitle, companyName, jobDescription, jobPostUrl } = result.job;
    addJobToContext({
      jobTitle: jobTitle || undefined,
      companyName: companyName || undefined,
      jobDescription,
      jobPostUrl: jobPostUrl || undefined,
    });

    const payload: Omit<InvokeAgentPayload, "session_id"> = {
      target_agent_id: "application_coordinator",
      user_message: buildAgentMessage(jobTitle, companyName),
      model_group: modelGroup,
      provider: activeModel.provider || "openai",
      context: {
        cvId: result.cvId,
        jobTitle: jobTitle || undefined,
        companyName: companyName || undefined,
        jobDescription,
        jobPostUrl: jobPostUrl || undefined,
      },
    };

    createSessionWithInitialAction(payload);
    setChatDrawerOpen(true);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    busyRef.current = true;
    setSubmitting(true);
    setFundsError(null);
    try {
      let result = tailored;
      if (!result) {
        const trimmedName = cvName.trim();
        const body: TailorCvRequest =
          mode === "new"
            ? { templateId, ...(trimmedName ? { cvName: trimmedName } : {}) }
            : { cvId };
        result = await tailorCv(job.source, job.id, body);
        setTailored(result);
        rememberTailoredCv(job, result.cvId);
        onTailored?.(result);
        showSnackbar("CV ready", "success");
        void mutate(isCvListKey, undefined, { revalidate: true });
      }

      if (tailorWithAi) startAiTailoring(result);

      onClose();
      router.push(`/dashboard/my-cvs/${result.cvId}`);
    } catch (error) {
      const funds = parseInsufficientFunds(error);
      if (funds) {
        setFundsError(funds);
      } else {
        showSnackbar(getJobsErrorMessage(error, "Could not tailor your CV. Please try again."), "error");
      }
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  };

  const locked = submitting || tailored !== null;
  const submitLabel = tailored ? "Open CV" : mode === "new" ? "Create CV" : "Use this CV";

  return (
    <>
      <DialogTitle id="tailor-cv-dialog-title">Tailor your CV</DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          Tailoring for{" "}
          <Box component="strong" sx={{ color: "text.primary" }}>
            {job.title}
          </Box>
          {job.company && (
            <>
              {" "}at{" "}
              <Box component="strong" sx={{ color: "text.primary" }}>
                {job.company}
              </Box>
            </>
          )}
        </Typography>

        <Tabs
          value={mode}
          onChange={(_event, value: TailorMode) => setMode(value)}
          variant="fullWidth"
          aria-label="Tailor target"
        >
          <Tab value="new" label="Create new CV" disabled={locked} />
          <Tab value="existing" label="Use existing CV" disabled={locked} />
        </Tabs>

        {mode === "new" ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {templatesLoading ? (
              <CircularProgress size={24} aria-label="Loading templates" sx={{ alignSelf: "center" }} />
            ) : templatesError ? (
              <Alert severity="error">Could not load templates. Close the dialog and try again.</Alert>
            ) : templates.length === 0 ? (
              <Alert severity="info">No templates available yet.</Alert>
            ) : (
              <TextField
                select
                fullWidth
                label="Template"
                value={templateId}
                onChange={(event) => setTemplateChoice(event.target.value)}
                disabled={locked}
                slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              >
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </TextField>
            )}
            <TextField
              fullWidth
              label="CV name (optional)"
              value={cvName}
              placeholder={defaultCvName(job)}
              onChange={(event) => setCvName(event.target.value)}
              disabled={locked}
              slotProps={{ htmlInput: { maxLength: CV_NAME_MAX_LENGTH }, inputLabel: { shrink: true } }}
            />
          </Box>
        ) : cvsLoading ? (
          <CircularProgress size={24} aria-label="Loading your CVs" sx={{ alignSelf: "center" }} />
        ) : cvsError ? (
          <Alert severity="error">Could not load your CVs. Close the dialog and try again.</Alert>
        ) : cvList.length === 0 ? (
          <Alert severity="info">You have no CVs yet. Create a new one from a template instead.</Alert>
        ) : (
          <TextField
            select
            fullWidth
            label="CV"
            value={cvId}
            onChange={(event) => setCvChoice(event.target.value)}
            disabled={locked}
            helperText="The job title, company, description and link are written onto this CV."
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="" disabled>
              Choose a CV
            </option>
            {cvList.map((cv) => (
              <option key={cv.id} value={cv.id}>
                {getCvLabel(cv)}
              </option>
            ))}
          </TextField>
        )}

        <Box>
          <FormControlLabel
            control={
              <Checkbox
                checked={tailorWithAi}
                onChange={(event) => setTailorWithAi(event.target.checked)}
                disabled={submitting}
              />
            }
            label="Tailor content with AI now"
          />
          <FormHelperText sx={{ mt: 0 }}>
            Uses AI credits from your balance. The assistant opens in the chat panel and rewrites the CV for this job.
          </FormHelperText>
        </Box>

        {tailored && (
          <Alert severity="info">
            Your CV &quot;{tailored.cvName}&quot; is ready. Retry, or untick AI tailoring to open it as is.
          </Alert>
        )}

        {fundsError && (
          <Alert
            severity="warning"
            action={
              <Link component={NextLink} href="/dashboard/billing" color="inherit" underline="always">
                Add balance
              </Link>
            }
          >
            Insufficient balance
            {fundsError.shortfallCents !== null
              ? `: add at least $${formatCurrencyValue(fundsError.shortfallCents)} to continue.`
              : ". Add balance to continue."}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={!canSubmit}
          startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : undefined}
        >
          {submitLabel}
        </Button>
      </DialogActions>
    </>
  );
}

/**
 * Tailor CV dialog: writes the job onto a new CV (from a template) or an
 * existing CV, optionally starts AI tailoring in the chat panel, then opens
 * the CV. On failure it stays open so the user can retry.
 */
export default function TailorCvDialog({ open, job, onClose, onTailored }: TailorCvDialogProps) {
  const busyRef = useRef(false);
  const handleDialogClose = () => {
    if (!busyRef.current) onClose();
  };

  return (
    <Dialog open={open} onClose={handleDialogClose} fullWidth maxWidth="sm" aria-labelledby="tailor-cv-dialog-title">
      {open && <TailorCvDialogContent job={job} onClose={onClose} onTailored={onTailored} busyRef={busyRef} />}
    </Dialog>
  );
}
