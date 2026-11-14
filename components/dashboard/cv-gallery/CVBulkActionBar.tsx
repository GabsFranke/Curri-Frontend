"use client";

import { useLocale, useTranslations } from "next-intl";
import React, { useCallback, useId, useRef, useState } from "react";
import {
  Box,
  Button,
  Divider,
  IconButton,
  LinearProgress,
  Paper,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  ArchiveOutlined as ArchiveIcon,
  Close as CloseIcon,
  DeleteOutlined as DeleteIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  LocalOfferOutlined as TagIcon,
  UnarchiveOutlined as UnarchiveIcon,
} from "@mui/icons-material";
import { useBulkBarPresence } from "@/store/uiStore";
import { CvMetadata, CvStatus } from "../cv-view/types/cv.types";
import { deleteNote } from "../cv-management/cvCardShared";

/**
 * Extra bottom padding while the selection bar floats over the page, so it
 * never hides the last row. The shell's `main` already keeps the page clear
 * of the bottom navigation on phones.
 */
export const SELECTION_BAR_CLEARANCE = 88;

/** The gallery's bottom padding: none of its own, and room for the selection bar while `selecting`. */
export const galleryBottomPadding = (selecting: boolean) => (selecting ? `${SELECTION_BAR_CLEARANCE}px` : 0);

interface CVBulkActionBarProps {
  selectedCvs: CvMetadata[];
  /** A bulk request runs: the bar shows it and every button waits for it. */
  disabled: boolean;
  onSelectAll: () => void;
  onClear: () => void;
  onFavorite: () => void;
  onUnfavorite: () => void;
  /** Opens the tags panel from the button that was clicked. */
  onTags: (anchor: HTMLElement) => void;
  onArchive: () => void;
  onRestore: () => void;
  onDelete: () => void;
}

export interface BarActionProps {
  label: string;
  icon: React.ReactNode;
  onClick: (event: React.MouseEvent<HTMLElement>) => void;
  disabled: boolean;
  /** Icon only (phones): the label moves to a tooltip and the accessible name. */
  compact: boolean;
  color?: "inherit" | "error";
  /** The menu it opens: its id and whether it is open. */
  menu?: { id: string; open: boolean };
  /** The button, e.g. to bring focus back to it. */
  buttonRef?: React.Ref<HTMLButtonElement>;
}

/** An action of a selection bar: a small text button, or on phones an icon with a tooltip. */
export function BarAction({ label, icon, onClick, disabled, compact, color = "inherit", menu, buttonRef }: BarActionProps) {
  const menuProps = menu && {
    "aria-haspopup": "menu" as const,
    "aria-expanded": menu.open,
    "aria-controls": menu.open ? menu.id : undefined,
  };
  if (compact) {
    return (
      <Tooltip title={label}>
        <span>
          <IconButton
            ref={buttonRef}
            aria-label={label}
            onClick={onClick}
            disabled={disabled}
            color={color === "error" ? "error" : "default"}
            {...menuProps}
          >
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }
  return (
    <Button
      ref={buttonRef}
      size="small"
      color={color}
      startIcon={icon}
      endIcon={menu ? <KeyboardArrowDownIcon /> : undefined}
      onClick={onClick}
      disabled={disabled}
      {...menuProps}
      sx={{ px: 1.25, whiteSpace: "nowrap" }}
    >
      {label}
    </Button>
  );
}

/** A selection bar's actions are icons on phones. */
export function useCompactBar() {
  const theme = useTheme();
  return useMediaQuery(theme.breakpoints.down("sm"));
}

/** A selection bar's inline delete confirm: whether it shows; Keep puts focus back on the bar's Delete. */
export function useBulkDeleteConfirm() {
  const [confirming, setConfirming] = useState(false);
  const kept = useRef(false);
  /** The bar's Delete button: it comes back in place of the confirm, and takes the focus after Keep. */
  const deleteButtonRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button || !kept.current) return;
    kept.current = false;
    button.focus();
  }, []);
  return {
    confirming,
    ask: () => setConfirming(true),
    keep: () => {
      kept.current = true;
      setConfirming(false);
    },
    close: () => setConfirming(false),
    deleteButtonRef,
  };
}

export interface BulkDeleteConfirmProps {
  /** "Delete 3 CVs?" */
  question: string;
  /** What the delete keeps or loses, and that it can't be undone. */
  note: string;
  onDelete: () => void;
  onKeep: () => void;
}

/**
 * A selection bar's Delete, confirmed in the bar instead of a dialog: the
 * question, what it means, then Delete and Keep (focused). Escape keeps.
 */
export function BulkDeleteConfirm({ question, note, onDelete, onKeep }: BulkDeleteConfirmProps) {
  const t = useTranslations("cv.bulkBar");
  const questionId = useId();
  const noteId = useId();
  return (
    <Box
      role="group"
      aria-labelledby={questionId}
      aria-describedby={noteId}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // Only the confirm closes: the page's Escape would clear the selection.
        event.stopPropagation();
        onKeep();
      }}
      sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1, rowGap: 0.5, minWidth: 0, px: 0.5 }}
    >
      <Typography id={questionId} variant="body2" component="span" sx={{ fontWeight: 600 }}>
        {question}
      </Typography>
      <Typography id={noteId} variant="body2" component="span" sx={{ color: "text.secondary" }}>
        {note}
      </Typography>
      <Box sx={{ display: "flex", gap: 0.5, ml: "auto" }}>
        <Button size="small" color="error" onClick={onDelete}>
          {t("delete")}
        </Button>
        <Button size="small" color="inherit" autoFocus onClick={onKeep}>
          {t("keep")}
        </Button>
      </Box>
    </Box>
  );
}

