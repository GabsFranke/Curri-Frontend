"use client";

import React, { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR, { useSWRConfig } from "swr";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { FeedItem, JobListing, TailorCvRequest, TailorCvResponse } from "@/types/jobs.types";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import JobsDialog, { jobsPaperSx, thinScrollbarSx, useDialogMount } from "@/components/jobs/JobsDialog";
import type { InvokeAgentPayload } from "@/lib/apiClient";
import { tailorPosting } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";
import { getJobsErrorCode, getJobsErrorMessage, needsFullDescription } from "@/lib/jobs/jobUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { Template } from "@/types/style.types";
import { usePostingDescription } from "../hooks/usePostingDescription";
import { CollapsedFullDescriptionField, SAVE_DESCRIPTION_FAILED, fullDescriptionError } from "./FullDescriptionField";

/** SWR key of the user's CV list (shared with the My CVs view). */
export const CV_LIST_KEY = "/api/v1/cvs?page=1&limit=100";

const CV_NAME_MAX_LENGTH = 120;

/** Menu of the jobs dialogs' selects: the jobs paper look (D2, D3). */
export const JOBS_SELECT_MENU_PROPS = { slotProps: { paper: { sx: jobsPaperSx } } } as const;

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

/** "Senior Engineer at Acme", or the title alone. */
export const describeJob = (job: Pick<JobListing, "title" | "company">): string =>
  job.company ? `${job.title} at ${job.company}` : job.title;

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

const defaultCvName = (job: JobListing): string => describeJob(job).slice(0, CV_NAME_MAX_LENGTH);

function buildAgentMessage(jobTitle: string, companyName: string): string {
  if (jobTitle && companyName) return `Tailor my CV for the ${jobTitle} role at ${companyName}`;
  if (jobTitle) return `Tailor my CV for the ${jobTitle} role`;
  if (companyName) return `Tailor my CV for a position at ${companyName}`;
  return "Tailor my CV for this job opportunity";
}

/** A template preview is known (signed URL or stored preview): the picker can show thumbnails. */
const hasPreview = (template: Template) => Boolean(template.thumbnailUrl || template.preview_image_url);

/** Picker layout in px: padding inside the border, gap between thumbnails, name under each one. */
const PICKER_PADDING = 8;
const PICKER_GAP = 12;
const PICKER_CAPTION = 26;

/**
 * Height of one whole row of `columns` A4 thumbnails (210 x 297) with their
 * names, padding included, from the width of the bordered box (`cqw`): the
 * box shows whole rows and scrolls to the next ones.
 */
const pickerRowHeight = (columns: number) =>
  `calc((100cqw - ${2 * PICKER_PADDING + (columns - 1) * PICKER_GAP}px) / ${columns} * 297 / 210 + ${
    PICKER_CAPTION + 2 * PICKER_PADDING
  }px)`;

interface TemplatePickerProps {
  templates: Template[];
  value: string;
  onChange: (templateId: string) => void;
  disabled?: boolean;
  labelId: string;
}

/**
 * Template thumbnails as a radio group in a bordered box that shows one whole
 * row (3 thumbnails, 4 from `sm`) and scrolls to the rest: one tab stop (the
 * chosen template), arrow keys, Home and End move the choice, Space and Enter
 * choose the focused one. The chosen thumbnail is outlined in the primary
 * colour.
 */
function TemplatePicker({ templates, value, onChange, disabled = false, labelId }: TemplatePickerProps) {
  const radiosRef = useRef<Array<HTMLDivElement | null>>([]);
  const current = Math.max(0, templates.findIndex((template) => template.id === value));

  const choose = (index: number) => {
    const next = (index + templates.length) % templates.length;
    onChange(templates[next].id);
    radiosRef.current[next]?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    if (disabled) return;
    const moves: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      Home: 0,
      End: templates.length - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      choose(moves[event.key]);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      onChange(templates[index].id);
    }
  };

  return (
    <Box sx={{ border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden", containerType: "inline-size" }}>
      <Box
        role="radiogroup"
        aria-labelledby={labelId}
        sx={[
          {
            display: "grid",
            gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
            gap: `${PICKER_GAP}px`,
            p: `${PICKER_PADDING}px`,
            maxHeight: { xs: pickerRowHeight(3), sm: pickerRowHeight(4) },
            overflowY: "auto",
            overscrollBehavior: "contain",
          },
          thinScrollbarSx,
          // Scroll shadows: an edge shades only while more rows are past it (the "local"
          // covers travel with the rows and hide each shadow at its end of the list).
          (theme) => {
            const paper = theme.palette.background.paper;
            const shade = alpha(theme.palette.text.primary, 0.25);
            return {
              background: [
                `linear-gradient(${paper}, ${alpha(paper, 0)}) top / 100% 16px no-repeat local`,
                `linear-gradient(${alpha(paper, 0)}, ${paper}) bottom / 100% 16px no-repeat local`,
                `radial-gradient(farthest-side at 50% 0, ${shade}, transparent) top / 100% 10px no-repeat scroll`,
                `radial-gradient(farthest-side at 50% 100%, ${shade}, transparent) bottom / 100% 10px no-repeat scroll`,
                paper,
              ].join(", "),
            };
          },
        ]}
      >
        {templates.map((template, index) => {
          const selected = index === current;
          return (
            <Box
              key={template.id}
              ref={(element: HTMLDivElement | null) => {
                radiosRef.current[index] = element;
              }}
              role="radio"
              aria-checked={selected}
              aria-label={template.name}
              aria-disabled={disabled || undefined}
              tabIndex={selected && !disabled ? 0 : -1}
              onClick={() => {
                if (!disabled) onChange(template.id);
              }}
              onKeyDown={(event) => handleKeyDown(event, index)}
              sx={{
                minWidth: 0,
                borderRadius: 1,
                opacity: disabled ? 0.6 : 1,
                // A4 thumbnails instead of the component's fixed height.
                "& .MuiCard-root": {
                  height: "auto",
                  aspectRatio: "210 / 297",
                  cursor: disabled ? "default" : "pointer",
                },
                "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              <TemplateThumbnail template={template} selected={selected} showActions={false} size="small" />
              <Typography
                variant="body2"
                noWrap
                sx={{ mt: 0.75, lineHeight: "20px", textAlign: "center", fontWeight: selected ? 600 : 400 }}
              >
                {template.name}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

interface TailorCvDialogContentProps extends TailorCvDialogProps {
  /** The close transition ended: the content can go. */
  onExited: () => void;
}

function TailorCvDialogContent({
  open,
  item,
  onClose,
  forceNew = false,
  onTailored,
  onExited,
}: TailorCvDialogContentProps) {
  const { job } = item;
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const id = useId();
  const templateLabelId = `${id}-template`;
  const aiCaptionId = `${id}-ai`;

  // Agent start, mirroring CVGeneratorPanel.
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const createSessionWithInitialAction = useChatSessionStore(
    (state) => state.createSessionWithInitialAction
  );
  const addJobToContext = useChatContextStore((state) => state.addJobToContext);
  const { modelGroup, fastModelId, qualityModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId);

  const {
    templates,
    isLoading: templatesLoading,
    error: templatesError,
    mutate: refreshTemplates,
  } = useTemplates({ limit: 100 });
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
    setSubmitting(true);
    try {
      if (offerDescription && !descriptionSaved && description.trim()) {
        try {
          await saveDescription(item.postingId, description);
        } catch (error) {
          setDescriptionError(getJobsErrorMessage(error, SAVE_DESCRIPTION_FAILED));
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
      // The chosen CV or template is gone: the lists load again without it, and a
      // hand-picked choice is dropped so the next try uses the default one.
      const code = getJobsErrorCode(error);
      if (code === "CV_NOT_FOUND") {
        setCvChoice(null);
        void mutate(isCvListKey, undefined, { revalidate: true });
      } else if (code === "TEMPLATE_NOT_FOUND") {
        setTemplateChoice(null);
        void refreshTemplates();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const locked = submitting || tailored !== null;
  const submitLabel = tailored ? "Open CV" : mode === "new" ? "Create CV" : "Use this CV";

  const renderTemplates = () => {
    if (templatesLoading) {
      return <CircularProgress size={24} aria-label="Loading templates" sx={{ alignSelf: "center" }} />;
    }
    if (templatesError) {
      return <Alert severity="error">Could not load templates. Close the dialog and try again.</Alert>;
    }
    if (templates.length === 0) return <Alert severity="info">No templates available yet.</Alert>;
    if (templates.some(hasPreview)) {
      return (
        <Box>
          <Typography id={templateLabelId} variant="subtitle2" component="h3" sx={{ mb: 1 }}>
            Template
          </Typography>
          <TemplatePicker
            templates={templates}
            value={templateId}
            onChange={setTemplateChoice}
            disabled={locked}
            labelId={templateLabelId}
          />
        </Box>
      );
    }
    // No previews to show: the names in a select.
    return (
      <TextField
        select
        fullWidth
        label="Template"
        value={templateId}
        onChange={(event) => setTemplateChoice(event.target.value)}
        disabled={locked}
        slotProps={{ select: { MenuProps: JOBS_SELECT_MENU_PROPS } }}
      >
        {templates.map((template) => (
          <MenuItem key={template.id} value={template.id}>
            {template.name}
          </MenuItem>
        ))}
      </TextField>
    );
  };

  const renderExistingCv = () => {
    if (cvsLoading) return <CircularProgress size={24} aria-label="Loading your CVs" sx={{ alignSelf: "center" }} />;
    if (cvsError) return <Alert severity="error">Could not load your CVs. Close the dialog and try again.</Alert>;
    if (cvList.length === 0) {
      return <Alert severity="info">You have no CVs yet. Create a new one from a template instead.</Alert>;
    }
    return (
      <TextField
        select
        fullWidth
        label="CV"
        value={cvId}
        onChange={(event) => setCvChoice(event.target.value)}
        disabled={locked}
        helperText="The job title, company, description and link are written onto this CV."
        slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true, MenuProps: JOBS_SELECT_MENU_PROPS } }}
      >
        <MenuItem value="" disabled>
          Choose a CV
        </MenuItem>
        {cvList.map((cv) => (
          <MenuItem key={cv.id} value={cv.id}>
            {getCvLabel(cv)}
          </MenuItem>
        ))}
      </TextField>
    );
  };

  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      busy={submitting}
      title="Tailor your CV"
      subtitle={describeJob(job)}
      slotProps={{ transition: { onExited } }}
      actions={
        <>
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
        </>
      }
    >
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        color="primary"
        value={mode}
        onChange={(_event, value: TailorMode | null) => {
          if (value) setMode(value);
        }}
        disabled={locked}
        aria-label="Tailor target"
      >
        <ToggleButton value="new">New CV</ToggleButton>
        <ToggleButton value="existing">Existing CV</ToggleButton>
      </ToggleButtonGroup>

      {mode === "new" ? (
        <>
          {renderTemplates()}
          <TextField
            fullWidth
            label="CV name (optional)"
            value={cvName}
            placeholder={defaultCvName(job)}
            onChange={(event) => setCvName(event.target.value)}
            disabled={locked}
            slotProps={{ htmlInput: { maxLength: CV_NAME_MAX_LENGTH }, inputLabel: { shrink: true } }}
          />
        </>
      ) : (
        renderExistingCv()
      )}

      {offerDescription && !tailored && (
        descriptionSaved ? (
          <Typography variant="body2" color="text.secondary">
            Full description saved. It is written onto the CV and used for tailoring.
          </Typography>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography variant="body2" color="text.secondary">
              This job only has a short description.
            </Typography>
            <CollapsedFullDescriptionField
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
          labelPlacement="start"
          control={
            <Switch
              checked={tailorWithAi}
              onChange={(event) => setTailorWithAi(event.target.checked)}
              disabled={submitting}
              // Replaces the default input props, so the switch role is restated.
              slotProps={{ input: { role: "switch", "aria-describedby": aiCaptionId } }}
            />
          }
          label="Tailor the content with AI"
          sx={{ width: "100%", justifyContent: "space-between", mx: 0, "& .MuiFormControlLabel-label": { fontWeight: 500 } }}
        />
        <Typography id={aiCaptionId} variant="caption" color="text.secondary" component="p">
          Uses AI credits. The assistant opens in the chat panel.
        </Typography>
      </Box>

      {tailored && (
        <Alert severity="info">
          Your CV &quot;{tailored.cvName}&quot; is ready. Retry, or turn off AI tailoring to open it as is.
        </Alert>
      )}
    </JobsDialog>
  );
}

/**
 * Tailor CV dialog (D4): writes the job onto a new CV (from a template, picked
 * by its thumbnail) or an existing CV, optionally starts AI tailoring in the
 * chat panel, then opens the CV. For a job that only has a short description,
 * the user can paste its full text (behind a link), which is saved first and
 * then used for the CV. Unless `forceNew`, the server returns the CV already
 * tailored for this job (`reused`) and the dialog just opens it. On failure it
 * stays open so the user can retry; it cannot be closed while a request runs.
 */
export default function TailorCvDialog(props: TailorCvDialogProps) {
  const { mounted, onExited, session } = useDialogMount(props.open);
  return mounted ? <TailorCvDialogContent key={session} {...props} onExited={onExited} /> : null;
}
