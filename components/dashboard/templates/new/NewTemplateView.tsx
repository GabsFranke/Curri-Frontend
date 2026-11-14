"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Alert, Box, Button, CircularProgress, MenuItem, TextField, Typography } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import PageHeader from "@/components/ui/PageHeader";
import FlowLayout from "@/components/ui/patterns/FlowLayout";
import TemplatePicker, { hasPreview } from "@/components/dashboard/new-cv/TemplatePicker";
import { JOBS_SELECT_MENU_PROPS } from "@/components/dashboard/views/jobs-for-you/components/cvOptions";
import { serverMessage, templatePath } from "@/components/dashboard/templates/templateUtils";
import type { InvokeAgentPayload } from "@/lib/apiClient";
import { TEMPLATE_INSTRUCTIONS_MAX_LENGTH, templateDesignMessage } from "@/lib/chat/templateAgentMessages";
import { useActiveModel } from "@/hooks/useActiveModel";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { revalidateTemplateLists, useTemplates, useTemplateStyles } from "@/hooks/useTemplates";
import BrowseTemplatesDialog from "@/components/dashboard/templates/gallery/BrowseTemplatesDialog";
import { useTemplatePicker } from "@/components/dashboard/templates/gallery/useTemplatePicker";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { Template } from "@/types/style.types";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import ExampleImages from "./ExampleImages";
import StylePicker from "./StylePicker";

const TEMPLATE_NAME_MAX_LENGTH = 120;
/** The name a template gets when the user leaves the field empty, in English; the page uses its message of the same words. */
export const DEFAULT_TEMPLATE_NAME = "New template";

/**
 * The first free default name, "New template", "New template 2", ... : the
 * backend rejects a name the user already has.
 */
export const nextDefaultTemplateName = (takenNames: string[], baseName = DEFAULT_TEMPLATE_NAME) => {
  const taken = new Set(takenNames);
  let name = baseName;
  for (let n = 2; taken.has(name); n += 1) name = `${baseName} ${n}`;
  return name;
};

/** A template with no overrides: the backend gives it the default layout. */
const BLANK_STYLE_VARIABLES = { typography: {}, colors: {}, layout: {} };

/** A bordered panel for the steps, like a card (the same as the New CV page's). */
const panelSx = {
  display: "flex",
  flexDirection: "column",
  gap: 3,
  p: { xs: 2, sm: 2.5 },
  border: 1,
  borderColor: "divider",
  bgcolor: "background.paper",
} as const;

const sectionSx = { display: "flex", flexDirection: "column", gap: 1.5 } as const;

/** The character count shows from here on, as the instructions near the limit. */
const COUNT_FROM = TEMPLATE_INSTRUCTIONS_MAX_LENGTH * 0.8;

/**
 * The New template page (`FlowLayout`): the user picks the styles they want,
 * optionally a template to start from (Blank by default), up to three example
 * images and instructions, and names it. Create template creates a blank
 * template, or copies the start template and sets the copy's name and styles,
 * opens its workspace and starts a run of the design coordinator in the chat
 * panel, so the user watches Curri build it. An empty name becomes the first
 * free "New template", "New template 2", ... A failed create or copy shows its
 * error here and the page stays; a copy whose name or styles could not be
 * saved still opens, with a snackbar saying so. Once the workspace is on its
 * way every input stays off until the page changes.
 */
