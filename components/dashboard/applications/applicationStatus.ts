import { ApplicationStatuses } from "../cv-management/types";
import type { ApplicationStatus } from "../cv-management/types";
import type { ApplicationsT } from "./applicationsT";

/**
 * How an application's status looks everywhere: its label and its palette
 * colour. The one copy; nothing else keeps a status map.
 */

/** Every status, in the order a menu or a select lists them. */
export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  ApplicationStatuses.APPLIED,
  ApplicationStatuses.INTERVIEWING,
  ApplicationStatuses.OFFER,
  ApplicationStatuses.REJECTED,
  ApplicationStatuses.WITHDRAWN,
  ApplicationStatuses.ACCEPTED,
];

/** Still going (Applied, Interviewing, Offer received); the others are closed. */
export const isOpenStatus = (status: ApplicationStatus): boolean =>
  status === ApplicationStatuses.APPLIED ||
  status === ApplicationStatuses.INTERVIEWING ||
  status === ApplicationStatuses.OFFER;

/**
 * The statuses in English. The page's own text comes from `app.applications.status` (see `statusLabel`);
 * this stays for the components outside the Applications page that still name a status from here.
 */
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  [ApplicationStatuses.APPLIED]: "Applied",
  [ApplicationStatuses.INTERVIEWING]: "Interviewing",
  [ApplicationStatuses.OFFER]: "Offer received",
  [ApplicationStatuses.REJECTED]: "Rejected",
  [ApplicationStatuses.WITHDRAWN]: "Withdrawn",
  [ApplicationStatuses.ACCEPTED]: "Accepted",
};

/** A status's name in the site language. */
export const statusLabel = (status: ApplicationStatus, t: ApplicationsT): string => t(`status.${status}`);

/** A theme palette colour, or "default": the neutral grey. */
export type ApplicationStatusColor =
  | "warning"
  | "success"
  | "info"
  | "error"
  | "default";

// Status colors - Applied=yellow, Interviewing=green, Offer=blue, Rejected=red, Withdrawn=gray, Accepted=green
export const getStatusColor = (status: string): ApplicationStatusColor => {
  switch (status) {
    case ApplicationStatuses.APPLIED:
      return "warning";
    case ApplicationStatuses.INTERVIEWING:
      return "success";
    case ApplicationStatuses.OFFER:
      return "info";
    case ApplicationStatuses.REJECTED:
      return "error";
    case ApplicationStatuses.WITHDRAWN:
      return "default";
    case ApplicationStatuses.ACCEPTED:
      return "success";
    default:
      return "default";
  }
};

/** A status dot's colour (a theme path for `bgcolor`): the palette colour, grey for the neutral one. */
export const statusDotColor = (status: string): string => {
  const color = getStatusColor(status);
  return color === "default" ? "text.disabled" : `${color}.main`;
};
