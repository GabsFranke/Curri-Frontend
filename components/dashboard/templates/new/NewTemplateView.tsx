"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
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
import { useTemplateChoices } from "@/components/dashboard/templates/gallery/useTemplateChoices";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";
import type { Template } from "@/types/style.types";
import ExampleImages from "./ExampleImages";
import StylePicker from "./StylePicker";

const TEMPLATE_NAME_MAX_LENGTH = 120;
/** Templates in the picker's row beside Blank, the chosen one first; Browse all has the rest. */
const PICKER_TEMPLATES = 3;
/** The name a template gets when the user leaves the field empty. */
export const DEFAULT_TEMPLATE_NAME = "New template";

/**
 * The first free default name, "New template", "New template 2", ... : the
 * backend rejects a name the user already has.
 */
export const nextDefaultTemplateName = (takenNames: string[]) => {
  const taken = new Set(takenNames);
  let name = DEFAULT_TEMPLATE_NAME;
  for (let n = 2; taken.has(name); n += 1) name = `${DEFAULT_TEMPLATE_NAME} ${n}`;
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

const formatCount = (count: number) => count.toLocaleString("en-US");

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
  // The user's own names, so the default name is a free one; the picker shows a short row and Browse all has the rest.
  const { templates: ownTemplates } = useTemplates({ group: "yours", limit: 100 });

  const [styleIds, setStyleIds] = useState<string[]>([]);
  // "" is Blank: no template to copy.
  const [templateId, setTemplateId] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const { choices: templates, isLoading: templatesLoading, error: templatesError } = useTemplateChoices(templateId || null, PICKER_TEMPLATES);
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

    const templateName = name.trim() || nextDefaultTemplateName(ownTemplates.map((template) => template.name));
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
      setError(serverMessage(err) ?? "Could not create the template. Please try again.");
      setSubmitting(false);
      return;
    }

    // The template exists: whatever fails from here on, its workspace opens.
    if (templateId !== "") {
      try {
        await updateTemplate(created.id, { name: templateName, ...styleFields });
      } catch {
        showSnackbar("Your template was created, but its name or styles were not saved.", "warning");
      }
    }
    void revalidateTemplateLists();

    const payload: Omit<InvokeAgentPayload, "session_id"> = {
      user_message: templateDesignMessage({
        styles: styleIds.flatMap((styleId) => styles.find((style) => style.id === styleId)?.name ?? []),
        instructions,
        imageCount: images.length,
      }),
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
    if (stylesLoading) return <CircularProgress size={24} aria-label="Loading styles" sx={{ alignSelf: "center" }} />;
    if (stylesError) {
      return (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void refreshStyles()}>
              Retry
            </Button>
          }
        >
          Could not load the styles. Please try again.
        </Alert>
      );
    }
    return <StylePicker styles={styles} selected={styleIds} onChange={setStyleIds} disabled={busy} />;
  };

  const renderTemplates = () => {
    if (templatesLoading) {
      return <CircularProgress size={24} aria-label="Loading templates" sx={{ alignSelf: "center" }} />;
    }
    if (templatesError) {
      return (
        <Alert severity="error">
          Could not load templates. You can start blank, or reload the page to pick one.
        </Alert>
      );
    }
    if (templates.some(hasPreview)) {
      return (
        <TemplatePicker
          templates={templates}
          value={templateId}
          onChange={setTemplateId}
          disabled={busy}
          labelId={templateLabelId}
          blankLabel="Blank"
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
        <MenuItem value="">Blank</MenuItem>
        {templates.map((template) => (
          <MenuItem key={template.id} value={template.id}>
            {template.name}
          </MenuItem>
        ))}
      </TextField>
    );
  };

  return (
    <Box sx={{ height: "100%", overflowY: "auto", bgcolor: "background.default" }}>
      <FlowLayout
        header={
          <PageHeader
            title="New template"
            description="Choose the styles you want, add example images or instructions, and Curri designs the template in front of you."
          />
        }
      >
        <Box sx={[panelSx, (theme) => ({ borderRadius: `${theme.tokens.radius.lg}px` })]}>
          <Box component="section" aria-labelledby={`${id}-styles`} sx={sectionSx}>
            <Typography id={`${id}-styles`} variant="h6" component="h2">
              Styles
            </Typography>
            {renderStyles()}
          </Box>

          <Box component="section" aria-labelledby={templateLabelId} sx={sectionSx}>
            <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography id={templateLabelId} variant="h6" component="h2">
                  Start from (optional)
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Curri copies the template you pick, or starts blank.
                </Typography>
              </Box>
              <Button size="small" variant="outlined" color="inherit" sx={{ borderColor: "divider", flexShrink: 0 }} disabled={busy} onClick={() => setBrowsing(true)}>
                Browse all templates
              </Button>
            </Box>
            {renderTemplates()}
            <BrowseTemplatesDialog open={browsing} onClose={() => setBrowsing(false)} onChoose={(template) => setTemplateId(template.id)} />
          </Box>

          <Box component="section" aria-labelledby={`${id}-examples`} sx={sectionSx}>
            <Box>
              <Typography id={`${id}-examples`} variant="h6" component="h2">
                Examples (optional)
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Images of designs you like, for Curri to look at.
              </Typography>
            </Box>
            <ExampleImages files={images} onChange={setImages} disabled={busy} />
          </Box>

          <TextField
            fullWidth
            multiline
            minRows={2}
            maxRows={6}
            label="Instructions for the AI (optional)"
            placeholder="For example: a two-column layout with a dark sidebar"
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            disabled={busy}
            helperText={
              instructions.length >= COUNT_FROM
                ? `${formatCount(instructions.length)} / ${formatCount(TEMPLATE_INSTRUCTIONS_MAX_LENGTH)} characters`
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
            label="Template name (optional)"
            placeholder={DEFAULT_TEMPLATE_NAME}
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
              Create template
            </Button>
            <Typography id={`${id}-hint`} variant="caption" sx={{ color: "text.secondary" }}>
              {hasInput
                ? "The AI assistant then builds the template in the chat panel. This uses AI credits."
                : "Choose a style, add an example image or write instructions to continue."}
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
