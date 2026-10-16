"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import { formatSalaryAmount, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import type { SalaryFilterPeriod } from "@/types/jobs.types";
import { useSalaryOptions } from "../hooks/useSalaryOptions";

const SHORTHAND: Record<string, number> = { k: 1_000, m: 1_000_000 };

/** The decimal separator of a locale ("," for es-AR, "." for en-US). */
function decimalSeparator(locale: string): string {
  try {
    return new Intl.NumberFormat(locale).formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
  } catch {
    return ".";
  }
}

const countOf = (text: string, character: string) => text.split(character).length - 1;

/**
 * A typed salary amount, as people write it in any locale: "2000000",
 * "2,000,000", "2.000.000", "1.500.000,00", "$80,000", "ARS 2.000.000", or
 * with a k or m shorthand ("80k", "1,5m", "2.5M"). Rules: spaces,
 * apostrophes, currency symbols and codes are ignored; when both "." and ","
 * appear, the last one is the decimal separator; a separator that repeats
 * groups thousands; a single one followed by exactly 3 digits and no
 * shorthand groups thousands ("2.500" is 2,500); any other single one is a
 * decimal ("1,5" is 1.5). A 3-digit tail after more than 3 digits ("1234,567")
 * is decimal only when that separator is `locale`'s decimal one. Returns the
 * whole amount (rounded), `undefined` for a blank text, null for anything else.
 */
