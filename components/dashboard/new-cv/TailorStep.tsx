"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useSWRConfig } from "swr";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import type { FeedItem, TailorCvRequest, TailorCvResponse } from "@/types/jobs.types";
import CvInstructionsField from "@/components/dashboard/chat/CvInstructionsField";
import { cvPath } from "@/components/dashboard/cv-management/cvRoutes";
import {
  JOBS_SELECT_MENU_PROPS,
  getCvLabel,
  getPreferredCvId,
} from "@/components/dashboard/views/jobs-for-you/components/cvOptions";
import {
  CollapsedFullDescriptionField,
  fullDescriptionError,
} from "@/components/dashboard/views/jobs-for-you/components/FullDescriptionField";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { usePostingDescription } from "@/components/dashboard/views/jobs-for-you/hooks/usePostingDescription";
import type { InvokeAgentPayload } from "@/lib/apiClient";
import { tailorPosting } from "@/lib/api/jobs";
import { hasInstructions, tailorCvMessage, withInstructions } from "@/lib/chat/cvAgentMessages";
import { getJobsErrorCode, getJobsErrorMessage, needsFullDescription } from "@/lib/jobs/jobUtils";
import { isCvListKey, useCvList } from "@/hooks/useCvList";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useUiStore } from "@/store/uiStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import BrowseTemplatesDialog from "@/components/dashboard/templates/gallery/BrowseTemplatesDialog";
import { useTemplatePicker } from "@/components/dashboard/templates/gallery/useTemplatePicker";
import TemplatePicker, { hasPreview } from "./TemplatePicker";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";

const CV_NAME_MAX_LENGTH = 120;

type TailorMode = "new" | "existing";

export interface TailorStepProps {
  item: FeedItem;
  /** The template to start with (`?templateId=`); the user's most used template otherwise. */
  initialTemplateId?: string | null;
}

/**
 * The Tailor step of the New CV page: the job is written onto a new CV (from
 * a template, picked by its thumbnail) or an existing CV (`POST
 * postings/:postingId/tailor`), AI tailoring starts in the chat panel, and
 * the CV's workspace opens. The user's optional instructions for the AI go
 * in the chat's first message. For a job that only has a short description,
 * the user can paste its full text, saved first and then used for the CV.
 * A job that already has a tailored CV gets a new one (`forceNew`); else the
 * server returns the CV already tailored for it (`reused`), which opens
 * without starting the AI unless the user wrote instructions. Errors show
 * under the button; the step stays so the user can retry. Once the CV's
 * workspace is on its way, every action stays off until the page changes.
 */
