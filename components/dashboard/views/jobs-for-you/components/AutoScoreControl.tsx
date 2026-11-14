"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Popover,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { useLocale as useSiteLocale, useTranslations } from "next-intl";
import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import InsightsIcon from "@mui/icons-material/Insights";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { matchedTextColor, matchedTintOpacity } from "@/components/jobs/JobSkillChips";
import { formatCurrency } from "@/lib/formatters";
import { intlLocale } from "@/lib/i18n/format";
import type { PutScoreSettingsRequest, ScoreSettings } from "@/types/jobs.types";
import { englishJobsT, type JobsT } from "../jobsT";
import { BAR_PILL_HEIGHT } from "./JobSearchBar";

/** What auto-score does, under its options; also the English text for the tests. */
export const AUTO_SCORE_HELP = englishJobsT("autoScore.help");

/** The caret's tooltip: what its menu holds. */
export const AUTO_SCORE_OPTIONS_TOOLTIP = englishJobsT("autoScore.optionsTooltip");

/** Wait after the last keystroke before a typed limit is saved. */
export const LIMIT_SAVE_DEBOUNCE_MS = 800;

/**
 * Wait after the last toggle click before it is saved: a double click (even
 * a slow one, Windows allows 500 ms) or a stray tap sends nothing (turning
 * auto-score off cancels its waiting runs for good, and turning it back on
 * does not bring them back).
 */
export const TOGGLE_SAVE_DEBOUNCE_MS = 700;