export interface BulkActionBarProps {
  /** The toolbar's accessible name, e.g. "Selected CVs". */
  label: string;
  count: number;
  /** A bulk request runs: every button waits for it. */
  disabled: boolean;
  /** Shows that a request runs: a thin line moving along the bar's bottom. */
  busy?: boolean;
  onClear: () => void;
  /** Offers "Select all" after the count. */
  onSelectAll?: () => void;
  /** The actions (`BarAction`s), after a divider. */
  children: React.ReactNode;
}

/**
 * BulkActionBar Component
 *
 * A selection bar, floating centered 12px above the bottom of its page
 * (the nearest positioned box, the content area) while items are selected:
 * Clear (the cross), the count, Select all when offered, then the actions.
 */
export function BulkActionBar({ label, count, disabled, busy = false, onClear, onSelectAll, children }: BulkActionBarProps) {
  const t = useTranslations("cv.bulkBar");
  useBulkBarPresence();
  return (
    <Box
      sx={{
        position: "absolute",
        left: { xs: 8, sm: 16 },
        right: { xs: 8, sm: 16 },
        bottom: 12,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 2,
      }}
    >
      <Paper
        role="toolbar"
        aria-label={label}
        aria-busy={busy || undefined}
        elevation={8}
        sx={{
          position: "relative",
          overflow: "hidden",
          pointerEvents: "auto",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.5,
          maxWidth: "100%",
          pl: 0.5,
          pr: 1,
          py: 0.5,
          borderRadius: (theme) => `${theme.tokens.radius.lg}px`,
          border: 1,
          borderColor: "divider",
          bgcolor: "background.paper",
          backgroundImage: "none",
          boxShadow: (theme) => theme.tokens.shadow.lg,
        }}
      >
        <Tooltip title={t("clearSelection")}>
          <span>
            <IconButton aria-label={t("clearSelection")} onClick={onClear} disabled={disabled}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Typography variant="subtitle2" component="span" sx={{ fontWeight: 600, whiteSpace: "nowrap", mr: 0.5 }}>
          {t("selected", { count })}
        </Typography>
        {onSelectAll && (
          <Button size="small" onClick={onSelectAll} disabled={disabled} sx={{ whiteSpace: "nowrap" }}>
            {t("selectAll")}
          </Button>
        )}
        <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
        {children}
        {busy && <LinearProgress aria-hidden sx={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 2 }} />}
      </Paper>
    </Box>
  );
}

/**
 * CVBulkActionBar Component
 *
 * The gallery's selection bar (`BulkActionBar`): the actions for the
 * selected CVs, with Delete apart, which asks in the bar first ("Delete 3
 * CVs?", saying their applications stay). Archive shows when one of them is
 * not archived, Restore when one is. On phones the actions are icons with
 * tooltips. While a request runs it shows progress and every button waits.
 */
const CVBulkActionBar: React.FC<CVBulkActionBarProps> = ({
  selectedCvs,
  disabled,
  onSelectAll,
  onClear,
  onFavorite,
  onUnfavorite,
  onTags,
  onArchive,
  onRestore,
  onDelete,
}) => {
  const t = useTranslations("cv.cvBulkBar");
  const tCv = useTranslations("cv");
  const locale = useLocale();
  const compact = useCompactBar();
  const confirm = useBulkDeleteConfirm();
  const count = selectedCvs.length;
  const anyArchived = selectedCvs.some((cv) => cv.status === CvStatus.ARCHIVED);
  const anyActive = selectedCvs.some((cv) => cv.status !== CvStatus.ARCHIVED);
  const applicationCount = selectedCvs.reduce((total, cv) => total + (cv.application_count ?? 0), 0);
  const action = { disabled, compact };

  return (
    <BulkActionBar
      label={t("label")}
      count={count}
      disabled={disabled}
      busy={disabled}
      onClear={onClear}
      onSelectAll={onSelectAll}
    >
      {confirm.confirming ? (
        <BulkDeleteConfirm
          question={t("deleteQuestion", { count })}
          note={deleteNote(applicationCount, count, { t: tCv, locale })}
          onDelete={() => {
            confirm.close();
            onDelete();
          }}
          onKeep={confirm.keep}
        />
      ) : (
        <>
          <BarAction label={t("favorite")} icon={<FavoriteIcon fontSize="small" />} onClick={onFavorite} {...action} />
          <BarAction label={t("unfavorite")} icon={<FavoriteBorderIcon fontSize="small" />} onClick={onUnfavorite} {...action} />
          <BarAction label={t("tags")} icon={<TagIcon fontSize="small" />} onClick={(event) => onTags(event.currentTarget)} {...action} />
          {anyActive && <BarAction label={t("archive")} icon={<ArchiveIcon fontSize="small" />} onClick={onArchive} {...action} />}
          {anyArchived && (
            <BarAction label={t("restore")} icon={<UnarchiveIcon fontSize="small" />} onClick={onRestore} {...action} />
          )}
          <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
          <BarAction
            label={t("delete")}
            icon={<DeleteIcon fontSize="small" />}
            onClick={confirm.ask}
            color="error"
            buttonRef={confirm.deleteButtonRef}
            {...action}
          />
        </>
      )}
    </BulkActionBar>
  );
};

export default CVBulkActionBar;
