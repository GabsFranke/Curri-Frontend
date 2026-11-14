import { useDocumentEditingStore } from "../../documentEditingStore";
import type { DocumentData } from "../../types";

const CV_ID = "cv-sync";
const OPENED_AT = "2026-10-29T10:00:00.000Z";
const SERVER_AT = "2026-10-29T10:05:00.000Z";

const cv = (extra: object = {}) =>
  ({
    id: CV_ID,
    cv_name: "CV",
    status: "FINALIZED",
    is_favorite: false,
    preview_content: { summary: "Opened" },
    updated_at: OPENED_AT,
    ...extra,
  }) as unknown as DocumentData;

const store = () => useDocumentEditingStore.getState();
const docState = () => store().getDocumentState(CV_ID)!;

beforeEach(() => {
  store().cleanupDocument(CV_ID);
  store().initializeDocument(CV_ID, cv(), "cv");
});

describe("syncServerFields", () => {
  it("takes the server's version, favorite and status without marking the CV dirty", () => {
    store().syncServerFields(CV_ID, cv({ is_favorite: true, status: "DRAFT", updated_at: SERVER_AT }));

    expect(docState().serverUpdatedAt).toBe(SERVER_AT);
    expect(docState().current).toEqual(expect.objectContaining({ is_favorite: true, status: "DRAFT" }));
    expect(docState().original).toEqual(expect.objectContaining({ is_favorite: true, status: "DRAFT" }));
    expect(docState().isDirty).toBe(false);
  });

  it("takes a status change at an equal version (photo writes keep updated_at)", () => {
    store().syncServerFields(CV_ID, cv({ status: "DRAFT", updated_at: OPENED_AT }));

    expect(docState().serverUpdatedAt).toBe(OPENED_AT);
    expect(docState().current).toEqual(expect.objectContaining({ status: "DRAFT" }));
    expect(docState().original).toEqual(expect.objectContaining({ status: "DRAFT" }));
    expect(docState().isDirty).toBe(false);
  });

  it("ignores an older copy (a failed refetch gives the cached one)", () => {
    store().syncServerFields(CV_ID, cv({ is_favorite: true, status: "DRAFT", updated_at: SERVER_AT }));
    store().syncServerFields(CV_ID, cv({ is_favorite: false, status: "FINALIZED", updated_at: "2026-10-29T09:00:00.000Z" }));

    expect(docState().serverUpdatedAt).toBe(SERVER_AT);
    expect(docState().current).toEqual(expect.objectContaining({ is_favorite: true, status: "DRAFT" }));
  });

  it("leaves the user's unsaved edits alone, and they stay the only unsaved change", () => {
    store().updateDocument(CV_ID, { preview_content: { summary: "Typed" } } as never);
    store().syncServerFields(CV_ID, cv({ is_favorite: true, updated_at: SERVER_AT, preview_content: { summary: "Theirs" } }));

    expect((docState().current as unknown as { preview_content: { summary: string } }).preview_content.summary).toBe("Typed");
    expect((docState().original as unknown as { preview_content: { summary: string } }).preview_content.summary).toBe("Opened");
    expect(docState().isDirty).toBe(true);
    expect(docState().serverUpdatedAt).toBe(SERVER_AT);
  });

  it("takes the server's language", () => {
    store().syncServerFields(CV_ID, cv({ language: "es", updated_at: SERVER_AT }));

    expect(docState().current).toEqual(expect.objectContaining({ language: "es" }));
    expect(docState().original).toEqual(expect.objectContaining({ language: "es" }));
    expect(docState().isDirty).toBe(false);
  });

  it("takes the section titles when the user has not changed them", () => {
    store().syncServerFields(CV_ID, cv({ section_metadata: { summary: { title: "Resumen" } }, updated_at: SERVER_AT }));

    expect(docState().current).toEqual(expect.objectContaining({ section_metadata: { summary: { title: "Resumen" } } }));
    expect(docState().original).toEqual(expect.objectContaining({ section_metadata: { summary: { title: "Resumen" } } }));
    expect(docState().isDirty).toBe(false);
  });

  it("keeps a section title the user is typing", () => {
    store().updateDocument(CV_ID, { section_metadata: { summary: { title: "My profile" } } } as never);
    store().syncServerFields(CV_ID, cv({ section_metadata: { summary: { title: "Resumen" } }, language: "es", updated_at: SERVER_AT }));

    expect(docState().current).toEqual(expect.objectContaining({ section_metadata: { summary: { title: "My profile" } }, language: "es" }));
    expect((docState().original as unknown as Record<string, unknown>).section_metadata).toBeUndefined();
    expect(docState().isDirty).toBe(true);
  });

  it("keeps undo from bringing the old favorite back", () => {
    store().updateDocument(CV_ID, { preview_content: { summary: "Typed" } } as never);
    store().syncServerFields(CV_ID, cv({ is_favorite: true, updated_at: SERVER_AT }));
    store().undo(CV_ID);

    expect(docState().current).toEqual(expect.objectContaining({ is_favorite: true }));
    expect(docState().isDirty).toBe(false);
  });
});

describe("refreshDocument", () => {
  it("moves the baseline revision only when asked to rebase", () => {
    expect(docState().baselineRevision).toBe(0);

    store().refreshDocument(CV_ID, cv({ updated_at: SERVER_AT }));
    expect(docState().refreshRevision).toBe(1);
    expect(docState().baselineRevision).toBe(0);

    store().refreshDocument(CV_ID, cv({ updated_at: SERVER_AT }), { rebase: true });
    expect(docState().refreshRevision).toBe(2);
    expect(docState().baselineRevision).toBe(1);
  });
});
