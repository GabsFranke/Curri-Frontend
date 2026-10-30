/** Suggestions follow their lines when a list item is inserted or deleted above them. */
import { useCvSuggestionStore } from "../cvSuggestionStore";

const CV = "cv-1";
const LIST = "experience.0.highlights";
const change = (index: number) => ({ path: `${LIST}.${index}`, before: `Old ${index}`, after: `New ${index}` });
const content = (highlights: string[]) => ({ experience: [{ highlights }] });
const pending = () => useCvSuggestionStore.getState().byCv[CV] ?? [];

beforeEach(() => {
  useCvSuggestionStore.setState({ byCv: {}, parked: {}, writing: {}, runs: {}, wrote: {} });
});

describe("shifting suggestions with their list", () => {
  it("keeps a suggestion on its line when an item above it is deleted", () => {
    useCvSuggestionStore.getState().suggest(CV, change(2));
    useCvSuggestionStore.getState().shiftList(CV, LIST, 0, -1);
    useCvSuggestionStore.getState().prune(CV, content(["Kept", "New 2"]));

    expect(pending()).toEqual([{ path: `${LIST}.1`, before: "Old 2", after: "New 2" }]);
    expect(useCvSuggestionStore.getState().parked[CV]).toBeUndefined();
  });

  it("keeps a suggestion on its line when an item is inserted above it", () => {
    useCvSuggestionStore.getState().suggest(CV, change(1));
    useCvSuggestionStore.getState().shiftList(CV, LIST, 1, 1);
    useCvSuggestionStore.getState().prune(CV, content(["A", "", "New 1"]));

    expect(pending().map((item) => item.path)).toEqual([`${LIST}.2`]);
  });

  it("leaves suggestions before the changed index alone, and drops the deleted line's own", () => {
    useCvSuggestionStore.getState().suggest(CV, change(0));
    useCvSuggestionStore.getState().suggest(CV, change(1));
    useCvSuggestionStore.getState().shiftList(CV, LIST, 1, -1);

    expect(pending().map((item) => item.path)).toEqual([`${LIST}.0`]);
  });

  it("follows an entry deleted above it, and moves parked suggestions too", () => {
    useCvSuggestionStore.getState().suggest(CV, { path: "experience.1.highlights.0", before: "a", after: "b" });
    useCvSuggestionStore.setState({
      parked: { [CV]: [{ path: "experience.2.highlights.1", before: "c", after: "d" }] },
    });
    useCvSuggestionStore.getState().shiftList(CV, "experience", 0, -1);

    expect(pending().map((item) => item.path)).toEqual(["experience.0.highlights.0"]);
    expect(useCvSuggestionStore.getState().parked[CV].map((item) => item.path)).toEqual(["experience.1.highlights.1"]);
  });

  it("does not touch another list", () => {
    useCvSuggestionStore.getState().suggest(CV, { path: "experience.1.highlights.2", before: "a", after: "b" });
    useCvSuggestionStore.getState().shiftList(CV, LIST, 0, -1);

    expect(pending().map((item) => item.path)).toEqual(["experience.1.highlights.2"]);
  });
});
