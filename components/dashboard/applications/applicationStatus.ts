import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import { ApplicationStatuses } from "../cv-management/types";
import type { ApplicationStatus } from "../cv-management/types";

/**
 * How an application's status looks everywhere: its label, its palette
 * colour and the soft chip. The one copy; nothing else keeps a status map.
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

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  [ApplicationStatuses.APPLIED]: "Applied",
  [ApplicationStatuses.INTERVIEWING]: "Interviewing",
  [ApplicationStatuses.OFFER]: "Offer received",
  [ApplicationStatuses.REJECTED]: "Rejected",
  [ApplicationStatuses.WITHDRAWN]: "Withdrawn",
  [ApplicationStatuses.ACCEPTED]: "Accepted",
};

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

/** A soft chip: the status colour as text on a light tint of it; the neutral one in the primary text colour, as grey on grey is hard to read. */
export const statusChipSx = (color: ApplicationStatusColor) => (theme: Theme) =>
  color === "default"
    ? { bgcolor: theme.palette.action.selected, color: theme.palette.text.primary }
    : {
        bgcolor: alpha(theme.palette[color].main, 0.14),
        color:
          theme.palette.mode === "dark"
            ? theme.palette[color].light
            : theme.palette[color].dark,
      };
