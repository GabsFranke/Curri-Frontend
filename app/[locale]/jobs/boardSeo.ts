/**
 * What search engines read about the public job board: the bare board's
 * title and description, and the JSON-LD of the board and of a job's page.
 * Shared by the pages' metadata and the `@structured` slot (no server-only
 * imports here).
 */
import { BOARD_PATH } from "@/lib/jobs/boardUrlState";
import type { BoardStats } from "@/types/jobs.types";
import { inLanguage, localizedUrl } from "@/lib/i18n/seo";
import { englishText, type JobsText } from "@/lib/jobs/jobsText";

/**
 * The bare board's title and description: the indexed `/jobs`. Every function here writes in the
 * `text` it is given (the `jobs` translator and the site locale), English without one.
 */
export const boardTitle = ({ t } = englishText) => t("board.title");
export const boardDescription = ({ t } = englishText) => t("board.description");

/** The bare board's description once its stats load: "Search 21,509 open jobs from 1,966 companies, free. ..." */
export function boardDescriptionWithStats(
  { jobs, companies }: Pick<BoardStats, "jobs" | "companies">,
  { t } = englishText
): string {
  return t("board.descriptionWithStats", { jobs, companies });
}

export interface Crumb {
  name: string;
  url: string;
}

export const homeCrumb = (locale: string, { t } = englishText): Crumb => ({
  name: t("board.breadcrumbHome"),
  url: localizedUrl(locale, "/"),
});
const boardCrumb = (locale: string, { t } = englishText): Crumb => ({
  name: t("board.breadcrumbJobs"),
  url: localizedUrl(locale, BOARD_PATH),
});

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
export function boardCollectionPage(locale: string, text: JobsText = englishText): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: boardTitle(text),
    description: boardDescription(text),
    url: boardCrumb(locale, text).url,
    ...inLanguage(locale),
    isPartOf: { "@type": "WebSite", name: "Curri", url: homeCrumb(locale, text).url },
  };
}

/** The board's breadcrumb: Home > Jobs, in `locale`. */
export const boardBreadcrumb = (locale: string, text: JobsText = englishText) =>
  breadcrumbList([homeCrumb(locale, text), boardCrumb(locale, text)]);

/** A job page's breadcrumb: Home > Jobs > the job's title, at its canonical URL (the job has one, whatever the locale; Home and Jobs are in `locale`). */
export const jobBreadcrumb = (title: string, url: string, locale: string, text: JobsText = englishText) =>
  breadcrumbList([homeCrumb(locale, text), boardCrumb(locale, text), { name: title, url }]);
