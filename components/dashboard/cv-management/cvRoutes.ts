/**
 * URL helpers for My CVs and the Applications page, shared by the views,
 * the tabs, the CV List panel and the CV actions (same idea as
 * `app/[locale]/jobs/jobsRoutes.ts`).
 */

/** My CVs: the All CVs gallery tab. */
export const MY_CVS_PATH = "/dashboard/my-cvs";

/** The Applications page: the user's applications, as a board. */
export const APPLICATIONS_PATH = "/dashboard/applications";

/** The Applications page's CV filter: `?cv=<id>` (sent with that CV) or `?cv=none` (sent without one). */
export const CV_FILTER_PARAM = "cv";
export const NO_CV_FILTER = "none";

/** A CV's own tab in My CVs. */
export const cvPath = (cvId: string): string => `${MY_CVS_PATH}/${cvId}`;

/** The New CV page: paste a posting, score it, then tailor a CV. */
export const NEW_CV_PATH = `${MY_CVS_PATH}/new`;

/**
 * The New CV page, starting from a saved or scored job when `postingId` is
 * given, and following the scoring run `runId` (the one a paste queued).
 * `templateId` starts with that template chosen (a template's Use this
 * template); it stays in the address while the page moves on to the job.
 */
export const newCvPath = (postingId?: string | null, runId?: string | null, templateId?: string | null): string => {
  const query: string[] = [];
  if (postingId) {
    query.push(`postingId=${encodeURIComponent(postingId)}`);
    if (runId) query.push(`runId=${encodeURIComponent(runId)}`);
  }
  if (templateId) query.push(`templateId=${encodeURIComponent(templateId)}`);
  return query.length > 0 ? `${NEW_CV_PATH}?${query.join("&")}` : NEW_CV_PATH;
};

/**
 * `path` with the query string `search` and `params` written over it: a
 * value sets its key, null removes it, the other keys stay.
 */
export function withParams(path: string, search: string, params: Record<string, string | null>): string {
  const query = new URLSearchParams(search);
  for (const [key, value] of Object.entries(params)) {
    if (value === null) query.delete(key);
    else query.set(key, value);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/**
 * The Applications page filtered to a CV (its id, or `NO_CV_FILTER`), or
 * all of them (null), keeping the other keys of `search`.
 */
export const applicationsPath = (cvFilter: string | null = null, search = ""): string =>
  withParams(APPLICATIONS_PATH, search, { [CV_FILTER_PARAM]: cvFilter });
