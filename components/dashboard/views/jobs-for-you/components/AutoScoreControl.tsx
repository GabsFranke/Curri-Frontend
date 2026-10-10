"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  InputAdornment,
  Popover,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import InsightsIcon from "@mui/icons-material/Insights";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { formatCurrency } from "@/lib/formatters";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { PutScoreSettingsRequest, ScoreSettings } from "@/types/jobs.types";

export const AUTO_SCORE_HELP =
  "After each search, scores the new jobs that pass your filters, best matches first, until the limit. Usually 1 to 2 cents per job.";

export const AUTO_SCORE_SAVE_FAILED = "Could not save your auto-score settings. Please try again.";

/** Wait after the last keystroke before a typed limit is saved. */
export const LIMIT_SAVE_DEBOUNCE_MS = 800;

/** "Auto-score on · up to $1.00 per search", or "Auto-score off". */
export function describeAutoScore(settings: Pick<ScoreSettings, "autoScore" | "limitCents">): string {
  return settings.autoScore
    ? `Auto-score on · up to ${formatCurrency(settings.limitCents)} per search`
    : "Auto-score off";
}

/** The one-time notice shows while auto-score is on with settings the user never saved. */
export function needsAutoScoreNotice(settings: ScoreSettings | undefined): settings is ScoreSettings {
  return settings !== undefined && settings.autoScore && settings.updatedAt === null;
}

/**
 * A typed limit in dollars, in any locale: "1", "1.5", "1,50", "$2.00",
 * "USD 2". One "." or "," followed by 1 or 2 digits is the decimal separator
 * (a limit stays under 10 dollars, so it has no grouping). Returns whole
 * cents, undefined for a blank text, null for anything else.
 */
export function parseLimitDollars(text: string): number | null | undefined {
  const value = text.replace(/\s/g, "").replace(/^(?:US)?\$|^USD|USD$/i, "");
  if (!value) return text.trim() ? null : undefined;
  const match = /^(\d{0,2})(?:[.,](\d{1,2}))?$/.exec(value);
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] || "0") * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

/** A limit with two decimals in the locale ("1.00", "1,00"). */
export function formatLimitDollars(cents: number, locale = "en-US"): string {
  const options = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  try {
    return new Intl.NumberFormat(locale, options).format(cents / 100);
  } catch {
    return new Intl.NumberFormat("en-US", options).format(cents / 100);
  }
}

const browserLocale = () => (typeof navigator !== "undefined" && navigator.language) || "en-US";

export interface AutoScoreControlProps {
  /** Undefined while loading (nothing shows) or when the load failed (`loadError`). */
  settings: ScoreSettings | undefined;
  loadError?: unknown;
  onRetryLoad?: () => void;
  /** Saves a change; rejects with the API error (shown in the popover). */
  onSave: (patch: PutScoreSettingsRequest) => Promise<unknown>;
  /** Controlled popover, so another control can open it ("Change"); uncontrolled when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Locale of the typed limit; the browser's by default. */
  locale?: string;
  sx?: SxProps<Theme>;
}

/**
 * The auto-score setting on the search bar's summary line: "Auto-score on ·
 * up to $1.00 per search" (or "Auto-score off") opens a popover with the
 * switch, the limit per search in dollars and what auto-score does. A
 * change is saved at once; a typed limit after a pause, or when the field
 * is left or Enter is pressed (then it is checked and formatted). Escape and
 * Done close the popover and return focus to the button; a valid typed limit
 * is saved on the way, anything else is dropped.
 */
