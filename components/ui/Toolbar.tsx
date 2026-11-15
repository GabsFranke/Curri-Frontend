"use client";

import { useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import InputBase from "@mui/material/InputBase";
import ClearIcon from "@mui/icons-material/Clear";
import SearchIcon from "@mui/icons-material/Search";
import { useTranslations } from "next-intl";

export interface ToolbarFilterOption {
  value: string;
  label: string;
}

export interface ToolbarProps {
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    /** Accessible name of the search input. */
    label: string;
    /** Shows a Clear search button while there is text; focus goes back to the input after it. */
    onClear?: () => void;
  };
  filters?: {
    /** Accessible name of the chip group, e.g. "Status". */
    label: string;
    options: ToolbarFilterOption[];
    value: string;
    onChange: (value: string) => void;
  };
  /** Extra controls at the end of the row (sort, view toggle). */
  children?: ReactNode;
}

/** Search and one group of filter chips above a collection. One chip is pressed at a time. */
export default function Toolbar({ search, filters, children }: ToolbarProps) {
  const t = useTranslations("common");
  const inputRef = useRef<HTMLInputElement>(null);
  const clearable = Boolean(search?.onClear && search.value);
  return (
    <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
      {search && (
        <Box
          sx={(theme) => ({
            display: "flex",
            alignItems: "center",
            gap: 1,
            height: 36,
            flex: "1 1 16rem",
            maxWidth: "26rem",
            minWidth: 0,
            px: 1.5,
            borderRadius: `${theme.tokens.radius.md}px`,
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            color: "text.secondary",
            transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:focus-within": { borderColor: "primary.main" },
          })}
        >
          <SearchIcon fontSize="small" aria-hidden />
          <InputBase
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            placeholder={search.placeholder}
            inputRef={inputRef}
            inputProps={{ "aria-label": search.label, type: "search" }}
            sx={{
              flex: 1,
              minWidth: 0,
              color: "text.primary",
              typography: "body2",
              // With its own Clear search button, the browser's clear button would make two.
              ...(search.onClear && { "& input::-webkit-search-cancel-button": { WebkitAppearance: "none" } }),
            }}
          />
          {clearable && (
            <IconButton
              size="small"
              color="inherit"
              aria-label={t("ui.toolbar.clearSearch")}
              onClick={() => {
                search.onClear?.();
                inputRef.current?.focus();
              }}
              sx={{ mr: -0.75, p: 0.5 }}
            >
              <ClearIcon fontSize="small" />
            </IconButton>
          )}
        </Box>
      )}
      {filters && (
        <Box role="group" aria-label={filters.label} sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
          {filters.options.map((option) => {
            const pressed = option.value === filters.value;
            return (
              <ButtonBase
                key={option.value}
                aria-pressed={pressed}
                onClick={() => filters.onChange(option.value)}
                sx={(theme) => ({
                  height: 30,
                  px: 1.4,
                  borderRadius: `${theme.tokens.radius.pill}px`,
                  border: 1,
                  borderColor: pressed ? theme.palette.primary.line : "divider",
                  bgcolor: pressed ? theme.palette.primary.soft : "transparent",
                  color: pressed ? "text.primary" : "text.secondary",
                  typography: "body2",
                  transition: `background-color ${theme.tokens.motion.fast}ms, border-color ${theme.tokens.motion.fast}ms, color ${theme.tokens.motion.fast}ms`,
                  "&:hover": { borderColor: pressed ? theme.palette.primary.line : "text.secondary" },
                  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
                })}
              >
                {option.label}
              </ButtonBase>
            );
          })}
        </Box>
      )}
      {children}
    </Box>
  );
}
