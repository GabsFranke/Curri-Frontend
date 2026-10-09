"use client";

import React, { useMemo, useState } from "react";
import { Autocomplete, Box, Chip, TextField, createFilterOptions } from "@mui/material";
import CancelIcon from "@mui/icons-material/Cancel";
import { MAX_FILTER_TERMS, MAX_FILTER_TERM_LENGTH, normalizeTerm } from "@/lib/jobs/jobFilters";
import type { FeedFacetValue } from "@/types/jobs.types";

/** Suggestions shown at once while typing. */
const MAX_SHOWN_SUGGESTIONS = 50;

const filterSuggestions = createFilterOptions<string>({ limit: MAX_SHOWN_SUGGESTIONS });

const NO_SUGGESTIONS: FeedFacetValue[] = [];

export interface FilterTermInputProps {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  /** Facet values offered while typing, with their job counts; free text is always allowed. */
  suggestions?: FeedFacetValue[];
  /**
   * A comma also adds the typed term. Off where values contain commas
   * ("Acme, Inc.", "Berlin, Germany"): there only Enter or a suggestion adds.
   */
  commaAdds?: boolean;
  placeholder?: string;
  helperText?: string;
}

/**
 * Free-text filter terms as chips: Enter (or a comma) adds the typed term,
 * Backspace in the empty input removes the last chip, leaving the field adds
 * what was typed. At most 20 terms of up to 60 characters, case-insensitive
 * duplicates ignored.
 */
export default function FilterTermInput({
  label,
  values,
  onChange,
  suggestions = NO_SUGGESTIONS,
  commaAdds = true,
  placeholder,
  helperText,
}: FilterTermInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(
    () => suggestions.filter((item) => item.value.length <= MAX_FILTER_TERM_LENGTH).map((item) => item.value),
    [suggestions]
  );
  const counts = useMemo(() => new Map(suggestions.map((item) => [item.value, item.count])), [suggestions]);

  /** Adds new terms; returns the first rejected one (too long or over the limit), if any. */
  const addTerms = (raw: string[]): string | null => {
    let next = values;
    let rejected: string | null = null;
    let problem: string | null = null;
    for (const item of raw) {
      const term = normalizeTerm(item);
      if (!term || next.some((value) => value.toLowerCase() === term.toLowerCase())) continue;
      if (term.length > MAX_FILTER_TERM_LENGTH) {
        problem = `Use at most ${MAX_FILTER_TERM_LENGTH} characters per term.`;
        rejected ??= term;
        continue;
      }
      if (next.length >= MAX_FILTER_TERMS) {
        problem = `You can add up to ${MAX_FILTER_TERMS} terms here.`;
        rejected ??= term;
        break;
      }
      next = [...next, term];
    }
    setError(problem);
    if (next !== values) onChange(next);
    return rejected;
  };

  return (
    <Autocomplete<string, true, true, true>
      multiple
      freeSolo
      autoSelect
      disableClearable
      options={options}
      filterOptions={filterSuggestions}
      value={values}
      inputValue={inputValue}
      onInputChange={(_event, value, reason) => {
        if (reason === "input") setError(null);
        if (reason === "input" && commaAdds && value.includes(",")) {
          const parts = value.split(",");
          const rest = parts.pop() ?? "";
          const rejected = addTerms(parts);
          setInputValue(rejected ?? rest);
          return;
        }
        setInputValue(value);
      }}
      onChange={(_event, next, reason) => {
        if (reason === "removeOption") {
          setError(null);
          onChange(next);
          return;
        }
        const added = next.filter((value) => !values.includes(value));
        const rejected = addTerms(added);
        // Keep a rejected term in the input so it can be shortened.
        if (rejected) setInputValue(rejected);
      }}
      renderValue={(selected, getItemProps) =>
        selected.map((value, index) => {
          const { key, ...itemProps } = getItemProps({ index });
          return (
            <Chip
              key={key}
              size="small"
              label={value}
              {...itemProps}
              deleteIcon={<CancelIcon titleAccess={`Remove ${value}`} />}
              sx={{ maxWidth: "100%" }}
            />
          );
        })
      }
      renderOption={(props, option) => {
        const { key, ...optionProps } = props as React.HTMLAttributes<HTMLLIElement> & { key: React.Key };
        const count = counts.get(option);
        return (
          <li key={key} {...optionProps}>
            <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2, width: "100%" }}>
              <Box component="span" sx={{ overflowWrap: "anywhere" }}>
                {option}
              </Box>
              {count !== undefined && (
                <Box component="span" sx={{ color: "text.secondary", flexShrink: 0 }}>
                  {count.toLocaleString("en-US")}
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
          placeholder={values.length === 0 ? placeholder : undefined}
          error={Boolean(error)}
          helperText={error ?? helperText}
        />
      )}
    />
  );
}
