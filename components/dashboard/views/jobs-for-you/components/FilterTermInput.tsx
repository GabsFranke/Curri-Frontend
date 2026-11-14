"use client";

import React, { useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Autocomplete, Box, Chip, TextField, createFilterOptions } from "@mui/material";
import CancelIcon from "@mui/icons-material/Cancel";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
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
 * what was typed. Only a chip's x or Backspace removes a term; chosen terms
 * are not offered again as suggestions. At most 20 terms of up to 60
 * characters, case-insensitive duplicates ignored; terms that cannot be added
 * stay in the input.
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
  const t = useTranslations("jobsForYou");
  const format = useFormatter();
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(
    () => suggestions.filter((item) => item.value.length <= MAX_FILTER_TERM_LENGTH).map((item) => item.value),
    [suggestions]
  );
  const counts = useMemo(() => new Map(suggestions.map((item) => [item.value, item.count])), [suggestions]);

  /** Adds new terms; returns, in order, the ones that could not be added (too long or over the limit). */
  const addTerms = (raw: string[]): string[] => {
    let next = values;
    const leftover: string[] = [];
    let problem: string | null = null;
    for (const item of raw) {
      const term = normalizeTerm(item);
      if (!term || next.some((value) => value.toLowerCase() === term.toLowerCase())) continue;
      if (term.length > MAX_FILTER_TERM_LENGTH) {
        problem = t("filterTermInput.tooLong", { max: MAX_FILTER_TERM_LENGTH });
        leftover.push(term);
      } else if (next.length >= MAX_FILTER_TERMS) {
        problem = t("filterTermInput.tooMany", { max: MAX_FILTER_TERMS });
        leftover.push(term);
      } else {
        next = [...next, term];
      }
    }
    setError(problem);
    if (next !== values) onChange(next);
    return leftover;
  };

  /** Adds the typed text (Enter or leaving the field); what cannot be added stays in the input. */
  const commitTyped = (typed: string[]) => {
    const leftover = addTerms(typed);
    if (leftover.length > 0) setInputValue(leftover.join(", "));
  };

  return (
    <Autocomplete<string, true, true, true>
      multiple
      freeSolo
      autoSelect
      disableClearable
      // A chosen value never shows (or gets highlighted) in the list, so Enter
      // or leaving the field cannot toggle it off.
      filterSelectedOptions
      options={options}
      filterOptions={filterSuggestions}
      slotProps={{ paper: { sx: jobsPaperSx } }}
      value={values}
      inputValue={inputValue}
      onInputChange={(_event, value, reason) => {
        if (reason === "input") setError(null);
        if (reason === "input" && commaAdds && value.includes(",")) {
          const parts = value.split(",");
          const rest = parts.pop() ?? "";
          const leftover = addTerms(parts);
          setInputValue(leftover.length > 0 ? [...leftover, rest.trim()].filter(Boolean).join(", ") : rest);
          return;
        }
        setInputValue(value);
      }}
      onChange={(event, next, reason) => {
        if (reason === "removeOption") {
          // Enter or leaving the field adds the typed text; it never removes a chosen value.
          const committing = event.type === "blur" || (event as React.KeyboardEvent).key === "Enter";
          if (committing) {
            commitTyped([inputValue]);
            return;
          }
          setError(null);
          onChange(next);
          return;
        }
        commitTyped(next.filter((value) => !values.includes(value)));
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
              deleteIcon={<CancelIcon titleAccess={t("filterTermInput.remove", { value })} />}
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
          placeholder={values.length === 0 ? placeholder : undefined}
          error={Boolean(error)}
          helperText={error ?? helperText}
        />
      )}
    />
  );
}
