"use client";

import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import JobsDialog, { useDialogMount } from "@/components/jobs/JobsDialog";
import type { TemplateListItem } from "@/types/style.types";
import { TEMPLATE_GRID_SX, useTemplateGallery } from "./TemplateGallery";

interface BrowseTemplatesDialogProps {
  open: boolean;
  onClose: () => void;
  /** The template the user chose; the picker fetches whatever else it needs by its id. */
  onChoose: (template: TemplateListItem) => void;
}

/** The dialog and its gallery, mounted for one opening so each starts at All with no search. */
function BrowseShell({ open, onClose, onChoose, onExited }: BrowseTemplatesDialogProps & { onExited: () => void }) {
  const t = useTranslations("cv.templateGallery");
  const gallery = useTemplateGallery({
    browse: false,
    onChoose: (template) => {
      onChoose(template);
      onClose();
    },
  });
  return (
    <JobsDialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      title={t("browse.title")}
      subtitle={gallery.count === null ? "\u00A0" : t("templatesCount", { count: gallery.count })}
      sx={{ "& .MuiDialog-paper": { height: "100%" } }}
      slotProps={{ transition: { onExited } }}
    >
      {gallery.toolbar}
      <Box sx={TEMPLATE_GRID_SX}>{gallery.content}</Box>
    </JobsDialog>
  );
}

/** Browse all from a picker: the gallery in the app's dialog shell. Choosing in its preview closes it. */
export default function BrowseTemplatesDialog(props: BrowseTemplatesDialogProps) {
  const { mounted, onExited, session } = useDialogMount(props.open);
  return mounted ? <BrowseShell key={session} {...props} onExited={onExited} /> : null;
}