export default function TailorStep({ item, initialTemplateId = null }: TailorStepProps) {
  const t = useTranslations("cv.tailorStep");
  const tCommon = useTranslations("common");
  const tJobsForYou = useTranslations("jobsForYou");
  const jobs = useJobsText();
  const { job } = item;
  const forceNew = item.state.tailoredCvId !== null;
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const { showSnackbar } = useSnackbar();
  const id = useId();
  const headingId = `${id}-heading`;
  const templateLabelId = `${id}-template`;

  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const createSessionWithInitialAction = useChatSessionStore((state) => state.createSessionWithInitialAction);
  const { modelGroup, fastModelId, qualityModelId, bestModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId, bestModelId);

  const { data: cvs, error: cvsError, isLoading: cvsLoading } = useCvList();

  const [mode, setMode] = useState<TailorMode>("new");
  const [templateChoice, setTemplateChoice] = useState<string | null>(initialTemplateId);
  const [browsing, setBrowsing] = useState(false);
  const templatePicker = useTemplatePicker(templateChoice);
  const {
    templates,
    isLoading: templatesLoading,
    error: templatesError,
    mutate: refreshTemplates,
    chosenFailed,
  } = templatePicker;
  // A `?templateId=` that cannot be read leaves the default template chosen.
  useEffect(() => {
    if (chosenFailed) setTemplateChoice(null);
  }, [chosenFailed]);
  const [cvChoice, setCvChoice] = useState<string | null>(null);
  const [cvName, setCvName] = useState("");
  const [instructions, setInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the backend has written the job onto a CV; a retry then only
  // repeats the remaining steps, so it never creates a second CV.
  const [tailored, setTailored] = useState<TailorCvResponse | null>(null);
  // Starting the AI threw after the CV was written: Open CV tries again.
  const [aiStartFailed, setAiStartFailed] = useState(false);
  // The CV's workspace is opening: nothing may start a second AI session meanwhile.
  const [navigating, setNavigating] = useState(false);

  // Optional full description of a job that only has a short one, saved before tailoring.
  const [offerDescription] = useState(() => needsFullDescription(item));
  const { save: saveDescription } = usePostingDescription();
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [descriptionSaved, setDescriptionSaved] = useState(false);

  // Defaults until the user picks: the first template of the list (the most used one), the preferred CV.
  const templateId = templateChoice ?? templatePicker.defaultId ?? "";
  const cvId = cvChoice ?? getPreferredCvId(cvs, item);
  const cvList = cvs ?? [];

  // Something to tailor with: the CV already written, or the chosen template or CV.
  const ready = tailored !== null || (mode === "new" ? templateId !== "" : cvId !== "");
  const busy = submitting || navigating;
  const canSubmit = !busy && ready;

  const startAiTailoring = (result: TailorCvResponse) => {
    const { jobTitle, companyName, jobDescription, jobPostUrl } = result.job;
    // The run carries the CV and the job as items, as the chat's chips do, so no chip is left behind.
    const payload: Omit<InvokeAgentPayload, "session_id"> = {
      user_message: withInstructions(tailorCvMessage(jobTitle, companyName, tCommon), instructions, tCommon),
      model_group: modelGroup,
      provider: activeModel.provider,
      context: {
        items: [
          {
            type: "cv",
            cvId: result.cvId,
            ...(result.cvName ? { cvName: result.cvName } : {}),
            label: result.cvName || t("untitledCv"),
          },
          {
            type: "job",
            ...(item.postingId ? { postingId: item.postingId } : {}),
            ...(jobTitle ? { jobTitle } : {}),
            ...(companyName ? { companyName } : {}),
            ...(jobDescription ? { jobDescription } : {}),
            ...(jobPostUrl ? { jobPostUrl } : {}),
            label: jobTitle || companyName || t("jobOpportunity"),
          },
        ],
      },
    };

    const { sessionId } = createSessionWithInitialAction(payload);
    // The CV fills in section by section as this run writes it, with no tracked changes.
    useCvSuggestionStore.getState().markWriting(result.cvId, sessionId);
    setChatDrawerOpen(true);
  };

  /** "Senior Engineer at Acme", or what is known of it, else "Tailored CV": the name the CV gets when the user names none. */
  const describeJob = ({ title, company }: { title?: string | null; company?: string | null }) =>
    title && company ? t("jobAtCompany", { title, company }) : title || company || t("tailoredCvName");

  const handleSubmit = async () => {
    if (!canSubmit) return;
    const pastedError = descriptionSaved ? null : fullDescriptionError(description, tJobsForYou);
    setDescriptionError(pastedError);
    if (pastedError) return;
    setSubmitting(true);
    setError(null);
    try {
      if (offerDescription && !descriptionSaved && description.trim()) {
        try {
          await saveDescription(item.postingId, description);
        } catch (err) {
          setDescriptionError(getJobsErrorMessage(err, tJobsForYou("fullDescription.saveFailed"), jobs));
          return;
        }
        setDescriptionSaved(true);
      }

      let result = tailored;
      if (!result) {
        const trimmedName = cvName.trim();
        const body: TailorCvRequest = {
          ...(mode === "new" ? { templateId, ...(trimmedName ? { cvName: trimmedName } : {}) } : { cvId }),
          ...(forceNew ? { forceNew: true } : {}),
        };
        result = await tailorPosting(item.postingId, body);
        setTailored(result);
        // The saved jobs name the job's tailored CV (a saved job made an application is sent with it).
        void mutate(SAVED_JOBS_KEY);
        if (result.reused) {
          showSnackbar(t("opening"), "info");
        } else {
          showSnackbar(t("ready"), "success");
          void mutate(isCvListKey);
        }
      }

      // A reused CV was tailored before: open it without spending AI credits
      // again, unless the user wrote instructions for the AI to apply to it.
      if (!result.reused || hasInstructions(instructions)) {
        try {
          startAiTailoring(result);
        } catch {
          setAiStartFailed(true);
          return;
        }
      }

      setAiStartFailed(false);
      setNavigating(true);
      router.push(cvPath(result.cvId));
    } catch (err) {
      // The tailor endpoint is not billed (no 402 here), and the AI run only
      // starts when the chat window sends the queued initial message. A 409
      // TAILOR_IN_PROGRESS gets its own message from getJobsErrorMessage.
      setError(getJobsErrorMessage(err, t("tailorFailed"), jobs));
      setNavigating(false);
      // The chosen CV or template is gone: the lists load again without it, and a
      // hand-picked choice is dropped so the next try uses the default one.
      const code = getJobsErrorCode(err);
      if (code === "CV_NOT_FOUND") {
        setCvChoice(null);
        void mutate(isCvListKey);
      } else if (code === "TEMPLATE_NOT_FOUND") {
        setTemplateChoice(null);
        void refreshTemplates();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const locked = submitting || navigating || tailored !== null;

  const renderTemplates = () => {
    if (templatesLoading) {
      return <CircularProgress size={24} aria-label={t("loadingTemplates")} sx={{ alignSelf: "center" }} />;
    }
    if (templatesError) {
      return <Alert severity="error">{t("templatesFailed")}</Alert>;
    }
    // A search keeps the picker, whatever it finds.
    const searching = templatePicker.query !== "";
    if (templates.length === 0 && !searching) return <Alert severity="info">{t("noTemplates")}</Alert>;
    if (searching || templates.some(hasPreview)) {
      return (
        <Box>
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1 }}>
            <Typography id={templateLabelId} variant="subtitle2" component="h3">
              {t("template")}
            </Typography>
            <Button size="small" variant="text" color="inherit" disabled={locked} onClick={() => setBrowsing(true)}>
              {t("browseAll")}
            </Button>
          </Box>
          <TemplatePicker
            picker={templatePicker}
            value={templateId}
            onChange={setTemplateChoice}
            disabled={locked}
            labelId={templateLabelId}
          />
          <BrowseTemplatesDialog
            open={browsing}
            onClose={() => setBrowsing(false)}
            onChoose={(template) => setTemplateChoice(template.id)}
          />
        </Box>
      );
    }
    // No previews to show: the names in a select.
    return (
      <TextField
        select
        fullWidth
        label={t("template")}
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
    if (cvsLoading) return <CircularProgress size={24} aria-label={t("loadingCvs")} sx={{ alignSelf: "center" }} />;
    if (cvsError) return <Alert severity="error">{t("cvsFailed")}</Alert>;
    if (cvList.length === 0) {
      return <Alert severity="info">{t("noCvs")}</Alert>;
    }
    return (
      <TextField
        select
        fullWidth
        label={t("cv")}
        value={cvId}
        onChange={(event) => setCvChoice(event.target.value)}
        disabled={locked}
        helperText={t("cvHelper")}
        slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true, MenuProps: JOBS_SELECT_MENU_PROPS } }}
      >
        <MenuItem value="" disabled>
          {t("chooseCv")}
        </MenuItem>
        {cvList.map((cv) => (
          <MenuItem key={cv.id} value={cv.id}>
            {getCvLabel(cv, t("untitledCv"))}
          </MenuItem>
        ))}
      </TextField>
    );
  };

  return (
    <Box component="section" aria-labelledby={headingId} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography id={headingId} variant="h6" component="h2">
        {t("heading")}
      </Typography>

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
        aria-label={t("target")}
      >
        <ToggleButton value="new">{t("newCv")}</ToggleButton>
        <ToggleButton value="existing">{t("existingCv")}</ToggleButton>
      </ToggleButtonGroup>

      {mode === "new" ? (
        <>
          {renderTemplates()}
          <TextField
            fullWidth
            label={t("cvNameLabel")}
            value={cvName}
            placeholder={describeJob(job).slice(0, CV_NAME_MAX_LENGTH)}
            onChange={(event) => setCvName(event.target.value)}
            disabled={locked}
            slotProps={{ htmlInput: { maxLength: CV_NAME_MAX_LENGTH }, inputLabel: { shrink: true } }}
          />
        </>
      ) : (
        renderExistingCv()
      )}

      <CvInstructionsField value={instructions} onChange={setInstructions} disabled={submitting || navigating} />

      {offerDescription &&
        !tailored &&
        (descriptionSaved ? (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("fullSaved")}
          </Typography>
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t("shortDescription")}
            </Typography>
            <CollapsedFullDescriptionField
              label={t("fullDescriptionLabel")}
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
        ))}

      {tailored && aiStartFailed && (
        <Alert severity="info">
          {t("aiStartFailed", { name: tailored.cvName })}
        </Alert>
      )}

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <Button
          variant="contained"
          onClick={() => void handleSubmit()}
          disabled={!ready}
          // Not disabled while it runs, so focus stays on it; handleSubmit ignores a second press.
          aria-disabled={busy || undefined}
          startIcon={
            busy ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <AutoAwesomeOutlinedIcon fontSize="small" />
            )
          }
        >
          {aiStartFailed ? t("openCv") : t("tailorCv")}
        </Button>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {t("hint")}
        </Typography>
      </Box>

      {error && (
        <Typography role="alert" variant="body2" color="error">
          {error}
        </Typography>
      )}
    </Box>
  );
}