export default function AutoScoreControl({
  settings,
  loadError,
  onRetryLoad,
  onSave,
  open: openProp,
  onOpenChange,
  locale: localeProp,
  sx,
}: AutoScoreControlProps) {
  const locale = useMemo(() => localeProp ?? browserLocale(), [localeProp]);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const switchId = useId();

  const [text, setText] = useState("");
  /** The field holds typed text that is not formatted yet. */
  const [editing, setEditing] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const savedLimit = settings?.limitCents;
  // The saved limit shows while the field is not being edited.
  useEffect(() => {
    if (savedLimit !== undefined && !editing) setText(formatLimitDollars(savedLimit, locale));
  }, [savedLimit, editing, locale]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  // Focus goes back to the button however the popover closed (it may have opened from elsewhere).
  const wasOpenRef = useRef(open);
  useEffect(() => {
    if (wasOpenRef.current && !open) buttonRef.current?.focus();
    wasOpenRef.current = open;
  }, [open]);

  if (!settings && loadError === undefined) return null;

  const rangeMessage = settings
    ? `Type an amount from ${formatCurrency(settings.minLimitCents)} to ${formatCurrency(settings.maxLimitCents)}.`
    : "";

  const save = (patch: PutScoreSettingsRequest) => {
    setSaveError(null);
    onSave(patch).catch((err: unknown) => setSaveError(getJobsErrorMessage(err, AUTO_SCORE_SAVE_FAILED)));
  };

  /** The limit in `value`, or null when it is blank, unreadable or out of range. */
  const readLimit = (value: string): number | null => {
    if (!settings) return null;
    const cents = parseLimitDollars(value);
    if (cents === null || cents === undefined) return null;
    return cents >= settings.minLimitCents && cents <= settings.maxLimitCents ? cents : null;
  };

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  /** Left the field or pressed Enter: a valid limit is formatted and saved, anything else is explained. */
  const commitLimit = () => {
    clearTimer();
    if (!settings || !editing) return;
    const cents = readLimit(text);
    if (cents === null) {
      setLimitError(rangeMessage);
      return;
    }
    setLimitError(null);
    setEditing(false);
    setText(formatLimitDollars(cents, locale));
    if (cents !== settings.limitCents) save({ limitCents: cents });
  };

  const setOpen = (next: boolean) => {
    if (!next) {
      // A valid typed limit is kept; an invalid one is dropped (the saved limit shows again).
      clearTimer();
      const cents = editing ? readLimit(text) : null;
      if (settings && cents !== null && cents !== settings.limitCents) save({ limitCents: cents });
      setEditing(false);
      setLimitError(null);
    }
    if (openProp === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <>
      <Button
        ref={buttonRef}
        size="small"
        color="inherit"
        onClick={() => setOpen(true)}
        startIcon={<InsightsIcon />}
        endIcon={<ArrowDropDownIcon />}
        aria-haspopup="dialog"
        aria-expanded={open}
        sx={[{ color: "text.secondary", textAlign: "left" }, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        {settings ? describeAutoScore(settings) : "Auto-score"}
      </Button>
      <Popover
        open={open}
        anchorEl={buttonRef.current}
        onClose={() => setOpen(false)}
        disableRestoreFocus
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-labelledby": titleId,
            sx: { ...jobsPaperSx, mt: 1, p: 2, width: 360, maxWidth: "calc(100% - 32px)" },
          },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Typography id={titleId} component="h2" variant="subtitle2">
            Auto-score
          </Typography>
          {settings ? (
            <>
              <FormControlLabel
                control={
                  <Switch
                    id={switchId}
                    checked={settings.autoScore}
                    onChange={(_event, checked) => save({ autoScore: checked })}
                  />
                }
                label="Score new jobs automatically"
                sx={{ mr: 0 }}
              />
              <TextField
                size="small"
                label="Limit per search"
                value={text}
                onChange={(event) => {
                  const next = event.target.value;
                  setText(next);
                  setEditing(true);
                  setLimitError(null);
                  clearTimer();
                  // Saved after a pause; formatting waits for the field to be left.
                  timerRef.current = setTimeout(() => {
                    timerRef.current = null;
                    const cents = readLimit(next);
                    if (cents !== null && cents !== settings.limitCents) save({ limitCents: cents });
                  }, LIMIT_SAVE_DEBOUNCE_MS);
                }}
                onBlur={commitLimit}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitLimit();
                  }
                }}
                error={Boolean(limitError)}
                helperText={
                  limitError ??
                  `From ${formatCurrency(settings.minLimitCents)} to ${formatCurrency(settings.maxLimitCents)}.`
                }
                slotProps={{
                  htmlInput: { inputMode: "decimal", autoComplete: "off" },
                  input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                }}
              />
              <Typography variant="body2" color="text.secondary">
                {AUTO_SCORE_HELP}
              </Typography>
              {saveError && (
                <Typography role="alert" variant="body2" color="error.main">
                  {saveError}
                </Typography>
              )}
            </>
          ) : (
            <Alert
              severity="error"
              action={
                onRetryLoad && (
                  <Button color="inherit" size="small" onClick={onRetryLoad}>
                    Try again
                  </Button>
                )
              }
            >
              Could not load your auto-score settings.
            </Alert>
          )}
          <Button variant="contained" size="small" onClick={() => setOpen(false)} sx={{ alignSelf: "flex-end" }}>
            Done
          </Button>
        </Box>
      </Popover>
    </>
  );
}

export interface AutoScoreNoticeProps {
  settings: ScoreSettings;
  /** Opens the auto-score popover. */
  onChange: () => void;
  /** Saves the current values, which marks the notice as read. */
  onSave: (patch: PutScoreSettingsRequest) => Promise<unknown>;
  sx?: SxProps<Theme>;
}

/**
 * One-time info line under the search bar while auto-score is on with
 * settings the user never saved: "Auto-score is on: up to $1.00 per search."
 * with Change (the popover) and Got it (saves the current values, so it
 * stops showing). A failed Got it says so in the line.
 */
export function AutoScoreNotice({ settings, onChange, onSave, sx }: AutoScoreNoticeProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const acknowledge = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave({ autoScore: settings.autoScore, limitCents: settings.limitCents });
    } catch (err) {
      setError(getJobsErrorMessage(err, AUTO_SCORE_SAVE_FAILED));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Alert
      severity="info"
      sx={sx}
      action={
        <Box sx={{ display: "flex", gap: 0.5 }}>
          <Button color="inherit" size="small" onClick={onChange}>
            Change
          </Button>
          <Button color="inherit" size="small" onClick={() => void acknowledge()} disabled={saving}>
            Got it
          </Button>
        </Box>
      }
    >
      {`Auto-score is on: up to ${formatCurrency(settings.limitCents)} per search.`}
      {error && (
        <Box component="span" role="alert" sx={{ display: "block", mt: 0.5 }}>
          {error}
        </Box>
      )}
    </Alert>
  );
}