export function parseSalaryAmount(text: string, locale = "en-US"): number | null | undefined {
  if (!text.trim()) return undefined;
  let value = text
    .replace(/[\s'’]/g, "")
    .replace(/\p{Sc}/gu, "")
    // A currency code (or the letters of a symbol such as R$) right before or after the digits.
    .replace(/^[a-z]{1,3}(?=\d)/i, "")
    .replace(/(?<=\d)[a-z]{3}$/i, "");
  const suffix = /[km]$/i.exec(value)?.[0].toLowerCase();
  if (suffix) value = value.slice(0, -1);
  if (!/^\d(?:[\d.,]*\d)?$/.test(value)) return null;

  const dots = countOf(value, ".");
  const commas = countOf(value, ",");
  let decimal: string | null = null;
  if (dots > 0 && commas > 0) {
    decimal = value.lastIndexOf(".") > value.lastIndexOf(",") ? "." : ",";
    if (countOf(value, decimal) > 1) return null;
  } else if (dots + commas === 1) {
    const separator = dots > 0 ? "." : ",";
    const [integer, fraction] = value.split(separator);
    if (fraction.length !== 3 || suffix) decimal = separator;
    else if (integer.length > 3) {
      if (separator !== decimalSeparator(locale)) return null;
      decimal = separator;
    }
  }

  const [integer, fraction = ""] = decimal ? value.split(decimal) : [value];
  if (/[.,]/.test(integer) && (!/^\d{1,3}(?:[.,]\d{3})+$/.test(integer) || new Set(integer.replace(/\d/g, "")).size > 1)) {
    return null;
  }
  const amount = Math.round(Number(`${integer.replace(/[.,]/g, "")}.${fraction || "0"}`) * (suffix ? SHORTHAND[suffix] : 1));
  return Number.isSafeInteger(amount) ? amount : null;
}

/** An amount with the locale's grouping ("2.000.000" in es-AR). */
export function formatAmountInput(amount: number, locale = "en-US"): string {
  try {
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount);
  } catch {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
  }
}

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

const browserLocale = () => (typeof navigator !== "undefined" && navigator.language) || "en-US";

export interface SalaryAmountInputProps {
  /** The public board's Location (comma-separated ISO codes), which its salary options are for. */
  where?: string;
  /** The staged minimum (in the shown currency and period), if any. */
  amount?: number;
  /** The chosen currency; null until the user's default one is known. */
  currency: string | null;
  period: SalaryFilterPeriod;
  /** A new currency or period: the caller clears the amount (it is never re-interpreted). */
  onCurrencyChange: (currency: string) => void;
  onPeriodChange: (period: SalaryFilterPeriod) => void;
  /** A committed or suggested amount (undefined: none) with the currency and period it is in. */
  onAmountChange: (amount: number | undefined, currency: string, period: SalaryFilterPeriod) => void;
  /** Locale of the typed amounts and their grouping; the browser's by default. */
  locale?: string;
}

/**
 * The salary minimum of the filters dialog: a currency picker (from
 * `salary-options`, the user's default currency first chosen), "Per month" /
 * "Per year", an amount field and suggested amounts for that currency and
 * period. The amount is read and formatted when the field is left or Enter is
 * pressed, never while typing; text that cannot be read shows an error and
 * keeps the last valid amount.
 */
export default function SalaryAmountInput({
  amount,
  currency,
  period,
  onCurrencyChange,
  onPeriodChange,
  onAmountChange,
  locale: localeProp,
  where,
}: SalaryAmountInputProps) {
  const locale = useMemo(() => localeProp ?? browserLocale(), [localeProp]);
  // Until the default currency is known nothing can be typed; if it cannot be loaded, USD (the filter's default).
  const {
    currency: shownCurrency,
    currencies,
    listError,
    suggestions,
    suggestionsError,
  } = useSalaryOptions(currency, period, where);

  const [text, setText] = useState(() => (amount === undefined ? "" : formatAmountInput(amount, locale)));
  const [error, setError] = useState<string | null>(null);

  // A new staged amount (committed, suggested, removed from the chips) shows formatted.
  useEffect(() => {
    setText(amount === undefined ? "" : formatAmountInput(amount, locale));
    setError(null);
  }, [amount, locale]);

  // A new currency or period starts from an empty field (the caller cleared the amount). The
  // shown currency counts: pinning the default one (the same currency) keeps the field.
  const choiceRef = useRef(`${shownCurrency}|${period}`);
  useEffect(() => {
    const choice = `${shownCurrency}|${period}`;
    if (choiceRef.current === choice) return;
    choiceRef.current = choice;
    setText("");
    setError(null);
  }, [shownCurrency, period]);

  const options = useMemo(() => {
    const list = currencies ?? [];
    return shownCurrency && !list.includes(shownCurrency) ? [shownCurrency, ...list] : list;
  }, [currencies, shownCurrency]);

  const perLabel = period === "month" ? "per month" : "per year";

  /** Reads the typed text: a valid amount is staged and shown formatted; anything else keeps the staged one. */
  const commit = () => {
    if (!shownCurrency) return;
    const parsed = parseSalaryAmount(text, locale);
    if (parsed === null) {
      setError("Type the amount in digits, or with k or m: 80k, 1,5m.");
      return;
    }
    setError(null);
    if (parsed !== undefined) setText(formatAmountInput(parsed, locale));
    if (parsed !== amount) onAmountChange(parsed, shownCurrency, period);
  };

  const optionsError = listError ?? suggestionsError;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", gap: 1.5 }}>
        <Autocomplete<string, false, true, false>
          disableClearable
          options={options}
          // Always controlled: "" (no option) while the default currency is unknown.
          value={shownCurrency ?? ""}
          onChange={(_event, code) => {
            if (code && code !== shownCurrency) onCurrencyChange(code);
          }}
          getOptionLabel={currencyLabel}
          loading={currencies === undefined && listError === undefined}
          disabled={!shownCurrency}
          slotProps={{ paper: { sx: jobsPaperSx } }}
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
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setError(null);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          }
        }}
        disabled={!shownCurrency}
        error={Boolean(error)}
        helperText={error ?? "Type an amount, or use k and m: 80k, 1,5m."}
        slotProps={{
          // Text, not decimal: k and m must be on the keyboard.
          htmlInput: { inputMode: "text", autoComplete: "off" },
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
              const selected = !error && amount === suggestion;
              return (
                <Chip
                  key={suggestion}
                  label={formatSalaryAmount(suggestion, shownCurrency)}
                  variant={selected ? "filled" : "outlined"}
                  color={selected ? "primary" : "default"}
                  aria-pressed={selected}
                  onClick={() => {
                    setError(null);
                    setText(formatAmountInput(suggestion, locale));
                    onAmountChange(suggestion, shownCurrency, period);
                  }}
                />
              );
            })}
          </Box>
        </Box>
      )}
      {optionsError !== undefined && (
        <Typography variant="caption" color="text.secondary">
          {getJobsErrorMessage(optionsError, "Could not load the currencies and suggested amounts.")}
        </Typography>
      )}
    </Box>
  );
}