export default function NewTemplateView() {
  const t = useTranslations("cv.newTemplate");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const { showSnackbar } = useSnackbar();
  const { createTemplate, duplicateTemplate, updateTemplate } = useApiClient();
  const id = useId();
  const templateLabelId = `${id}-template`;

  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const createSessionWithInitialAction = useChatSessionStore((state) => state.createSessionWithInitialAction);
  const { modelGroup, fastModelId, qualityModelId, bestModelId } = useUserSettingsStore();
  const activeModel = useActiveModel(modelGroup, fastModelId, qualityModelId, bestModelId);

  const { styles, isLoading: stylesLoading, error: stylesError, mutate: refreshStyles } = useTemplateStyles();
  // The user's own names, so the default name is a free one.
  const { templates: ownTemplates } = useTemplates({ group: "yours", limit: 100 });

  const [styleIds, setStyleIds] = useState<string[]>([]);
  // "" is Blank: no template to copy.
  const [templateId, setTemplateId] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const templatePicker = useTemplatePicker(templateId || null);
  const { templates, isLoading: templatesLoading, error: templatesError } = templatePicker;
  const [images, setImages] = useState<File[]>([]);
  const [instructions, setInstructions] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The template's workspace is opening: nothing may start a second copy meanwhile.
  const [navigating, setNavigating] = useState(false);

  const hasInput = styleIds.length > 0 || images.length > 0 || instructions.trim() !== "";
  const ready = hasInput;
  const busy = submitting || navigating;

  const handleSubmit = async () => {
    if (!ready || busy) return;
    setSubmitting(true);
    setError(null);

    const templateName = name.trim() || nextDefaultTemplateName(
        ownTemplates.map((template) => template.name),
        t("defaultName")
      );
    const styleFields = styleIds.length > 0 ? { styleIds } : {};

    let created: Template;
    try {
      const response =
        templateId === ""
          ? await createTemplate({ name: templateName, style_variables: BLANK_STYLE_VARIABLES, ...styleFields })
          : await duplicateTemplate(templateId);
      created = (response as { data: Template }).data;
      if (!created?.id) throw new Error("The new template has no id");
    } catch (err) {
      setError(serverMessage(err) ?? t("createFailed"));
      setSubmitting(false);
      return;
    }

    // The template exists: whatever fails from here on, its workspace opens.
    if (templateId !== "") {
      try {
        await updateTemplate(created.id, { name: templateName, ...styleFields });
      } catch {
        showSnackbar(t("partlySaved"), "warning");
      }
    }
    void revalidateTemplateLists();

    const payload: Omit<InvokeAgentPayload, "session_id"> = {
      user_message: templateDesignMessage(
        {
          styles: styleIds.flatMap((styleId) => styles.find((style) => style.id === styleId)?.name ?? []),
          instructions,
          imageCount: images.length,
        },
        tCommon
      ),
      model_group: modelGroup,
      provider: activeModel.provider,
      context: { templateId: created.id },
    };
    createSessionWithInitialAction(payload, undefined, images.length > 0 ? images : undefined);
    setChatDrawerOpen(true);
    setNavigating(true);
    router.push(templatePath(created.id));
  };

  const renderStyles = () => {
    if (stylesLoading) return <CircularProgress size={24} aria-label={t("loadingStyles")} sx={{ alignSelf: "center" }} />;
    if (stylesError) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refreshStyles()}>
              {t("retry")}
            </Button>
          }
        >
          {t("stylesFailed")}
        </Alert>
      );
    }
    return <StylePicker styles={styles} selected={styleIds} onChange={setStyleIds} disabled={busy} />;
  };

  const renderTemplates = () => {
    if (templatesLoading) {
      return <CircularProgress size={24} aria-label={t("loadingTemplates")} sx={{ alignSelf: "center" }} />;
    }
    if (templatesError) {
      return (
        <Alert severity="error">
          {t("templatesFailed")}
        </Alert>
      );
    }
    // A search keeps the picker, whatever it finds.
    if (templatePicker.query !== "" || templates.some(hasPreview)) {
      return (
        <TemplatePicker
          picker={templatePicker}
          value={templateId}
          onChange={setTemplateId}
          disabled={busy}
          labelId={templateLabelId}
          blankLabel={t("blank")}
        />
      );
    }
    // No previews to show: the names in a select.
    return (
      <TextField
        select
        fullWidth
        value={templateId}
        onChange={(event) => setTemplateId(event.target.value)}
        disabled={busy}
        slotProps={{
          select: {
            // So the empty value shows its item, Blank.
            displayEmpty: true,
            MenuProps: JOBS_SELECT_MENU_PROPS,
            SelectDisplayProps: { "aria-labelledby": templateLabelId },
          },
        }}
      >
        <MenuItem value="">{t("blank")}</MenuItem>
        {templates.map((template) => (
          <MenuItem key={template.id} value={template.id}>
            {template.name}
          </MenuItem>
        ))}
      </TextField>
    );
  };

  return (
    <Box sx={[{ height: "100%", overflowY: "auto", bgcolor: "background.default" }, thinScrollbarSx]}>
      <FlowLayout
        header={
          <PageHeader
            title={t("title")}
            description={t("description")}
          />
        }
      >
        <Box sx={[panelSx, (theme) => ({ borderRadius: `${theme.tokens.radius.lg}px` })]}>
          <Box component="section" aria-labelledby={`${id}-styles`} sx={sectionSx}>
            <Typography id={`${id}-styles`} variant="h6" component="h2">
              {t("styles")}
            </Typography>
            {renderStyles()}
          </Box>

          <Box component="section" aria-labelledby={templateLabelId} sx={sectionSx}>
            <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography id={templateLabelId} variant="h6" component="h2">
                  {t("startFrom")}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {t("startFromNote")}
                </Typography>
              </Box>
              <Button size="small" variant="text" color="inherit" sx={{ flexShrink: 0 }} disabled={busy} onClick={() => setBrowsing(true)}>
                {t("browseAll")}
              </Button>
            </Box>
            {renderTemplates()}
            <BrowseTemplatesDialog open={browsing} onClose={() => setBrowsing(false)} onChoose={(template) => setTemplateId(template.id)} />
          </Box>

          <Box component="section" aria-labelledby={`${id}-examples`} sx={sectionSx}>
            <Box>
              <Typography id={`${id}-examples`} variant="h6" component="h2">
                {t("examples")}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("examplesNote")}
              </Typography>
            </Box>
            <ExampleImages files={images} onChange={setImages} disabled={busy} />
          </Box>

          <TextField
            fullWidth
            multiline
            minRows={2}
            maxRows={6}
            label={t("instructionsLabel")}
            placeholder={t("instructionsPlaceholder")}
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            disabled={busy}
            helperText={
              instructions.length >= COUNT_FROM
                ? t("charCount", { count: instructions.length, max: TEMPLATE_INSTRUCTIONS_MAX_LENGTH })
                : undefined
            }
            slotProps={{
              htmlInput: { maxLength: TEMPLATE_INSTRUCTIONS_MAX_LENGTH },
              inputLabel: { shrink: true },
              formHelperText: { sx: { textAlign: "right" } },
            }}
          />

          <TextField
            fullWidth
            label={t("nameLabel")}
            placeholder={t("defaultName")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={busy}
            slotProps={{ htmlInput: { maxLength: TEMPLATE_NAME_MAX_LENGTH }, inputLabel: { shrink: true } }}
          />

          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
            <Button
              variant="contained"
              onClick={() => void handleSubmit()}
              disabled={!ready}
              // Not disabled while it runs, so focus stays on it; handleSubmit ignores a second press.
              aria-disabled={busy || undefined}
              aria-describedby={`${id}-hint`}
              startIcon={
                busy ? <CircularProgress size={18} color="inherit" /> : <AutoAwesomeOutlinedIcon fontSize="small" />
              }
            >
              {t("create")}
            </Button>
            <Typography id={`${id}-hint`} variant="caption" sx={{ color: "text.secondary" }}>
              {hasInput
                ? t("hintReady")
                : t("hintEmpty")}
            </Typography>
          </Box>

          {error && (
            <Typography role="alert" variant="body2" color="error">
              {error}
            </Typography>
          )}
        </Box>
      </FlowLayout>
    </Box>
  );
}
