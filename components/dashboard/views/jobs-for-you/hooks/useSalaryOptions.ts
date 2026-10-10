import useSWR from "swr";
import { getSalaryOptions } from "@/lib/api/jobs";
import type { SalaryFilterPeriod, SalaryOptions } from "@/types/jobs.types";

export type SalaryOptionsKey = readonly ["jobs-salary-options", string, SalaryFilterPeriod];

const fetchSalaryOptions = ([, currency, period]: SalaryOptionsKey) =>
  getSalaryOptions({ currency: currency || undefined, period });

/**
 * Currencies of the salary filter and suggested amounts in `currency` per
 * `period` (`GET salary-options`); a null `currency` asks for the user's
 * default one. Nothing is loaded while `enabled` is false. The previous
 * answer stays while another loads (`isValidating`), so the currency list
 * does not flicker; its suggestions belong to the previous currency then.
 */
export function useSalaryOptions(currency: string | null, period: SalaryFilterPeriod, enabled = true) {
  const { data, error, isValidating } = useSWR<SalaryOptions, unknown, SalaryOptionsKey | null>(
    enabled ? ["jobs-salary-options", currency ?? "", period] : null,
    fetchSalaryOptions,
    { keepPreviousData: true, revalidateOnFocus: false }
  );
  return { options: data, error, isValidating };
}
