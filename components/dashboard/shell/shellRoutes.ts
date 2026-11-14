import { APPLICATIONS_PATH, MY_CVS_PATH } from "@/components/dashboard/cv-management/cvRoutes";

/** The dashboard sections the nav links to. */
export type ShellSection =
  | "jobs"
  | "cvs"
  | "applications"
  | "profile"
  | "templates"
  | "billing"
  | "settings";

export const SHELL_PATHS: Record<ShellSection, string> = {
  jobs: "/dashboard/jobs-for-you",
  cvs: MY_CVS_PATH,
  applications: APPLICATIONS_PATH,
  profile: "/dashboard/profile",
  templates: "/dashboard/cv-templates",
  billing: "/dashboard/billing",
  settings: "/dashboard/settings",
};

/** The New template page. */
export const NEW_TEMPLATE_PATH = `${SHELL_PATHS.templates}/new`;

export interface ShellRoute {
  /** What the chat's open or closed choice is remembered under. */
  key: string;
  /** The nav section the page belongs to (null outside them). */
  section: ShellSection | null;
  /** CV editing or template editing: the chat opens by default. */
  isWorkspace: boolean;
  /** The CV or template a workspace edits. */
  entityId: string | null;
  /** Set on a plain page under a section (`New CV`); the breadcrumb names it from the `app.shell.pages` messages. */
  pageLabel?: string;
}

/** Sections whose `/<id>` pages are workspaces. */
const WORKSPACE_SECTIONS: ShellSection[] = ["cvs", "templates"];

/** Pages under a workspace section that are plain pages, not workspaces, with their names. */
const PLAIN_PAGES: Partial<Record<ShellSection, ReadonlyMap<string, string>>> = {
  cvs: new Map([["new", "New CV"]]),
  templates: new Map([["new", "New template"]]),
};

/**
 * Where a dashboard path sits in the shell. Sections match regardless of case,
 * like the `[view]` route does; an id keeps the case it was written in.
 */
export function getShellRoute(pathname: string): ShellRoute {
  const lowerPath = pathname.toLowerCase();
  for (const section of Object.keys(SHELL_PATHS) as ShellSection[]) {
    const base = SHELL_PATHS[section];
    if (lowerPath === base) {
      return { key: section, section, isWorkspace: false, entityId: null };
    }
    if (lowerPath.startsWith(`${base}/`)) {
      const id = pathname.slice(base.length + 1).split("/")[0];
      const page = id.toLowerCase();
      const pageLabel = PLAIN_PAGES[section]?.get(page);
      if (pageLabel) {
        return { key: `${section}-${page}`, section, isWorkspace: false, entityId: null, pageLabel };
      }
      const isWorkspace = WORKSPACE_SECTIONS.includes(section) && id !== "";
      return {
        key: isWorkspace ? `${section}-workspace` : section,
        section,
        isWorkspace,
        entityId: isWorkspace ? id : null,
      };
    }
  }
  return { key: pathname, section: null, isWorkspace: false, entityId: null };
}
