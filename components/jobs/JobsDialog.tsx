"use client";

import React, { useCallback, useId, useState } from "react";
import { Box, Dialog, DialogActions, DialogContent, IconButton, Typography, useMediaQuery } from "@mui/material";
import type { DialogProps } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import { useJobsText } from "@/lib/jobs/useJobsText";

/**
 * Paper of every jobs dialog, menu and popover (D1, D2): the page's paper
 * colour without MUI's dark-mode elevation tint, a divider border and the
 * cards' radius.
 */
export const jobsPaperSx = {
  bgcolor: "background.paper",
  backgroundImage: "none",
  border: 1,
  borderColor: "divider",
  borderRadius: 1,
} as const;

/**
 * Thin scrollbars in the theme's colours (light and dark), for scrolling panes.
 * Chromium and Safari get a 10px bar with a pill thumb and no arrow buttons through
 * the ::-webkit-scrollbar rules. Chromium ignores those rules once `scrollbar-width`
 * or `scrollbar-color` is set on the element, so Firefox, the only engine without
 * them, gets the standard properties inside the @supports block alone.
 */
export const thinScrollbarSx = (theme: Theme) => ({
  "&::-webkit-scrollbar": { width: 10, height: 10 },
  "&::-webkit-scrollbar-track": { backgroundColor: "transparent" },
  "&::-webkit-scrollbar-thumb": {
    backgroundColor: theme.palette.text.disabled,
    // The transparent border insets the thumb: the visible pill is about 6px.
    border: "2px solid transparent",
    backgroundClip: "padding-box",
    borderRadius: 5,
  },
  "&::-webkit-scrollbar-thumb:hover": { backgroundColor: theme.palette.text.secondary },
  "&::-webkit-scrollbar-button": { display: "none", width: 0, height: 0 },
  "&::-webkit-scrollbar-corner": { backgroundColor: "transparent" },
  "@supports not selector(::-webkit-scrollbar)": {
    scrollbarWidth: "thin",
    scrollbarColor: `${theme.palette.text.disabled} transparent`,
  },
});

/**
 * Mounts a dialog's content when it opens and keeps it until the close
 * transition ends (pass `onExited` to the dialog's transition), so the
 * content fades out whole. `session` changes at every opening: key the
 * content with it, so each opening starts with fresh state, also one made
 * while the previous content still fades out.
 */
export function useDialogMount(open: boolean) {
  const [mounted, setMounted] = useState(open);
  const [session, setSession] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  // Adjusted while rendering, React's pattern for state that follows a changed prop.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setSession((current) => current + 1);
      setMounted(true);
    }
  }
  const onExited = useCallback(() => setMounted(false), []);
  return { mounted: open || mounted, onExited, session };
}

export interface JobsDialogProps extends Omit<DialogProps, "title" | "children" | "onClose" | "onSubmit"> {
  title: React.ReactNode;
  /** One line under the title (e.g. the job, or a confirmation's sentence); it describes the dialog. */
  subtitle?: React.ReactNode;
  /** The body; without it (e.g. a confirmation) the dialog is the header and the actions. */
  children?: React.ReactNode;
  /** Footer, right-aligned: secondary text buttons, then the one contained primary action. */
  actions?: React.ReactNode;
  /** A request runs: the backdrop, Escape and the close button do not close the dialog. */
  busy?: boolean;
  /** Without it the dialog cannot be dismissed: no Close button, and the backdrop and Escape do nothing (the terms). */
  onClose?: () => void;
  /** Makes the header, body and footer one form (Enter in a field submits it). */
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  sx?: SxProps<Theme>;
}

/**
 * Shell of the jobs dialogs (D1): title (h6) with an optional subtitle and a
 * "Close" button, the body with 24px side padding, and the footer actions.
 * The paper has no dark-mode tint (`jobsPaperSx`). Full screen below `sm`
 * unless `fullScreen` is passed. The title labels the dialog and the subtitle
 * describes it.
 */
export default function JobsDialog({
  title,
  subtitle,
  children,
  actions,
  busy = false,
  onClose,
  onSubmit,
  maxWidth = "sm",
  fullWidth = true,
  fullScreen,
  sx,
  ...dialogProps
}: JobsDialogProps) {
  const theme = useTheme();
  const { t } = useJobsText();
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const id = useId();
  const titleId = `${id}-title`;
  const subtitleId = `${id}-subtitle`;

  const content = (
    <>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, pl: 3, pr: onClose ? 1.5 : 3, pt: 2, pb: 1.5, flexShrink: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0, pt: 0.75 }}>
          <Typography id={titleId} variant="h6" component="h2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
            {title}
          </Typography>
          {subtitle && (
            <Typography
              id={subtitleId}
              variant="body2"
              sx={{
                color: "text.secondary",
                overflowWrap: "anywhere"
              }}>
              {subtitle}
            </Typography>
          )}
        </Box>
        {onClose && (
          <IconButton onClick={onClose} disabled={busy} aria-label={t("dialog.close")}>
            <CloseIcon />
          </IconButton>
        )}
      </Box>
      {children && (
        <DialogContent
          sx={[
            // Room above the first field for its floating label.
            { px: 3, pt: 1, pb: 2, display: "flex", flexDirection: "column", gap: 2 },
            thinScrollbarSx,
          ]}
        >
          {children}
        </DialogContent>
      )}
      {actions && (
        <DialogActions
          disableSpacing
          sx={{ px: 3, pt: 1, pb: 2.5, gap: 1, flexWrap: "wrap", "& > .MuiButton-root": { whiteSpace: "nowrap" } }}
        >
          {actions}
        </DialogActions>
      )}
    </>
  );

  return (
    <Dialog
      {...dialogProps}
      onClose={busy ? undefined : onClose}
      maxWidth={maxWidth}
      fullWidth={fullWidth}
      fullScreen={fullScreen ?? narrow}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      sx={[
        {
          "& .MuiDialog-paper": jobsPaperSx,
          "& .MuiDialog-paperFullScreen": { border: 0, borderRadius: 0 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {onSubmit ? (
        <Box
          component="form"
          onSubmit={onSubmit}
          sx={{ display: "flex", flexDirection: "column", minHeight: 0, flex: "1 1 auto" }}
        >
          {content}
        </Box>
      ) : (
        content
      )}
    </Dialog>
  );
}
