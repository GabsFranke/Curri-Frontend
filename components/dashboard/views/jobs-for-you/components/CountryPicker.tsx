"use client";

import React, { useMemo } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Autocomplete, Box, Chip, TextField } from "@mui/material";
import CancelIcon from "@mui/icons-material/Cancel";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { COUNTRY_CODES, countryNameIn, searchCountries, sortByCountryName } from "@/lib/jobs/countries";
import type { FeedFacetValue } from "@/types/jobs.types";

export interface CountryPickerProps {
  /** Chosen ISO codes, in order. */
  values: string[];
  onChange: (values: string[]) => void;
  /** Most countries that can be chosen; further options are disabled. */
  max: number;
  /** Floating label; leave it out when a visible `<label htmlFor={id}>` names the field. */
  label?: string;
  /** Id of the input (for an outside label). */
  id?: string;
  /** Jobs per country code (facets): those countries are offered first, with their counts. */
  counts?: FeedFacetValue[];
  placeholder?: string;
  helperText?: React.ReactNode;
  disabled?: boolean;
  autoFocus?: boolean;
}

/**
 * Countries as removable chips plus a search to add one: names in the site
 * language, matched without accents (`searchCountries`). Chosen countries are not
 * offered again; at `max` nothing is offered and the list says why.
 */
export default function CountryPicker({
  values,
  onChange,
  max,
  label,
  id,
  counts,
  placeholder,
  helperText,
  disabled = false,
  autoFocus = false,
}: CountryPickerProps) {
  const t = useTranslations("jobsForYou");
  const format = useFormatter();
  const locale = useLocale();
  const allByName = useMemo(() => sortByCountryName(COUNTRY_CODES, locale), [locale]);
  const countryName = (code: string) => countryNameIn(code, locale);
  const countByCode = useMemo(() => new Map((counts ?? []).map((item) => [item.value, item.count])), [counts]);
  const options = useMemo(() => {
    const counted = (counts ?? []).map((item) => item.value).filter((code) => COUNTRY_CODES.includes(code));
    const seen = new Set(counted);
    return [...counted, ...allByName.filter((code) => !seen.has(code))];
  }, [counts, allByName]);

  const atMax = values.length >= max;

  return (
    <Autocomplete<string, true, true, false>
      multiple
      disableClearable
      filterSelectedOptions
      id={id}
      options={options}
      value={values}
      disabled={disabled}
      onChange={(_event, next) => onChange(next.slice(0, max))}
      slotProps={{ paper: { sx: jobsPaperSx } }}
      getOptionLabel={countryName}
      filterOptions={(candidates, { inputValue }) => {
        if (atMax) return [];
        return inputValue.trim() ? searchCountries(inputValue, candidates) : candidates;
      }}
      noOptionsText={
        atMax ? t("countryPicker.atMax", { max }) : t("countryPicker.noMatch")
      }
      renderValue={(selected, getItemProps) =>
        selected.map((code, index) => {
          const { key, ...itemProps } = getItemProps({ index });
          const name = countryName(code);
          return (
            <Chip
              key={key}
              size="small"
              label={name}
              {...itemProps}
              deleteIcon={<CancelIcon titleAccess={t("countryPicker.remove", { name })} />}
              sx={{ maxWidth: "100%" }}
            />
          );
        })
      }
      renderOption={(props, code) => {
        const { key, ...optionProps } = props as React.HTMLAttributes<HTMLLIElement> & { key: React.Key };
        const count = countByCode.get(code);
        return (
          <li key={key} {...optionProps}>
            <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2, width: "100%" }}>
              <span>{countryName(code)}</span>
              {count !== undefined && (
                <Box component="span" sx={{ color: "text.secondary", flexShrink: 0 }}>
                  {format.number(count)}
                </Box>
              )}
            </Box>
          </li>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          size="small"
          label={label}
          placeholder={atMax ? undefined : placeholder}
          helperText={helperText}
          autoFocus={autoFocus}
        />
      )}
    />
  );
}
