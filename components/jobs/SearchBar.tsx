"use client";

import React, { useState } from "react";
import { Box, Button, Chip, InputAdornment, TextField, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import SearchIcon from "@mui/icons-material/Search";
import { useJobsText } from "@/lib/jobs/useJobsText";

/** Maximum keyword length accepted by `GET /jobs/search` (`q`). */
const MAX_QUERY_LENGTH = 200;

export interface SimpleSearchBarProps {
  variant?: "simple";
  /**
   * Initial keyword. The input is uncontrolled after mount, so pass a `key`
   * that changes with the URL to reset it.
   */
  defaultValue?: string;
  /** Called with the trimmed keyword; when set, the native form submission is prevented. */
  onSearch?: (query: string) => void;
  /** Form `action` for a native GET submission (e.g. "/jobs"), used when `onSearch` is not set. */
  action?: string;
  /** Input name, defaults to "q". */
  name?: string;
  /** Accessible label of the input, defaults to the "Search jobs" message. */
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

export interface MultiSearchBarProps {
  variant: "multi";
  /** Queries shown as read-only chips. */
  queries: string[];
  /** Caption and group label, defaults to the "Searching for" message. */
  label?: string;
  /** Text shown when `queries` is empty. */
  emptyText?: string;
  sx?: SxProps<Theme>;
}

export type SearchBarProps = SimpleSearchBarProps | MultiSearchBarProps;

function SimpleSearchBar({
  defaultValue = "",
  onSearch,
  action,
  name = "q",
  label,
  placeholder,
  disabled = false,
  sx,
}: SimpleSearchBarProps) {
  const { t } = useJobsText();
  const [query, setQuery] = useState(defaultValue);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!onSearch) return;
    event.preventDefault();
    onSearch(query.trim());
  };

  return (
    <Box
      component="form"
      role="search"
      method="get"
      action={action}
      onSubmit={handleSubmit}
      sx={[
        { display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <TextField
        name={name}
        type="search"
        size="small"
        fullWidth
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder ?? t("searchBar.placeholder")}
        disabled={disabled}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
          htmlInput: { "aria-label": label ?? t("searchBar.label"), maxLength: MAX_QUERY_LENGTH },
        }}
      />
      <Button type="submit" variant="contained" disabled={disabled} sx={{ flexShrink: 0 }}>
        {t("searchBar.submit")}
      </Button>
    </Box>
  );
}

function MultiSearchBar({
  queries,
  label,
  emptyText,
  sx,
}: MultiSearchBarProps) {
  const { t } = useJobsText();
  const shownLabel = label ?? t("searchBar.searchingFor");
  return (
    <Box role="group" aria-label={shownLabel} sx={Array.isArray(sx) ? sx : [sx]}>
      <Typography
        variant="caption"
        component="p"
        sx={{
          color: "text.secondary",
          mb: 0.5
        }}>
        {shownLabel}
      </Typography>
      {queries.length === 0 ? (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {emptyText ?? t("searchBar.empty")}
        </Typography>
      ) : (
        <Box
          component="ul"
          sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 }}
        >
          {queries.map((query, index) => (
            <li key={`${query}-${index}`}>
              <Chip
                size="small"
                variant="outlined"
                icon={<SearchIcon />}
                label={query}
                sx={{ maxWidth: "100%" }}
              />
            </li>
          ))}
        </Box>
      )}
    </Box>
  );
}

/**
 * `simple`: a keyword search form (role="search") that submits `q`.
 * `multi`: the active multi-query search as read-only chips.
 */
export default function SearchBar(props: SearchBarProps) {
  return props.variant === "multi" ? (
    <MultiSearchBar {...props} />
  ) : (
    <SimpleSearchBar {...props} />
  );
}
