"use client";

import React, { useRef, useState } from "react";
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
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import type { FeedItem, JobListing, TailorCvRequest, TailorCvResponse } from "@/types/jobs.types";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import type { InvokeAgentPayload } from "@/lib/apiClient";
import { tailorPosting } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";
import { getJobsErrorMessage, needsFullDescription } from "@/lib/jobs/jobUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import { usePostingDescription } from "../hooks/usePostingDescription";
import FullDescriptionField, { fullDescriptionError } from "./FullDescriptionField";

/** SWR key of the user's CV list (shared with the My CVs view). */
export const CV_LIST_KEY = "/api/v1/cvs?page=1&limit=100";

const CV_NAME_MAX_LENGTH = 120;

/**
 * The CV to preselect for a job: the one tailored for it (`state.tailoredCvId`),
 * else a CV whose `job_post_url` is the job's URL, else none ("").
 */
export function getPreferredCvId(
  cvs: CvMetadata[] | undefined,
  item: Pick<FeedItem, "job" | "state">
): string {
  if (!cvs || cvs.length === 0) return "";
  const { tailoredCvId } = item.state;
  if (tailoredCvId && cvs.some((cv) => cv.id === tailoredCvId)) return tailoredCvId;
  if (!item.job.url) return "";
  return cvs.find((cv) => cv.job_post_url === item.job.url)?.id ?? "";
}

export const getCvLabel = (cv: CvMetadata): string => cv.cv_name?.trim() || "Untitled CV";

/** Matches the CV list revalidation used by `useUiActionHandler` (FOCUS_CV). */
export const isCvListKey = (key: unknown): boolean =>
  typeof key === "string" && key.startsWith("/api/v1/cvs");

type TailorMode = "new" | "existing";

export interface TailorCvDialogProps {
  open: boolean;
  item: FeedItem;
  onClose: () => void;
  /** Skip the server's reuse of the CV already tailored for this job ("Tailor a new CV"). */
  forceNew?: boolean;
  /** Called once the CV exists with the job fields written to it (or the tailored CV was reused). */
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

function TailorCvDialogContent({ item, onClose, forceNew = false, onTailored, busyRef }: TailorCvDialogContentProps) {
  const { job } = item;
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
  // Set once the backend has written the job onto a CV; a retry then only
  // repeats the remaining steps, so it never creates a second CV.
  const [tailored, setTailored] = useState<TailorCvResponse | null>(null);

  // Optional full description of a job that only has a short one, saved before tailoring.
  const [offerDescription] = useState(() => needsFullDescription(item));
  const { save: saveDescription } = usePostingDescription();
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [descriptionSaved, setDescriptionSaved] = useState(false);

  // Defaults until the user picks: the first template, the preferred CV.
  const templateId = templateChoice ?? templates[0]?.id ?? "";
  const cvId = cvChoice ?? getPreferredCvId(cvs, item);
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
    const pastedError = descriptionSaved ? null : fullDescriptionError(description);
    setDescriptionError(pastedError);
    if (pastedError) return;
    busyRef.current = true;
    setSubmitting(true);
    try {
      if (offerDescription && !descriptionSaved && description.trim()) {
        try {
          await saveDescription(item.postingId, description);
        } catch (error) {
          setDescriptionError(getJobsErrorMessage(error, "Could not save the description. Please try again."));
          return;
        }
        setDescriptionSaved(true);
      }

      let result = tailored;
      if (!result) {
        const trimmedName = cvName.trim();
        const body: TailorCvRequest = {
          ...(mode === "new"
            ? { templateId, ...(trimmedName ? { cvName: trimmedName } : {}) }
            : { cvId }),
          ...(forceNew ? { forceNew: true } : {}),
        };
        result = await tailorPosting(item.postingId, body);
        setTailored(result);
        onTailored?.(result);
        if (result.reused) {
          showSnackbar("Opening your tailored CV", "info");
        } else {
          showSnackbar("CV ready", "success");
          void mutate(isCvListKey, undefined, { revalidate: true });
        }
      }

      // A reused CV was tailored before: open it without spending AI credits again.
      if (tailorWithAi && !result.reused) startAiTailoring(result);

      onClose();
      router.push(`/dashboard/my-cvs/${result.cvId}`);
    } catch (error) {
      // No step here can return a 402: the tailor endpoint is not billed, and the
      // AI run only starts when the chat window sends the queued initial message.
      // A 409 TAILOR_IN_PROGRESS gets its friendly message from getJobsErrorMessage.
      showSnackbar(getJobsErrorMessage(error, "Could not tailor your CV. Please try again."), "error");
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

        {offerDescription && !tailored && (
          descriptionSaved ? (
            <Typography variant="body2" color="text.secondary">
              Full description saved. It is written onto the CV and used for tailoring.
            </Typography>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              <Typography variant="body2" color="text.secondary">
                This job only has a short description. Paste its full text to tailor the CV to all of it (optional).
              </Typography>
              <FullDescriptionField
                label="Full description (optional)"
                value={description}
                onChange={(value) => {
                  setDescription(value);
                  setDescriptionError(null);
                }}
                error={descriptionError}
                disabled={submitting}
                minRows={4}
              />
            </Box>
          )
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
 * the CV. For a job that only has a short description, the user can paste
 * its full text, which is saved first and then used for the CV. Unless
 * `forceNew`, the server returns the CV already tailored for this job
 * (`reused`) and the dialog just opens it. On failure it stays open so the
 * user can retry.
 */
export default function TailorCvDialog({ open, item, onClose, forceNew, onTailored }: TailorCvDialogProps) {
  const busyRef = useRef(false);
  const handleDialogClose = () => {
    if (!busyRef.current) onClose();
  };

  return (
    <Dialog open={open} onClose={handleDialogClose} fullWidth maxWidth="sm" aria-labelledby="tailor-cv-dialog-title">
      {open && (
        <TailorCvDialogContent
          item={item}
          onClose={onClose}
          forceNew={forceNew}
          onTailored={onTailored}
          busyRef={busyRef}
        />
      )}
    </Dialog>
  );
}
