import useSWR from "swr";
import { getSalaryOptions } from "@/lib/api/jobs";
import type { SalaryFilterPeriod, SalaryOptions } from "@/types/jobs.types";

export type SalaryOptionsKey = readonly ["jobs-salary-options", string, SalaryFilterPeriod];

/** An answer with the request it belongs to, so a previous request's answer is never taken for the current one. */
interface KeyedSalaryOptions {
  request: string;
  options: SalaryOptions;
}

/** Currency the salary filter means when the user's default cannot be loaded (the backend's default). */
const FALLBACK_CURRENCY = "USD";

const requestId = (currency: string, period: SalaryFilterPeriod) => `${currency}|${period}`;

const fetchSalaryOptions = async ([, currency, period]: SalaryOptionsKey): Promise<KeyedSalaryOptions> => ({
  request: requestId(currency, period),
  options: await getSalaryOptions({ currency: currency || undefined, period }),
});

const SWR_OPTIONS = { revalidateOnFocus: false } as const;
const NO_SUGGESTIONS: number[] = [];

/**
 * Salary filter options (`GET salary-options`).
 *
 * - The currency list and the user's default currency come from a request
 *   without a currency, so a currency the backend does not know (an old
 *   link) cannot hide them.
 * - `currency` is the chosen one, else that default, else USD when the
 *   default cannot be loaded; null while it loads.
 * - The suggestions are for `currency` and `period`, returned only once that
 *   very request answered without an error (never the previous currency's
 *   or period's).
 */
export function useSalaryOptions(chosenCurrency: string | null, period: SalaryFilterPeriod) {
  const list = useSWR<KeyedSalaryOptions, unknown, SalaryOptionsKey>(
    ["jobs-salary-options", "", "year"],
    fetchSalaryOptions,
    SWR_OPTIONS
  );
  const currency =
    chosenCurrency ?? list.data?.options.defaultCurrency ?? (list.error !== undefined ? FALLBACK_CURRENCY : null);
  const suggested = useSWR<KeyedSalaryOptions, unknown, SalaryOptionsKey | null>(
    currency ? ["jobs-salary-options", currency, period] : null,
    fetchSalaryOptions,
    { ...SWR_OPTIONS, keepPreviousData: true }
  );

  const current =
    currency !== null &&
    !suggested.isValidating &&
    suggested.error === undefined &&
    suggested.data?.request === requestId(currency, period);

  return {
    currency,
    currencies: list.data?.options.currencies,
    listError: list.error,
    suggestions: current && suggested.data ? suggested.data.options.suggestions : NO_SUGGESTIONS,
    suggestionsError: suggested.error,
  };
}
