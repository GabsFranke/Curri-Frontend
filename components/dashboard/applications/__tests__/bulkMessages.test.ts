import type { BulkApplicationsRequest } from "@/lib/api/applications";
import { bulkFailedMessage, bulkResultMessage } from "../list/bulkMessages";

const failed = (...ids: string[]) => ids.map((id) => ({ id, reason: "error" as const }));

describe("bulkResultMessage", () => {
  const cases: [BulkApplicationsRequest, string][] = [
    [{ action: "move", ids: ["a", "b"], status: "REJECTED" }, "Moved 2 applications to Rejected"],
    [{ action: "move", ids: ["a"], status: "OFFER" }, "Moved 1 application to Offer"],
    [{ action: "delete", ids: ["a", "b", "c"] }, "Deleted 3 applications"],
  ];

  it.each(cases)("says what %j did when all of it succeeded", (request, message) => {
    expect(bulkResultMessage(request, { succeeded: request.ids, failed: [] })).toEqual({ message, severity: "success" });
  });

  it("counts both sides of a partial failure", () => {
    expect(
      bulkResultMessage({ action: "move", ids: ["a", "b", "c"], status: "REJECTED" }, { succeeded: ["a"], failed: failed("b", "c") })
    ).toEqual({ message: "1 moved, 2 could not be moved", severity: "warning" });
    expect(bulkResultMessage({ action: "delete", ids: ["a", "b"] }, { succeeded: ["a"], failed: failed("b") })).toEqual({
      message: "1 deleted, 1 could not be deleted",
      severity: "warning",
    });
  });

  it("is an error when nothing succeeded", () => {
    expect(bulkResultMessage({ action: "delete", ids: ["a", "b"] }, { succeeded: [], failed: failed("a", "b") })).toEqual({
      message: "Could not delete the 2 applications. Please try again.",
      severity: "error",
    });
  });
});

describe("bulkFailedMessage", () => {
  it("names one application or counts them", () => {
    expect(bulkFailedMessage("move", 1)).toBe("Could not move the application. Please try again.");
    expect(bulkFailedMessage("move", 4)).toBe("Could not move the 4 applications. Please try again.");
  });
});
