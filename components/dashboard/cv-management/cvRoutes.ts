/**
 * URL helpers for My CVs and the Applications page, shared by the views,
 * the tabs, the CV List panel and the CV actions (same idea as
 * `app/jobs/jobsRoutes.ts`).
 */

/** My CVs: the All CVs gallery tab. */
export const MY_CVS_PATH = "/dashboard/my-cvs";

/** The Applications page: applications of the CV selected in the CV List panel. */
export const APPLICATIONS_PATH = "/dashboard/applications";

/** A CV's own tab in My CVs. */
export const cvPath = (cvId: string): string => `${MY_CVS_PATH}/${cvId}`;
