"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Box, Button, Chip, Popover, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { countryNameIn, suggestedCountry } from "@/lib/jobs/countries";
import { MAX_LOCATIONS } from "../hooks/useSearchDraft";
import { englishJobsT, type JobsT } from "../jobsT";
import CountryPicker from "./CountryPicker";

export const LOCATION_HINT = englishJobsT("locationButton.hint");

export interface LocationButtonProps {
  /** The draft's Location (ISO codes). */
  locations: string[];
  onChange: (locations: string[]) => void;
  /** Controlled popover, so another control can open it (Enter without a Location); uncontrolled when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  /** The draft is still loading: no suggestion yet (the Location is not known). */
  loading?: boolean;
  variant?: "text" | "outlined";
  /**
   * Below `sm`, an empty Location shows only its icon (named "Choose
   * location", the hint in its tooltip), so a narrow bar keeps room for its
   * text.
   */
  compactWhenEmpty?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * Accessible name of a button with countries: what it shows first (WCAG 2.5.3,
 * "Argentina +1", or "AR +1" below `sm`), then every country when it shows
 * fewer: "Location: Argentina +1 (Argentina, Brazil)", "Location: AR (Argentina)".
 */
export function locationButtonName(
  locations: readonly string[],
  narrow: boolean,
  t: JobsT = englishJobsT,
  locale = "en"
): string {
  const names = locations.map((code) => countryNameIn(code, locale));
  const first = narrow ? locations[0] : names[0];
  const shown = locations.length > 1 ? t("locationButton.shownMore", { first, more: locations.length - 1 }) : first;
  return narrow || locations.length > 1
    ? t("locationButton.nameWithAll", { shown, names: names.join(", ") })
    : t("locationButton.name", { shown });
}

/** "Argentina", "Argentina +1"; ISO codes ("AR +1") below `sm`. */
function LocationLabel({ locations, compact }: { locations: string[]; compact: boolean }) {
  const t = useTranslations("jobsForYou");
  const locale = useLocale();
  if (locations.length === 0) {
    return compact ? (
      <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
        {t("locationButton.choose")}
      </Box>
    ) : (
      <>{t("locationButton.choose")}</>
    );
  }
  const shown = (first: string) =>
    locations.length > 1 ? t("locationButton.shownMore", { first, more: locations.length - 1 }) : first;
  return (
    <>
      <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
        {shown(countryNameIn(locations[0], locale))}
      </Box>
      <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
        {shown(locations[0])}
      </Box>
    </>
  );
}

/**
 * The search "Location" (A2): a button with the chosen countries that opens a
 * popover with the country picker (1 to 3 countries, saved with the draft),
 * what the Location means and Done. Without a country it reads "Choose
 * location" in the warning colour, and the popover offers the browser's
 * country in one click (never applied by itself). Escape and Done close the
 * popover and return focus to the button.
 */
export default function LocationButton({
  locations,
  onChange,
  open: openProp,
  onOpenChange,
  disabled = false,
  loading = false,
  variant = "text",
  compactWhenEmpty = false,
  sx,
}: LocationButtonProps) {
  const t = useTranslations("jobsForYou");
  const locale = useLocale();
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down("sm"));
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputId = useId();
  const labelId = useId();
  const empty = locations.length === 0;
  // Read after mount: navigator does not exist during the server render.
  const [suggestion, setSuggestion] = useState<string | null>(null);
  useEffect(() => {
    setSuggestion(suggestedCountry());
  }, []);

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  // Focus goes back to the button however the popover closed (it may have opened from elsewhere).
  const wasOpenRef = useRef(open);
  useEffect(() => {
    if (wasOpenRef.current && !open) buttonRef.current?.focus();
    wasOpenRef.current = open;
  }, [open]);

  // Empty and compact: the icon alone below `sm`, so it carries the name and the hint.
  const compact = compactWhenEmpty && empty && !loading;
  let name: string | undefined;
  if (compact) name = t("locationButton.choose");
  // Without countries (or while loading) the visible text is the name.
  else if (!empty && !loading) name = locationButtonName(locations, narrow, t, locale);

  return (
    <>
      {/* Not over its own popover. */}
      <Tooltip title={compact && !disabled && !open ? t("locationButton.hint") : ""} describeChild>
        <Button
          ref={buttonRef}
          variant={variant}
          color="inherit"
          onClick={() => setOpen(true)}
          disabled={disabled}
          startIcon={<PlaceOutlinedIcon />}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={name}
          sx={[
            {
              flexShrink: 0,
              whiteSpace: "nowrap",
              color: empty && !loading ? "warning.main" : "text.primary",
              ...(variant === "outlined" && { borderColor: "divider" }),
            },
            compact && { minWidth: { xs: 0, sm: 64 }, "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 } } },
            ...(Array.isArray(sx) ? sx : [sx]),
          ]}
        >
          {loading ? t("locationButton.location") : <LocationLabel locations={locations} compact={compact} />}
        </Button>
      </Tooltip>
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
            "aria-labelledby": labelId,
            sx: { ...jobsPaperSx, mt: 1, p: 2, width: 360, maxWidth: "calc(100% - 32px)" },
          },
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          <Typography id={labelId} component="label" htmlFor={inputId} variant="subtitle2">
            {t("locationButton.location")}
          </Typography>
          <CountryPicker
            id={inputId}
            values={locations}
            onChange={onChange}
            max={MAX_LOCATIONS}
            placeholder={t("locationButton.addCountry")}
            disabled={disabled}
            autoFocus
          />
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("locationButton.help")}
          </Typography>
          {empty && suggestion && (
            <Chip
              size="small"
              variant="outlined"
              color="primary"
              icon={<AddIcon />}
              label={countryNameIn(suggestion, locale)}
              aria-label={t("locationButton.add", { name: countryNameIn(suggestion, locale) })}
              onClick={() => onChange([suggestion])}
              disabled={disabled}
              sx={{ alignSelf: "flex-start" }}
            />
          )}
          <Button variant="contained" size="small" onClick={() => setOpen(false)} sx={{ alignSelf: "flex-end" }}>
            {t("locationButton.done")}
          </Button>
        </Box>
      </Popover>
    </>
  );
}
