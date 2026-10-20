import type {
  ApplicationStage,
  ApplicationStatus,
} from "@/components/dashboard/cv-management/types";
import { nextApplicationStage } from "../applicationStage";

describe("nextApplicationStage", () => {
  it.each<[ApplicationStatus, ApplicationStage, ApplicationStage]>([
    // An open status says where the application is, whatever came before.
    ["APPLIED", "APPLIED", "APPLIED"],
    ["APPLIED", "OFFER", "APPLIED"],
    ["INTERVIEWING", "APPLIED", "INTERVIEWING"],
    ["INTERVIEWING", "OFFER", "INTERVIEWING"],
    ["OFFER", "APPLIED", "OFFER"],
    ["OFFER", "INTERVIEWING", "OFFER"],
    ["ACCEPTED", "APPLIED", "OFFER"],
    ["ACCEPTED", "OFFER", "OFFER"],
    // A closed status keeps the stage it closed at.
    ["REJECTED", "APPLIED", "APPLIED"],
    ["REJECTED", "INTERVIEWING", "INTERVIEWING"],
    ["REJECTED", "OFFER", "OFFER"],
    ["WITHDRAWN", "APPLIED", "APPLIED"],
    ["WITHDRAWN", "INTERVIEWING", "INTERVIEWING"],
    ["WITHDRAWN", "OFFER", "OFFER"],
  ])("%s after stage %s is stage %s", (status, previousStage, stage) => {
    expect(nextApplicationStage(status, previousStage)).toBe(stage);
  });

  const follow = (statuses: ApplicationStatus[]) =>
    statuses.reduce<ApplicationStage>(
      (stage, status) => nextApplicationStage(status, stage),
      "APPLIED"
    );

  it("interviewing, back to applied, then rejected is rejected after applying", () => {
    expect(follow(["APPLIED", "INTERVIEWING", "APPLIED", "REJECTED"])).toBe("APPLIED");
  });

  it("interviewing then rejected is rejected after interviews", () => {
    expect(follow(["APPLIED", "INTERVIEWING", "REJECTED"])).toBe("INTERVIEWING");
  });

  it("an offer then withdrawn is a declined offer", () => {
    expect(follow(["APPLIED", "INTERVIEWING", "OFFER", "WITHDRAWN"])).toBe("OFFER");
  });
});
