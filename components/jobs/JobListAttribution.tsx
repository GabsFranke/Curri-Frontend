"use client";

import { Box, Link, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { EXCHANGE_RATES_CREDIT, isConvertedSalary } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobListing } from "@/types/jobs.types";

export interface JobListAttributionProps {
  /** The jobs shown in the list. */
  jobs: ReadonlyArray<
    Pick<
      JobListing,
      "attribution" | "isRemote" | "salaryMin" | "salaryMax" | "salaryCurrency" | "salaryMinUsd" | "salaryMaxUsd"
    >
  >;
  /**
   * Adds "Rates By Exchange Rate API" when a shown job has a salary converted
   * to USD (pages that filter or show salaries in USD; the rates' terms ask for it).
   */
  creditExchangeRates?: boolean;
  /** The page filters salaries with the rates (a USD minimum): credit them whatever is shown. */
  exchangeRatesInUse?: boolean;
  sx?: SxProps<Theme>;
}

interface Credit {
  name: string;
  /** The provider's site, or null when it is unknown. */
  href: string | null;
  /** Whether every shown job of the provider is remote. */
  remoteOnly: boolean;
}

/**
 * Sites of providers whose job URLs are not on their own site (Careerjet
 * links each job through a tracking host).
 */
const PROVIDER_SITES: Readonly<Record<string, string>> = {
  Careerjet: "https://www.careerjet.com",
};

/** The provider's site: a known one, else the origin of an http(s) job URL. */
function providerSite(name: string, jobUrl: string): string | null {
  if (PROVIDER_SITES[name]) return PROVIDER_SITES[name];
  try {
    const url = new URL(jobUrl);
    if (url.protocol === "https:" || url.protocol === "http:") return url.origin;
  } catch {
    // Not an absolute URL: credit the provider by name only.
  }
  return null;
}

/** One credit per provider name among the jobs, in order of appearance. */
function listCredits(jobs: JobListAttributionProps["jobs"]): Credit[] {
  const credits = new Map<string, Credit>();
  for (const { attribution, isRemote } of jobs) {
    if (!attribution?.name) continue;
    const known = credits.get(attribution.name);
    if (known) {
      known.remoteOnly = known.remoteOnly && isRemote === true;
      continue;
    }
    credits.set(attribution.name, {
      name: attribution.name,
      href: providerSite(attribution.name, attribution.url),
      remoteOnly: isRemote === true,
    });
  }
  return Array.from(credits.values());
}

/**
 * Provider credit under a job list (L4): a small line per provider whose
 * jobs are shown, linking to its site: "Remote jobs from Himalayas" when
 * every shown job of it is remote, "Jobs from Careerjet" otherwise; and,
 * the exchange rates' credit when a shown salary was converted to USD
 * (`creditExchangeRates`) or the page filters with them (`exchangeRatesInUse`).
 * Renders nothing when there is nothing to credit.
 */
export default function JobListAttribution({
  jobs,
  creditExchangeRates = false,
  exchangeRatesInUse = false,
  sx,
}: JobListAttributionProps) {
  const { t } = useJobsText();
  const credits = listCredits(jobs);
  const ratesUsed = exchangeRatesInUse || (creditExchangeRates && jobs.some(isConvertedSalary));
  if (credits.length === 0 && !ratesUsed) return null;
  return (
    <Box sx={[{ display: "flex", flexWrap: "wrap", columnGap: 2, rowGap: 0.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {credits.map(({ name, href, remoteOnly }) => {
        const label = t(remoteOnly ? "attribution.remoteJobsFrom" : "attribution.jobsFrom", { name });
        return (
          <Typography key={name} variant="caption" sx={{ color: "text.secondary" }}>
            {href ? (
              <Link href={href} target="_blank" rel="noopener" underline="hover">
                {label}
              </Link>
            ) : (
              label
            )}
          </Typography>
        );
      })}
      {ratesUsed && (
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          <Link href={EXCHANGE_RATES_CREDIT.href} target="_blank" rel="noopener" underline="hover">
            {t("salary.ratesCredit")}
          </Link>
        </Typography>
      )}
    </Box>
  );
}
