import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { CV_FILTER_PARAM, withParams } from "../cv-management/cvRoutes";

/** The application open in the drawer: `?application=<id>`. */
export const APPLICATION_PARAM = "application";

/**
 * An application's id is a UUID: any other value of `?application=` names
 * none (e.g. `saved-jobs`, whose detail key would be another list's).
 */
const APPLICATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** How the page shows the applications: `?view=list`, or the board without it. */
export const VIEW_PARAM = "view";
export type ApplicationsViewMode = "board" | "list";

/**
 * The Applications page's state in the URL, so a reload, Back and a shared
 * link keep it: the CV filter (`?cv=<id>`, `?cv=none`; a filter change
 * replaces the entry), the view (`?view=list`; replaces it too) and the
 * application open in the drawer
 * (`?application=<id>`, a UUID, else none; opening pushes an entry, so
 * Back closes it).
 * `closeApplication` goes back when `openApplication` opened it in this
 * mount and the filter has not changed since, else it replaces the entry
 * without it. Every write keeps the other keys and the pathname.
 */
export function useApplicationsUrlState() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const search = searchParams.toString();
  const cvFilter = searchParams.get(CV_FILTER_PARAM) || null;
  const applicationParam = searchParams.get(APPLICATION_PARAM);
  const applicationId = applicationParam && APPLICATION_ID.test(applicationParam) ? applicationParam : null;
  const view: ApplicationsViewMode = searchParams.get(VIEW_PARAM) === "list" ? "list" : "board";
  /** True while the open drawer was opened by `openApplication` in this mount. */
  const openedHereRef = useRef(false);

  useEffect(() => {
    if (!applicationId) openedHereRef.current = false;
  }, [applicationId]);

  const write = useCallback(
    (params: Record<string, string | null>, mode: "push" | "replace") => {
      const href = withParams(pathname, search, params);
      if (mode === "push") router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router, search]
  );

  const setCvFilter = useCallback(
    (next: string | null) => {
      if (next === cvFilter) return;
      // Back would now also undo the filter: closing the drawer replaces the entry instead.
      openedHereRef.current = false;
      write({ [CV_FILTER_PARAM]: next }, "replace");
    },
    [cvFilter, write]
  );

  const setView = useCallback(
    (next: ApplicationsViewMode) => {
      if (next === view) return;
      openedHereRef.current = false;
      write({ [VIEW_PARAM]: next === "list" ? "list" : null }, "replace");
    },
    [view, write]
  );

  const openApplication = useCallback(
    (id: string) => {
      if (id === applicationId) return;
      if (!applicationId) openedHereRef.current = true;
      write({ [APPLICATION_PARAM]: id }, applicationId ? "replace" : "push");
    },
    [applicationId, write]
  );

  const closeApplication = useCallback(() => {
    if (!applicationId) return;
    if (openedHereRef.current) {
      openedHereRef.current = false;
      router.back();
      return;
    }
    write({ [APPLICATION_PARAM]: null }, "replace");
  }, [applicationId, router, write]);

  return { cvFilter, applicationId, view, setCvFilter, setView, openApplication, closeApplication };
}