/** The toggle's tooltip: what auto-score does (or would do), its limit, and what a click does. */
export function describeAutoScoreToggle(
  settings: Pick<ScoreSettings, "autoScore" | "limitCents">,
  t: JobsT = englishJobsT,
  locale = "en"
): string {
  const limit = formatCurrency(settings.limitCents, locale);
  return settings.autoScore ? t("autoScore.toggleOn", { limit }) : t("autoScore.toggleOff", { limit });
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
export function formatLimitDollars(cents: number, locale: string): string {
  const options = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  try {
    return new Intl.NumberFormat(locale, options).format(cents / 100);
  } catch {
    return new Intl.NumberFormat(intlLocale("en"), options).format(cents / 100);
  }
}

const browserLocale = (fallback: string) => (typeof navigator !== "undefined" && navigator.language) || fallback;

export interface AutoScoreControlProps {
  /** Undefined while loading (the toggle waits, disabled) or when the load failed (`loadError`). */
  settings: ScoreSettings | undefined;
  loadError?: unknown;
  onRetryLoad?: () => void;
  /** Saves a change; rejects with the API error (`useScoreSettings` says it). */
  onSave: (patch: PutScoreSettingsRequest) => Promise<unknown>;
  /** A failed save, said in the options while they are open (the search bar says it otherwise). */
  saveError?: string | null;
  /** An earlier failure is no longer said: a toggle click clears the on or off (`"autoScore"`), the options opening every field. */
  onClearError?: (field?: keyof PutScoreSettingsRequest) => void;
  /** A toggle click waits in its pause (true) or the pause is over (false): it settles a failed on or off. */
  onToggleWaiting?: (waiting: boolean) => void;
  /** Controlled options menu, so another control can open it ("Change"); uncontrolled when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * The control that opened the menu from elsewhere (a "Change"): it gets the
   * focus back. The menu stays anchored to this control.
   */
  opener?: HTMLElement | null;
  /** Receives the control (toggle and caret), e.g. to scroll it into view before its menu opens. */
  anchorRef?: React.MutableRefObject<HTMLElement | null>;
  /** Locale of the typed limit; the browser's by default. */
  locale?: string;
}

/**
 * Auto-score inside the search bar's input box, as icons with no text: a
 * toggle (named "Auto-score", with `aria-pressed`) that turns it on or off in
 * one click, on a primary tint while on, its tooltip saying what it does, its
 * limit and what a click does; and a caret, with its own tooltip, that opens
 * the options (the switch, the limit per search in dollars, what auto-score
 * does, Done). A click shows the new state at once and is saved
 * after a pause, with only the final state, and only when it differs from
 * the saved one (also when the control goes away mid pause, or the options
 * open); a failed toggle goes back and the bar says so. In the menu a
 * change is saved at once; a typed limit
 * after a pause, or when the field is left or Enter is pressed (then it is
 * checked and formatted). Escape and Done close the menu and return focus
 * to what opened it; a valid typed limit is saved on the way (also when the
 * control goes away mid pause), anything else is dropped. While the
 * settings load both buttons wait, disabled; when they could not load, the
 * toggle stays disabled and the menu says so with Try again.
 */
export default function AutoScoreControl({
  settings,
  loadError,
  onRetryLoad,
  onSave,
  saveError = null,
  onClearError,
  onToggleWaiting,
  open: openProp,
  onOpenChange,
  opener = null,
  anchorRef,
  locale: localeProp,
}: AutoScoreControlProps) {
  const t = useTranslations("jobsForYou");
  const siteLocale = useSiteLocale();
  const locale = useMemo(() => localeProp ?? browserLocale(intlLocale(siteLocale)), [localeProp, siteLocale]);
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const segmentRef = useRef<HTMLElement | null>(null);
  const setSegment = (element: HTMLElement | null) => {
    segmentRef.current = element;
    if (anchorRef) anchorRef.current = element;
  };
  const caretRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const switchId = useId();

  const [text, setText] = useState("");
  /** The field holds typed text that is not formatted yet. */
  const [editing, setEditing] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** What the pending pause would save: kept for an unmount inside the pause. */
  const pendingLimitRef = useRef<number | null>(null);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  /** The toggle's state on screen while its click waits for the pause (or for its save). */
  const [toggled, setToggled] = useState<boolean | null>(null);
  const toggledRef = useRef<boolean | null>(null);
  const toggleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const showToggled = (value: boolean | null) => {
    toggledRef.current = value;
    setToggled(value);
  };

  /**
   * The pause is over: the final state is saved when it differs from the
   * saved one. It stays on screen until its save answers (a failed save goes
   * back to what the server last said).
   */
  const flushToggle = () => {
    if (toggleTimerRef.current) clearTimeout(toggleTimerRef.current);
    toggleTimerRef.current = null;
    onToggleWaiting?.(false);
    const next = toggledRef.current;
    const current = settingsRef.current;
    if (next === null || !current) return;
    if (next === current.autoScore) {
      showToggled(null);
      return;
    }
    onSaveRef
      .current({ autoScore: next })
      .catch(() => undefined)
      .finally(() => {
        // A click since then keeps its own state.
        if (toggledRef.current === next && toggleTimerRef.current === null) showToggled(null);
      });
  };
  const flushToggleRef = useRef(flushToggle);
  flushToggleRef.current = flushToggle;

  const savedLimit = settings?.limitCents;
  // The saved limit shows while the field is not being edited.
  useEffect(() => {
    if (savedLimit !== undefined && !editing) setText(formatLimitDollars(savedLimit, locale));
  }, [savedLimit, editing, locale]);

  // Going away inside a pause: the valid limit typed, or the toggle clicked, is still saved.
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      const cents = pendingLimitRef.current;
      if (timerRef.current && cents !== null) onSaveRef.current({ limitCents: cents }).catch(() => undefined);
      if (toggleTimerRef.current) flushToggleRef.current();
    },
    []
  );

  // What opened the menu (the caret or a "Change" elsewhere), kept after it closes for the focus.
  const openerRef = useRef<HTMLElement | null>(null);
  if (open) openerRef.current = opener;

  // Focus goes back to what opened the menu however it closed, or to the caret when that is gone.
  // Opening it (here or from a "Change") clears an earlier failure, then saves a waiting toggle,
  // so the switch shows it (and its failure is said in the options).
  const wasOpenRef = useRef(open);
  useEffect(() => {
    if (wasOpenRef.current && !open) {
      const back = openerRef.current?.isConnected ? openerRef.current : caretRef.current;
      back?.focus();
    }
    if (!wasOpenRef.current && open) {
      onClearError?.();
      if (toggleTimerRef.current) flushToggleRef.current();
    }
    wasOpenRef.current = open;
  }, [open, onClearError]);

  const loading = !settings && loadError === undefined;
  const on = toggled ?? settings?.autoScore ?? false;

  // The bounds read like the field: "$0,10" where the field reads "1,00".
  const bounds = settings
    ? t("autoScore.bounds", {
        min: `$${formatLimitDollars(settings.minLimitCents, locale)}`,
        max: `$${formatLimitDollars(settings.maxLimitCents, locale)}`,
      })
    : "";
  const rangeMessage = t("autoScore.typeAmount", { bounds });

  // A failure is said by the caller (`saveError`).
  const save = (patch: PutScoreSettingsRequest) => {
    onSave(patch).catch(() => undefined);
  };

  /** One click: the new state shows at once; it is saved after a pause, if it is still a change. */
  const toggle = () => {
    if (!settings) return;
    onClearError?.("autoScore");
    onToggleWaiting?.(true);
    showToggled(!on);
    if (toggleTimerRef.current) clearTimeout(toggleTimerRef.current);
    toggleTimerRef.current = setTimeout(() => flushToggleRef.current(), TOGGLE_SAVE_DEBOUNCE_MS);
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
    pendingLimitRef.current = null;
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
      <Box
        ref={setSegment}
        sx={(theme: Theme) => ({
          display: "flex",
          alignItems: "stretch",
          alignSelf: "center",
          flexShrink: 0,
          height: BAR_PILL_HEIGHT,
          borderRadius: 1.5,
          // The halves' hover backgrounds keep the segment's rounded corners.
          overflow: "hidden",
          // On: the primary on its tint, readable in light mode (as a skill in the profile).
          bgcolor: on ? alpha(theme.palette.primary.main, matchedTintOpacity(theme)) : "transparent",
          color: on ? matchedTextColor(theme) : "text.secondary",
          transition: "background-color 0.2s ease, color 0.2s ease",
        })}
      >
        <Tooltip
          title={settings ? describeAutoScoreToggle({ autoScore: on, limitCents: settings.limitCents }, t, siteLocale) : ""}
          describeChild
        >
          <IconButton
            size="small"
            color="inherit"
            onClick={toggle}
            disabled={!settings}
            // No state to tell before the settings are known.
            aria-pressed={settings ? on : undefined}
            // The icon is all that shows: the name stays, the tooltip says what a click does.
            aria-label={t("autoScore.label")}
            // No hover lift (the theme's): the toggle stays inside the search box.
            sx={{ borderRadius: 0, px: 0.75, "&:hover": { transform: "none" } }}
          >
            <InsightsIcon fontSize="small" />
          </IconButton>
        </Tooltip>
        <Tooltip title={loading ? "" : t("autoScore.optionsTooltip")} describeChild>
          <IconButton
            ref={caretRef}
            size="small"
            color="inherit"
            onClick={() => setOpen(true)}
            disabled={loading}
            aria-label={t("autoScore.optionsLabel")}
            aria-haspopup="dialog"
            aria-expanded={open}
            sx={{ borderRadius: 0, p: 0, width: 24, "&:hover": { transform: "none" } }}
          >
            <ArrowDropDownIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
      <Popover
        open={open}
        // Always next to the control in the bar, also when a "Change" elsewhere opened it.
        anchorEl={() => segmentRef.current ?? document.body}
        onClose={() => setOpen(false)}
        disableRestoreFocus
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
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
            {t("autoScore.label")}
          </Typography>
          {settings ? (
            <>
              <FormControlLabel
                control={
                  <Switch
                    id={switchId}
                    checked={settings.autoScore}
                    onChange={(_event, checked) => {
                      // The switch is the latest word: a toggle state still on screen gives way.
                      showToggled(null);
                      save({ autoScore: checked });
                    }}
                  />
                }
                label={t("autoScore.scoreAutomatically")}
                sx={{ mr: 0 }}
              />
              <TextField
                size="small"
                label={t("autoScore.limit")}
                value={text}
                onChange={(event) => {
                  const next = event.target.value;
                  setText(next);
                  setEditing(true);
                  setLimitError(null);
                  clearTimer();
                  // Saved after a pause; formatting waits for the field to be left.
                  const cents = readLimit(next);
                  if (cents === null || cents === settings.limitCents) return;
                  pendingLimitRef.current = cents;
                  timerRef.current = setTimeout(() => {
                    timerRef.current = null;
                    pendingLimitRef.current = null;
                    save({ limitCents: cents });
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
                helperText={limitError ?? t("autoScore.from", { bounds })}
                slotProps={{
                  htmlInput: { inputMode: "decimal", autoComplete: "off" },
                  input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                }}
              />
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {t("autoScore.help")}
              </Typography>
              {saveError && (
                <Typography role="alert" variant="body2" sx={{ color: "error.main" }}>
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
                    {t("autoScore.tryAgain")}
                  </Button>
                )
              }
            >
              {t("autoScore.loadFailed")}
            </Alert>
          )}
          <Button variant="contained" size="small" onClick={() => setOpen(false)} sx={{ alignSelf: "flex-end" }}>
            {t("autoScore.done")}
          </Button>
        </Box>
      </Popover>
    </>
  );
}
