import useSWR from "swr";
import type { SalaryFilterPeriod, SalaryOptions } from "@/types/jobs.types";
import { useJobsData } from "../context/JobsDataContext";

/** The inbox's key, or the public board's, which also names its Location (`where`). */
export type SalaryOptionsKey =
  | readonly ["jobs-salary-options", string, SalaryFilterPeriod]
  | readonly ["jobs-salary-options", string, SalaryFilterPeriod, "board", string];

/** An answer with the request it belongs to, so a previous request's answer is never taken for the current one. */
interface KeyedSalaryOptions {
  request: string;
  options: SalaryOptions;
}

/** Currency the salary filter means when the user's default cannot be loaded (the backend's default). */
const FALLBACK_CURRENCY = "USD";

const requestId = (currency: string, period: SalaryFilterPeriod, where = "") => `${currency}|${period}|${where}`;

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
 * - On the public board (the jobs data context), every request also names
 *   the board's Location (`where`).
 */
export function useSalaryOptions(chosenCurrency: string | null, period: SalaryFilterPeriod, where?: string) {
  const { scope, getSalaryOptions } = useJobsData();
  const keyOf = (currency: string, keyPeriod: SalaryFilterPeriod): SalaryOptionsKey =>
    scope === "member"
      ? ["jobs-salary-options", currency, keyPeriod]
      : ["jobs-salary-options", currency, keyPeriod, scope, where ?? ""];
  const fetchSalaryOptions = async (key: SalaryOptionsKey): Promise<KeyedSalaryOptions> => {
    const [, currency, keyPeriod] = key;
    const keyWhere = key.length === 5 ? key[4] : "";
    return {
      request: requestId(currency, keyPeriod, keyWhere),
      options: await getSalaryOptions({
        currency: currency || undefined,
        period: keyPeriod,
        ...(keyWhere ? { where: keyWhere } : {}),
      }),
    };
  };
  const list = useSWR<KeyedSalaryOptions, unknown, SalaryOptionsKey>(
    keyOf("", "year"),
    fetchSalaryOptions,
    SWR_OPTIONS
  );
  const currency =
    chosenCurrency ?? list.data?.options.defaultCurrency ?? (list.error !== undefined ? FALLBACK_CURRENCY : null);
  const suggested = useSWR<KeyedSalaryOptions, unknown, SalaryOptionsKey | null>(
    currency ? keyOf(currency, period) : null,
    fetchSalaryOptions,
    { ...SWR_OPTIONS, keepPreviousData: true }
  );

  const current =
    currency !== null &&
    !suggested.isValidating &&
    suggested.error === undefined &&
    suggested.data?.request === requestId(currency, period, scope === "member" ? "" : (where ?? ""));

  return {
    currency,
    currencies: list.data?.options.currencies,
    listError: list.error,
    suggestions: current && suggested.data ? suggested.data.options.suggestions : NO_SUGGESTIONS,
    suggestionsError: suggested.error,
  };
}
