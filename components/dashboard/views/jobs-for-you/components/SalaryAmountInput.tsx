"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Autocomplete,
  Box,
  Chip,
  InputAdornment,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { formatSalaryAmount, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { SalaryFilterPeriod } from "@/types/jobs.types";
import { useSalaryOptions } from "../hooks/useSalaryOptions";

const SHORTHAND: Record<string, number> = { k: 1_000, m: 1_000_000 };

/**
 * A typed salary amount: digits with optional grouping ("2,000,000"), or a
 * number with a k or m shorthand ("80k", "1.5m"). `undefined` for a blank
 * text, null for anything else (e.g. "1.5" without a shorthand).
 */
export function parseSalaryAmount(text: string): number | null | undefined {
  const compact = text.replace(/[\s,]/g, "").toLowerCase();
  if (!compact) return undefined;
  if (/^\d+$/.test(compact)) return Number(compact);
  const match = /^(\d+(?:\.\d+)?)([km])$/.exec(compact);
  return match ? Math.round(Number(match[1]) * SHORTHAND[match[2]]) : null;
}

const groupDigits = (amount: number) => amount.toLocaleString("en-US");

let currencyNames: Intl.DisplayNames | null | undefined;

/** "Argentine Peso (ARS)"; the code alone when Intl does not know it. */
export function currencyLabel(code: string): string {
  if (currencyNames === undefined) {
    try {
      currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });
    } catch {
      currencyNames = null;
    }
  }
  let name: string | undefined;
  try {
    name = currencyNames?.of(code);
  } catch {
    name = undefined;
  }
  return name && name !== code ? `${name} (${code})` : code;
}

export interface SalaryAmountInputProps {
  /** The staged minimum (in the shown currency and period), if any. */
  amount?: number;
  /** The chosen currency; null until the user's default one is known. */
  currency: string | null;
  period: SalaryFilterPeriod;
  /** A new currency or period: the caller clears the amount (it is never re-interpreted). */
  onCurrencyChange: (currency: string) => void;
  onPeriodChange: (period: SalaryFilterPeriod) => void;
  /** A typed or suggested amount (undefined: none) with the currency and period it is in. */
  onAmountChange: (amount: number | undefined, currency: string, period: SalaryFilterPeriod) => void;
}

/**
 * The salary minimum of the filters dialog: a currency picker (from
 * `salary-options`, the user's default currency first chosen), "Per month" /
 * "Per year", an amount field (grouped digits as you type, "80k" and "1.5m"
 * accepted) and suggested amounts for that currency and period.
 */
export default function SalaryAmountInput({
  amount,
  currency,
  period,
  onCurrencyChange,
  onPeriodChange,
  onAmountChange,
}: SalaryAmountInputProps) {
  const { options, error, isValidating } = useSalaryOptions(currency, period);
  // Until the default is known nothing can be typed; if it cannot be loaded, USD (the filter's default).
  const shownCurrency = currency ?? options?.defaultCurrency ?? (error ? "USD" : null);
  /** Text that does not parse yet (e.g. "1.5" before its "m"); otherwise the amount is shown grouped. */
  const [pendingText, setPendingText] = useState<string | null>(null);

  useEffect(() => {
    setPendingText(null);
  }, [currency, period]);

  const currencies = useMemo(() => {
    const list = options?.currencies ?? [];
    return shownCurrency && !list.includes(shownCurrency) ? [shownCurrency, ...list] : list;
  }, [options?.currencies, shownCurrency]);

  const suggestions = !isValidating && shownCurrency ? (options?.suggestions ?? []) : [];
  const shownText = pendingText ?? (amount !== undefined ? groupDigits(amount) : "");
  const invalid = pendingText !== null;
  const perLabel = period === "month" ? "per month" : "per year";

  const handleText = (text: string) => {
    if (!shownCurrency) return;
    const parsed = parseSalaryAmount(text);
    if (parsed === null) {
      setPendingText(text);
      onAmountChange(undefined, shownCurrency, period);
      return;
    }
    setPendingText(null);
    onAmountChange(parsed, shownCurrency, period);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1.5 }}>
        <Autocomplete<string, false, true, false>
          disableClearable
          options={currencies}
          // Always controlled: "" (no option) while the default currency is unknown.
          value={shownCurrency ?? ""}
          onChange={(_event, code) => {
            if (code && code !== shownCurrency) onCurrencyChange(code);
          }}
          getOptionLabel={currencyLabel}
          loading={!options && !error}
          disabled={!shownCurrency}
          sx={{ flex: "1 1 240px", minWidth: 0 }}
          renderInput={(params) => <TextField {...params} size="small" label="Currency" />}
        />
        <ToggleButtonGroup
          exclusive
          size="small"
          value={period}
          onChange={(_event, next: SalaryFilterPeriod | null) => {
            if (next && next !== period) onPeriodChange(next);
          }}
          aria-label="Salary period"
          sx={{ flexShrink: 0 }}
        >
          <ToggleButton value="month">Per month</ToggleButton>
          <ToggleButton value="year">Per year</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <TextField
        size="small"
        label={`Minimum ${perLabel}`}
        value={shownText}
        onChange={(event) => handleText(event.target.value)}
        disabled={!shownCurrency}
        error={invalid}
        helperText={
          invalid
            ? "Use digits, or k and m: 80k, 1.5m."
            : "Type an amount, or use k and m: 80k, 1.5m."
        }
        slotProps={{
          htmlInput: { inputMode: "decimal", autoComplete: "off" },
          input: {
            startAdornment: shownCurrency ? <InputAdornment position="start">{shownCurrency}</InputAdornment> : undefined,
          },
        }}
        sx={{ maxWidth: 320 }}
      />

      {suggestions.length > 0 && shownCurrency && (
        <Box>
          <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.75 }}>
            {`Suggestions ${perLabel}`}
          </Typography>
          <Box role="group" aria-label={`Suggested amounts ${perLabel}`} sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {suggestions.map((suggestion) => {
              const selected = !invalid && amount === suggestion;
              return (
                <Chip
                  key={suggestion}
                  label={formatSalaryAmount(suggestion, shownCurrency)}
                  variant={selected ? "filled" : "outlined"}
                  color={selected ? "primary" : "default"}
                  aria-pressed={selected}
                  onClick={() => {
                    setPendingText(null);
                    onAmountChange(suggestion, shownCurrency, period);
                  }}
                />
              );
            })}
          </Box>
        </Box>
      )}
      {error !== undefined && (
        <Typography variant="caption" color="text.secondary">
          {getJobsErrorMessage(error, "Could not load the currencies and suggested amounts.")}
        </Typography>
      )}
    </Box>
  );
}
