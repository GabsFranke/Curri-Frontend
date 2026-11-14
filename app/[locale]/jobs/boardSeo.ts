/**
 * What search engines read about the public job board: the bare board's
 * title and description, and the JSON-LD of the board and of a job's page.
 * Shared by the pages' metadata and the `@structured` slot (no server-only
 * imports here).
 */
import { BOARD_PATH } from "@/lib/jobs/boardUrlState";
import type { BoardStats } from "@/types/jobs.types";
import { inLanguage, localizedUrl } from "@/lib/i18n/seo";

/** The bare board's title and description: the indexed `/jobs`. */
export const BOARD_TITLE = "Free Job Board: Browse the Latest Jobs";
export const BOARD_DESCRIPTION =
  "Browse the newest jobs from company job boards and job sites. Filter by remote work, salary and seniority. " +
  "Sign up free to see how well you match each job.";

/** A count as the site writes it: "21,509". */
const count = (value: number) => value.toLocaleString("en-US");

/** The bare board's description once its stats load: "Search 21,509 open jobs from 1,966 companies, free. ..." */
export function boardDescriptionWithStats({ jobs, companies }: Pick<BoardStats, "jobs" | "companies">): string {
  return (
    `Search ${count(jobs)} open ${jobs === 1 ? "job" : "jobs"} from ${count(companies)} ` +
    `${companies === 1 ? "company" : "companies"}, free. Updated daily. ` +
    "Filter by remote work, salary and seniority."
  );
}

export interface Crumb {
  name: string;
  url: string;
}

export const homeCrumb = (locale: string): Crumb => ({ name: "Home", url: localizedUrl(locale, "/") });
const boardCrumb = (locale: string): Crumb => ({ name: "Jobs", url: localizedUrl(locale, BOARD_PATH) });

/** schema.org BreadcrumbList of `trail`, from the home page down (the blog's too). */
export function breadcrumbList(trail: Crumb[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: crumb.url,
    })),
  };
}

/**
 * The board as a schema.org CollectionPage of the site, in `locale`. No JobPosting: that
 * belongs on each job's own page, never on a list of jobs.
 */
export function boardCollectionPage(locale: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: BOARD_TITLE,
    description: BOARD_DESCRIPTION,
    url: boardCrumb(locale).url,
    ...inLanguage(locale),
    isPartOf: { "@type": "WebSite", name: "Curri", url: homeCrumb(locale).url },
  };
}

/** The board's breadcrumb: Home > Jobs, in `locale`. */
export const boardBreadcrumb = (locale: string) => breadcrumbList([homeCrumb(locale), boardCrumb(locale)]);

/** A job page's breadcrumb: Home > Jobs > the job's title, at its canonical URL (the job has one, whatever the locale; Home and Jobs are in `locale`). */
export const jobBreadcrumb = (title: string, url: string, locale: string) =>
  breadcrumbList([homeCrumb(locale), boardCrumb(locale), { name: title, url }]);
