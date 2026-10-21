import type {
  ApplicationStage,
  ApplicationStatus,
} from "@/components/dashboard/cv-management/types";

/**
 * An application's `stage` after its status becomes `status`: the last open
 * stage it had. An open status says exactly where the application is (moving
 * back is a correction; ACCEPTED is at OFFER); REJECTED and WITHDRAWN keep
 * `previousStage`, the stage it closed at. A new application takes the rule
 * with `previousStage` APPLIED. The backend's `nextApplicationStage` is the
 * same rule; this copy keeps optimistic updates right.
 */
export function nextApplicationStage(
  status: ApplicationStatus,
  previousStage: ApplicationStage
): ApplicationStage {
  switch (status) {
    case "APPLIED":
      return "APPLIED";
    case "INTERVIEWING":
      return "INTERVIEWING";
    case "OFFER":
    case "ACCEPTED":
      return "OFFER";
    case "REJECTED":
    case "WITHDRAWN":
      return previousStage;
  }
}
