import { mutate } from "swr";

import { useDocumentEditingStore } from "../../documentEditingStore";
import type { DocumentData } from "../../types";
import { fitsKeepalive, KEEPALIVE_MAX_BYTES } from "../persistenceSlice";

jest.mock("swr", () => ({ mutate: jest.fn().mockResolvedValue(undefined) }));

const CV_ID = "cv-save";
const OPENED_AT = "2026-10-29T10:00:00.000Z";

const cv = (summary: string) =>
  ({
    id: CV_ID,
    auth0_user_id: "user-1",
    cv_name: "CV",
    status: "FINALIZED",
    preview_content: { summary },
    created_at: OPENED_AT,
    updated_at: OPENED_AT,
  }) as unknown as DocumentData;

/** A request the test answers when it wants to. */
const deferred = () => {
  let resolve!: (value: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const api = () => ({
  updateCvContent: jest.fn(),
  updateCvCustomization: jest.fn(),
  updateCvMetadata: jest.fn(),
  updateTemplate: jest.fn(),
});

const store = () => useDocumentEditingStore.getState();
const docState = () => store().getDocumentState(CV_ID)!;
const type = (summary: string) => store().updateDocument(CV_ID, { preview_content: { summary } } as never);
const save = (client: ReturnType<typeof api>, options?: { keepalive?: boolean }) =>
  store().saveDocument(CV_ID, "cv", client as never, true, options);
const sentSummary = (call: unknown[]) => (call[1] as { preview_content: { summary: string } }).preview_content.summary;

beforeEach(() => {
  store().cleanupDocument(CV_ID);
  store().initializeDocument(CV_ID, cv("Opened"), "cv");
});

describe("saving a document", () => {
  it("keeps an edit made while a save is on its way unsaved, and saves it next", async () => {
    const client = api();
    const first = deferred();
    client.updateCvContent
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ data: { updated_at: "2026-10-29T10:00:02.000Z" } });

    type("Sent");
    const saving = save(client);
    type("Typed meanwhile");
    first.resolve({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });
    await saving;

    // What was sent is saved; what came after is not.
    expect((docState().original as unknown as { preview_content: { summary: string } }).preview_content.summary).toBe("Sent");
    expect(docState().isDirty).toBe(true);
    expect(docState().serverUpdatedAt).toBe("2026-10-29T10:00:01.000Z");

    await save(client);
    expect(sentSummary(client.updateCvContent.mock.calls[1])).toBe("Typed meanwhile");
    expect(client.updateCvContent.mock.calls[1][1]).toEqual(
      expect.objectContaining({ expected_updated_at: "2026-10-29T10:00:01.000Z" })
    );
    expect(docState().isDirty).toBe(false);
  });

  it("runs one save at a time, with one more queued that sends the latest content", async () => {
    const client = api();
    const first = deferred();
    client.updateCvContent.mockReturnValueOnce(first.promise).mockResolvedValue({ data: {} });

    type("One");
    const saving = save(client);
    type("Two");
    const queued = save(client);
    type("Three");
    const queuedAgain = save(client);
    expect(queuedAgain).toBe(queued);
    expect(client.updateCvContent).toHaveBeenCalledTimes(1);

    first.resolve({ data: {} });
    await Promise.all([saving, queued]);
    expect(client.updateCvContent).toHaveBeenCalledTimes(2);
    expect(sentSummary(client.updateCvContent.mock.calls[1])).toBe("Three");
    expect(docState().isDirty).toBe(false);
  });

  it("still sends the queued save when the one before it fails", async () => {
    const client = api();
    const first = deferred();
    client.updateCvContent.mockReturnValueOnce(first.promise).mockResolvedValue({ data: {} });

    type("One");
    const saving = save(client);
    type("Two");
    const queued = save(client);
    first.reject(new Error("offline"));
    await expect(saving).rejects.toThrow("offline");
    await queued;
    expect(sentSummary(client.updateCvContent.mock.calls[1])).toBe("Two");
    expect(docState().isDirty).toBe(false);
    expect(docState().error).toBeNull();
  });

  it("sends the version it last saw, and stops on a conflict (409)", async () => {
    const client = api();
    client.updateCvContent.mockRejectedValueOnce(
      Object.assign(new Error("Request failed with status code 409"), { response: { status: 409 } })
    );

    type("Mine");
    await expect(save(client)).rejects.toThrow();
    expect(client.updateCvContent).toHaveBeenCalledWith(
      CV_ID,
      expect.objectContaining({ expected_updated_at: OPENED_AT }),
      { keepalive: false }
    );
    expect(docState().conflict).toBe(true);
    expect(docState().isDirty).toBe(true);

    // Nothing more goes until the CV is reloaded.
    await save(client);
    expect(client.updateCvContent).toHaveBeenCalledTimes(1);

    store().refreshDocument(CV_ID, { ...cv("Theirs"), updated_at: "2026-10-29T11:00:00.000Z" } as unknown as DocumentData);
    expect(docState().conflict).toBe(false);
    expect(docState().serverUpdatedAt).toBe("2026-10-29T11:00:00.000Z");
  });

  it("chains the version through the content, customization and metadata requests", async () => {
    const client = api();
    client.updateCvContent.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });
    client.updateCvCustomization.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:02.000Z" } });

    store().updateDocument(CV_ID, { preview_content: { summary: "New" }, style_overrides: { a: 1 } } as never);
    await save(client);

    expect(client.updateCvContent.mock.calls[0][1]).toEqual(expect.objectContaining({ expected_updated_at: OPENED_AT }));
    expect(client.updateCvCustomization.mock.calls[0][1]).toEqual(
      expect.objectContaining({ expected_updated_at: "2026-10-29T10:00:01.000Z" })
    );
    expect(docState().serverUpdatedAt).toBe("2026-10-29T10:00:02.000Z");
  });

  it("after a part saved and another failed, the retry sends the new version and only what is left", async () => {
    const client = api();
    client.updateCvContent.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });
    client.updateCvCustomization
      .mockRejectedValueOnce(Object.assign(new Error("Server error"), { statusCode: 500 }))
      .mockResolvedValueOnce({ data: { updated_at: "2026-10-29T10:00:02.000Z" } });

    store().updateDocument(CV_ID, { preview_content: { summary: "New" }, style_overrides: { a: 1 } } as never);
    await expect(save(client)).rejects.toThrow("Server error");

    // The content is on the server with its new version; the design is still unsaved.
    expect(docState().conflict).toBe(false);
    expect(docState().isDirty).toBe(true);
    expect(docState().serverUpdatedAt).toBe("2026-10-29T10:00:01.000Z");
    expect((docState().original as unknown as { preview_content: { summary: string } }).preview_content.summary).toBe("New");

    await save(client);
    expect(client.updateCvContent).toHaveBeenCalledTimes(1);
    expect(client.updateCvCustomization).toHaveBeenCalledTimes(2);
    expect(client.updateCvCustomization.mock.calls[1][1]).toEqual(
      expect.objectContaining({ expected_updated_at: "2026-10-29T10:00:01.000Z" })
    );
    expect(docState().isDirty).toBe(false);
    expect(docState().serverUpdatedAt).toBe("2026-10-29T10:00:02.000Z");
  });

  it("on keepalive, only the first request checks the version", async () => {
    const client = api();
    client.updateCvContent.mockResolvedValue({ data: {} });
    client.updateCvCustomization.mockResolvedValue({ data: {} });

    store().updateDocument(CV_ID, { preview_content: { summary: "New" }, style_overrides: { a: 1 } } as never);
    await save(client, { keepalive: true });

    expect(client.updateCvContent.mock.calls[0][1]).toEqual(expect.objectContaining({ expected_updated_at: OPENED_AT }));
    expect(client.updateCvCustomization.mock.calls[0][1]).not.toHaveProperty("expected_updated_at");
  });

  it("on keepalive while a save is on its way, sends the latest content at once, unchecked", async () => {
    const client = api();
    const first = deferred();
    client.updateCvContent
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ data: { updated_at: "2026-10-29T10:00:02.000Z" } });

    type("Sent");
    const saving = save(client);
    type("Typed before leaving");
    const leaving = save(client, { keepalive: true });

    expect(client.updateCvContent).toHaveBeenCalledTimes(2);
    expect(sentSummary(client.updateCvContent.mock.calls[1])).toBe("Typed before leaving");
    expect(client.updateCvContent.mock.calls[1][1]).not.toHaveProperty("expected_updated_at");
    expect(client.updateCvContent.mock.calls[1][2]).toEqual({ keepalive: true });

    await leaving;
    // The older save answering last changes nothing.
    first.resolve({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });
    await saving;
    expect(docState().isDirty).toBe(false);
    expect(docState().serverUpdatedAt).toBe("2026-10-29T10:00:02.000Z");
  });

  it("sends a body too big for keepalive as a normal request", async () => {
    const client = api();
    client.updateCvContent.mockResolvedValue({ data: {} });
    type("x".repeat(KEEPALIVE_MAX_BYTES + 1));
    await save(client, { keepalive: true });
    expect(client.updateCvContent.mock.calls[0][2]).toEqual({ keepalive: false });
    expect(fitsKeepalive({ summary: "short" })).toBe(true);
  });

  it("does not move the refresh revision, so a saved change is not taken as the server's", async () => {
    const client = api();
    client.updateCvContent.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });
    type("Saved");
    await save(client);

    expect(docState().refreshRevision).toBe(0);
  });

  it("sends nothing when the document is not dirty", async () => {
    const client = api();
    await save(client);
    expect(client.updateCvContent).not.toHaveBeenCalled();
  });

  describe("the CV status after a save", () => {
    const statusOf = (value: unknown) => (value as { status?: string }).status;
    /** What the cached CV view becomes, the cache holding a finalized CV. */
    const cachedAfterSave = () => {
      const call = (mutate as jest.Mock).mock.calls.find(([key]) => key === `/api/v1/cvs/${CV_ID}/view`);
      expect(call).toBeDefined();
      return (call![1] as (cached: unknown) => Record<string, unknown>)({ status: "FINALIZED" });
    };

    beforeEach(() => {
      (mutate as jest.Mock).mockClear();
    });

    it("is draft in the store and the cached view after a content save", async () => {
      const client = api();
      client.updateCvContent.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });

      type("Edited");
      await save(client);

      expect(cachedAfterSave()).toEqual(
        expect.objectContaining({ status: "DRAFT", updated_at: "2026-10-29T10:00:01.000Z" })
      );
      expect(statusOf(docState().current)).toBe("DRAFT");
      expect(statusOf(docState().original)).toBe("DRAFT");
    });

    it("is draft in the cached view after a customization save", async () => {
      const client = api();
      client.updateCvCustomization.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });

      store().updateDocument(CV_ID, { style_overrides: { x: 1 } } as never);
      await save(client);

      expect(cachedAfterSave()).toEqual(
        expect.objectContaining({ status: "DRAFT", updated_at: "2026-10-29T10:00:01.000Z" })
      );
      expect(statusOf(docState().current)).toBe("DRAFT");
      expect(statusOf(docState().original)).toBe("DRAFT");
    });

    it("stays finalized in the cached view after a metadata-only save", async () => {
      const client = api();
      client.updateCvMetadata.mockResolvedValue({ data: { updated_at: "2026-10-29T10:00:01.000Z" } });

      store().updateDocument(CV_ID, { cv_name: "Renamed" } as never);
      await save(client);

      expect(client.updateCvMetadata).toHaveBeenCalledTimes(1);
      expect(cachedAfterSave()).toEqual(expect.objectContaining({ status: "FINALIZED", cv_name: "Renamed" }));
      expect(statusOf(docState().current)).toBe("FINALIZED");
    });
  });
});
