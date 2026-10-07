"use client";

import React, { useState } from "react";
import { Box, Button, Chip, Menu, MenuItem } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import CheckIcon from "@mui/icons-material/Check";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import type { JobSearchFilters, MatchTier } from "@/types/jobs.types";
import { MATCH_TIER_THRESHOLDS, formatSalaryRange } from "@/lib/jobs/jobUtils";
import { formatSourceName } from "./JobSourceBadge";

/** Default annual minimum salary steps offered by the salary menu. */
export const DEFAULT_SALARY_OPTIONS = [50000, 80000, 100000, 150000];

const TIER_OPTIONS: Array<{ tier: MatchTier; label: string }> = [
  { tier: "strong", label: `Strong ${MATCH_TIER_THRESHOLDS.strong}+` },
  {
    tier: "moderate",
    label: `Moderate ${MATCH_TIER_THRESHOLDS.moderate}-${MATCH_TIER_THRESHOLDS.strong - 1}`,
  },
  { tier: "weak", label: `Weak under ${MATCH_TIER_THRESHOLDS.moderate}` },
];

export interface FilterChipsProps {
  /** Current filters; unset keys mean "no filter". */
  value: JobSearchFilters;
  /** Receives the full merged filter object; cleared filters are removed, never set to false or []. */
  onFilterChange: (filters: JobSearchFilters) => void;
  /** Selectable provider ids; the source group is hidden when fewer than two. */
  sources: string[];
  /** `single` keeps at most one source selected (the public endpoint takes one `source`). Defaults to `multiple`. */
  sourceSelection?: "multiple" | "single";
  /** Shows the match tier group (dashboard only). */
  showMatchTier?: boolean;
  /** Annual minimum salary steps; pass [] to hide the salary menu. */
  salaryOptions?: number[];
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

function withFilter<K extends keyof JobSearchFilters>(
  filters: JobSearchFilters,
  key: K,
  next: JobSearchFilters[K] | undefined
): JobSearchFilters {
  const merged = { ...filters };
  if (next === undefined || (Array.isArray(next) && next.length === 0)) {
    delete merged[key];
  } else {
    merged[key] = next;
  }
  return merged;
}

interface ToggleChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  disabled: boolean;
}

function ToggleChip({ label, selected, onClick, disabled }: ToggleChipProps) {
  return (
    <Chip
      size="small"
      label={label}
      clickable
      onClick={onClick}
      disabled={disabled}
      color={selected ? "primary" : "default"}
      variant={selected ? "filled" : "outlined"}
      icon={selected ? <CheckIcon /> : undefined}
      aria-pressed={selected}
    />
  );
}

const groupSx = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 } as const;

/** Filter toggles for remote, minimum salary, source and match tier. */
export default function FilterChips({
  value,
  onFilterChange,
  sources,
  sourceSelection = "multiple",
  showMatchTier = false,
  salaryOptions = DEFAULT_SALARY_OPTIONS,
  disabled = false,
  sx,
}: FilterChipsProps) {
  const [salaryAnchor, setSalaryAnchor] = useState<HTMLElement | null>(null);

  const selectedSources = value.sources ?? [];
  const hasActiveFilters =
    value.remote === true ||
    selectedSources.length > 0 ||
    value.salaryMin !== undefined ||
    value.matchTier !== undefined;

  const toggleSource = (source: string) => {
    const isSelected = selectedSources.includes(source);
    let next: string[];
    if (sourceSelection === "single") {
      next = isSelected ? [] : [source];
    } else {
      next = isSelected
        ? selectedSources.filter((item) => item !== source)
        : [...selectedSources, source];
    }
    onFilterChange(withFilter(value, "sources", next));
  };

  const chooseSalary = (salaryMin: number | undefined) => {
    setSalaryAnchor(null);
    if (salaryMin !== value.salaryMin) {
      onFilterChange(withFilter(value, "salaryMin", salaryMin));
    }
  };

  const salaryLabel =
    value.salaryMin !== undefined
      ? (formatSalaryRange(value.salaryMin, undefined) ?? "Any salary")
      : "Any salary";

  return (
    <Box
      sx={[
        { display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 1 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box role="group" aria-label="Work arrangement" sx={groupSx}>
        <ToggleChip
          label="Remote only"
          selected={value.remote === true}
          disabled={disabled}
          onClick={() =>
            onFilterChange(withFilter(value, "remote", value.remote === true ? undefined : true))
          }
        />
      </Box>

      {salaryOptions.length > 0 && (
        <Box role="group" aria-label="Minimum salary" sx={groupSx}>
          <Chip
            size="small"
            clickable
            disabled={disabled}
            label={salaryLabel}
            color={value.salaryMin !== undefined ? "primary" : "default"}
            variant={value.salaryMin !== undefined ? "filled" : "outlined"}
            icon={<PaymentsOutlinedIcon />}
            onClick={(event) => setSalaryAnchor(event.currentTarget)}
            aria-haspopup="menu"
            aria-expanded={Boolean(salaryAnchor)}
          />
          <Menu
            anchorEl={salaryAnchor}
            open={Boolean(salaryAnchor)}
            onClose={() => setSalaryAnchor(null)}
          >
            <MenuItem
              selected={value.salaryMin === undefined}
              onClick={() => chooseSalary(undefined)}
            >
              Any salary
            </MenuItem>
            {salaryOptions.map((option) => (
              <MenuItem
                key={option}
                selected={value.salaryMin === option}
                onClick={() => chooseSalary(option)}
              >
                {formatSalaryRange(option, undefined) ?? option}
              </MenuItem>
            ))}
          </Menu>
        </Box>
      )}

      {sources.length > 1 && (
        <Box role="group" aria-label="Source" sx={groupSx}>
          {sources.map((source) => (
            <ToggleChip
              key={source}
              label={formatSourceName(source)}
              selected={selectedSources.includes(source)}
              disabled={disabled}
              onClick={() => toggleSource(source)}
            />
          ))}
        </Box>
      )}

      {showMatchTier && (
        <Box role="group" aria-label="Match tier" sx={groupSx}>
          {TIER_OPTIONS.map(({ tier, label }) => (
            <ToggleChip
              key={tier}
              label={label}
              selected={value.matchTier === tier}
              disabled={disabled}
              onClick={() =>
                onFilterChange(
                  withFilter(value, "matchTier", value.matchTier === tier ? undefined : tier)
                )
              }
            />
          ))}
        </Box>
      )}

      {hasActiveFilters && (
        <Button size="small" onClick={() => onFilterChange({})} disabled={disabled}>
          Clear filters
        </Button>
      )}
    </Box>
  );
}
