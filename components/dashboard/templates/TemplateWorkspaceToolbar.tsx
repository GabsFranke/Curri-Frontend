"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineEditable from "@/components/ui/InlineEditable";
import { useTemplatePreviewStore, useTemplatePreviewStoreInstance } from "@/store/templatePreview/TemplatePreviewProvider";
import { selectZoom } from "@/store/templatePreview/selectors";
import { ZOOM_LEVELS } from "@/store/cvPreview/types";
import type { Template } from "@/types/style.types";
import { isCurriTemplate, templateChatItem } from "./TemplateCard";

export interface TemplateWorkspaceToolbarProps {
  template: Template;
  /** Renames the template; resolves false when the name was not saved. */
  onRename: (name: string) => Promise<boolean>;
  onDuplicate: () => void;
  onDelete: () => void;
}

/** The template canvas toolbar: the name, zoom, then Add to chat and the template's menu. */
export default function TemplateWorkspaceToolbar({ template, onRename, onDuplicate, onDelete }: TemplateWorkspaceToolbarProps) {
  // A name that was not saved goes back to the saved one (the field shows what was typed until then).
  const [nameVersion, setNameVersion] = useState(0);
  const zoom = useTemplatePreviewStore(selectZoom);
  const { zoomIn, zoomOut, resetZoom } = useTemplatePreviewStoreInstance().getState();
  const curri = isCurriTemplate(template);
  const zoomIndex = ZOOM_LEVELS.indexOf(zoom);

  return (
    <>
      <Box sx={{ minWidth: 0, maxWidth: "18rem" }}>
        <InlineEditable
          key={nameVersion}
          value={template.name}
          label="Template name"
          variant="body2"
          // A Curri template is renamed once it is your copy.
          disabled={curri}
          onSave={(name) =>
            void onRename(name).then((saved) => {
              if (!saved) setNameVersion((version) => version + 1);
            })
          }
        />
      </Box>

      <Box sx={{ width: "1px", alignSelf: "stretch", bgcolor: "divider", mx: 0.5 }} />

      <Tooltip title="Zoom out">
        <span>
          <IconButton size="small" aria-label="Zoom out" onClick={zoomOut} disabled={zoomIndex <= 0}>
            <ZoomOutIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
      <Tooltip title="Reset zoom">
        <Button
          size="small"
          color="inherit"
          onClick={resetZoom}
          aria-label={`Zoom ${Math.round(zoom * 100)}%, reset`}
          sx={(theme) => ({ minWidth: 0, px: 0.75, fontFamily: theme.tokens.font.mono, typography: "caption" })}
        >
          {Math.round(zoom * 100)}%
        </Button>
      </Tooltip>
      <Tooltip title="Zoom in">
        <span>
          <IconButton size="small" aria-label="Zoom in" onClick={zoomIn} disabled={zoomIndex >= ZOOM_LEVELS.length - 1}>
            <ZoomInIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>

      <Box sx={{ flex: 1 }} />

      <AddToChatButton item={templateChatItem(template)} />
      <EntityMenu
        entityName="template"
        label={`More for ${template.name}`}
        actions={[{ label: "Duplicate", onClick: onDuplicate }]}
        onDelete={curri ? undefined : onDelete}
      />
    </>
  );
}
