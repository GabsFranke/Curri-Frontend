import type { BulkApplicationsRequest } from "@/lib/api/applications";
import { bulkFailedMessage, bulkResultMessage } from "../list/bulkMessages";
import { t } from "./applicationsT.harness";

const failed = (...ids: string[]) => ids.map((id) => ({ id, reason: "error" as const }));
const gone = (...ids: string[]) => ids.map((id) => ({ id, reason: "not_found" as const }));

describe("bulkResultMessage", () => {
  const cases: [BulkApplicationsRequest, string][] = [
    [{ action: "move", ids: ["a", "b"], status: "REJECTED" }, "Moved 2 applications to Rejected"],
    [{ action: "move", ids: ["a"], status: "OFFER" }, "Moved 1 application to Offer"],
    [{ action: "delete", ids: ["a", "b", "c"] }, "Deleted 3 applications"],
  ];

  it.each(cases)("says what %j did when all of it succeeded", (request, message) => {
    expect(bulkResultMessage(request, { succeeded: request.ids, failed: [] }, t)).toEqual({ message, severity: "success" });
  });

  it("counts both sides of a partial failure", () => {
    expect(
      bulkResultMessage({ action: "move", ids: ["a", "b", "c"], status: "REJECTED" }, { succeeded: ["a"], failed: failed("b", "c") }, t)
    ).toEqual({ message: "1 moved, 2 could not be moved", severity: "warning" });
    expect(bulkResultMessage({ action: "delete", ids: ["a", "b"] }, { succeeded: ["a"], failed: failed("b") }, t)).toEqual({
      message: "1 deleted, 1 could not be deleted",
      severity: "warning",
    });
  });

  it("says the applications the server no longer has are gone, not to try again", () => {
    expect(bulkResultMessage({ action: "move", ids: ["a", "b"], status: "OFFER" }, { succeeded: [], failed: gone("a", "b") }, t)).toEqual({
      message: "The 2 applications no longer exist.",
      severity: "warning",
    });
    expect(bulkResultMessage({ action: "delete", ids: ["a"] }, { succeeded: [], failed: gone("a") }, t)).toEqual({
      message: "The application no longer exists.",
      severity: "warning",
    });
    expect(
      bulkResultMessage({ action: "move", ids: ["a", "b", "c"], status: "OFFER" }, { succeeded: ["a", "b"], failed: gone("c") }, t)
    ).toEqual({ message: "2 moved, 1 no longer exists", severity: "warning" });
    expect(bulkResultMessage({ action: "delete", ids: ["a", "b", "c"] }, { succeeded: ["a"], failed: gone("b", "c") }, t)).toEqual({
      message: "1 deleted, 2 no longer exist",
      severity: "warning",
    });
  });

  it("asks to try again when any failure was not because the application is gone", () => {
    const mixed = [...gone("b"), ...failed("c")];
    expect(bulkResultMessage({ action: "move", ids: ["a", "b", "c"], status: "OFFER" }, { succeeded: ["a"], failed: mixed }, t)).toEqual({
      message: "1 moved, 2 could not be moved",
      severity: "warning",
    });
    expect(bulkResultMessage({ action: "move", ids: ["b", "c"], status: "OFFER" }, { succeeded: [], failed: mixed }, t)).toEqual({
      message: "Could not move the 2 applications. Please try again.",
      severity: "error",
    });
  });

  it("is an error when nothing succeeded", () => {
    expect(bulkResultMessage({ action: "delete", ids: ["a", "b"] }, { succeeded: [], failed: failed("a", "b") }, t)).toEqual({
      message: "Could not delete the 2 applications. Please try again.",
      severity: "error",
    });
  });
});

describe("bulkFailedMessage", () => {
  it("names one application or counts them", () => {
    expect(bulkFailedMessage("move", 1, t)).toBe("Could not move the application. Please try again.");
    expect(bulkFailedMessage("move", 4, t)).toBe("Could not move the 4 applications. Please try again.");
  });
});
