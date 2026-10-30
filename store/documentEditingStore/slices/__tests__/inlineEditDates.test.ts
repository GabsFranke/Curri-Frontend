// West of Greenwich (UTC-3, no daylight saving): `new Date("2021-03-01")` is
// February 28 here by the local getters, which is how dates used to slip back.
process.env.TZ = "America/Argentina/Buenos_Aires";

import { useDocumentEditingStore } from "../../documentEditingStore";
import type { DocumentData } from "../../types";
import { normalizeDate } from "../inlineEditSlice";

const CV_ID = "cv-dates";

const store = () => useDocumentEditingStore.getState();
const doc = () => store().getDocumentState(CV_ID)!;
const experience = () =>
  (doc().current as unknown as { preview_content: { experience: Record<string, string>[] } }).preview_content
    .experience[0];

beforeEach(() => {
  store().cleanupDocument(CV_ID);
  store().initializeDocument(
    CV_ID,
    {
      id: CV_ID,
      auth0_user_id: "user-1",
      status: "FINALIZED",
      preview_content: {
        summary: "Frontend engineer",
        experience: [{ job_title: "Developer", start_date: "2021-03-01", end_date: "2023-07" }],
      },
      created_at: new Date(),
      updated_at: new Date(),
    } as unknown as DocumentData,
    "cv"
  );
});

/** Clicks a line and commits `text` (Enter, or a click elsewhere). */
const commit = (elementId: string, text: string) => {
  store().startEdit(CV_ID, elementId);
  store().saveEdit(CV_ID, elementId, text);
};

describe("dates typed on the CV paper, west of Greenwich", () => {
  it("runs in a negative offset", () => {
    expect(new Date("2021-03-01").getDate()).toBe(28);
  });

  it("reads ISO dates by hand, keeping their precision", () => {
    expect(normalizeDate("2021-03-15")).toBe("2021-03-15");
    expect(normalizeDate("2021-03")).toBe("2021-03");
    expect(normalizeDate("2021")).toBe("2021");
    expect(normalizeDate("2021-03-01T00:00:00.000Z")).toBe("2021-03-01");
    expect(normalizeDate("2021-02-30")).toBe("2021-02-30");
    expect(normalizeDate("2024-02-29")).toBe("2024-02-29");
    expect(normalizeDate("March 2021")).toBe("2021-03-01");
    expect(normalizeDate("Present")).toBe("Present");
  });

  it("saves a typed ISO date as typed, not a day earlier", () => {
    commit("experience.0.start_date", "2022-01-01");
    expect(experience().start_date).toBe("2022-01-01");
  });

  it("changes nothing when a date line is committed as it was", () => {
    commit("experience.0.start_date", "2021-03-01");
    commit("experience.0.end_date", "2023-07");
    expect(experience()).toEqual({ job_title: "Developer", start_date: "2021-03-01", end_date: "2023-07" });
    expect(doc().isDirty).toBe(false);
    expect(doc().history.past).toHaveLength(0);
  });

  it("never makes a CV dirty when lines are clicked and left without typing", () => {
    commit("summary", "Frontend engineer");
    commit("experience.0.job_title", "  Developer ");
    store().startEdit(CV_ID, "experience.0.start_date");
    store().cancelEdit(CV_ID);
    expect(doc().isDirty).toBe(false);
    expect((doc().current as { status?: string }).status).toBe("FINALIZED");
  });
});
