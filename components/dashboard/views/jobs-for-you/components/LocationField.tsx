"use client";

import React, { useEffect, useId, useState } from "react";
import { Box, Chip, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import { countryName, suggestedCountry } from "@/lib/jobs/countries";
import { MAX_LOCATIONS } from "../hooks/useSearchDraft";
import CountryPicker from "./CountryPicker";

export const LOCATION_HINT = "Add the country you can work from";
export const LOCATION_HELP = "We search remote jobs open to candidates in these countries, plus jobs open worldwide.";

export interface LocationFieldProps {
  /** The draft's Location (ISO codes). */
  locations: string[];
  onChange: (locations: string[]) => void;
  disabled?: boolean;
  /** The draft is still loading: no hint or suggestion yet (the Location is not known). */
  loading?: boolean;
  /** Id given to the hint shown while no country is chosen (for `aria-describedby` of a disabled Search). */
  hintId?: string;
  /** Shown to the right of the country field from `sm` (e.g. the Search button). */
  action?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * The search "Location" (L2): the countries the user can work from, as
 * removable chips with a field to add one (at most 3). Without a country it
 * shows the hint and, when the browser language names a region, a one-click
 * suggestion (both wait while the draft loads); it never adds one by itself.
 */
export default function LocationField({
  locations,
  onChange,
  disabled = false,
  loading = false,
  hintId,
  action,
  sx,
}: LocationFieldProps) {
  const inputId = useId();
  // Read after mount: navigator does not exist during the server render.
  const [suggestion, setSuggestion] = useState<string | null>(null);
  useEffect(() => {
    setSuggestion(suggestedCountry());
  }, []);

  const empty = !loading && locations.length === 0;

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 1 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Typography component="label" htmlFor={inputId} variant="subtitle2" sx={{ alignSelf: "flex-start" }}>
        Location
      </Typography>
      {empty && (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
          <Typography id={hintId} variant="body2" color="text.secondary">
            {LOCATION_HINT}
          </Typography>
          {suggestion && (
            <Chip
              size="small"
              variant="outlined"
              color="primary"
              icon={<AddIcon />}
              label={countryName(suggestion)}
              aria-label={`Add ${countryName(suggestion)}`}
              onClick={() => onChange([suggestion])}
              disabled={disabled}
            />
          )}
        </Box>
      )}
      <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { sm: "flex-start" }, gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <CountryPicker
            id={inputId}
            values={locations}
            onChange={onChange}
            max={MAX_LOCATIONS}
            placeholder="Add a country"
            helperText={LOCATION_HELP}
            disabled={disabled}
          />
        </Box>
        {action && <Box sx={{ display: "flex", flexShrink: 0 }}>{action}</Box>}
      </Box>
    </Box>
  );
}
