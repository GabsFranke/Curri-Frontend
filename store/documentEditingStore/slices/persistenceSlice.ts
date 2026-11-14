import {
  type DocumentData,
  type DocumentId,
  type PersistenceSlice,
  type SliceCreator,
  CvSavePayloads,
  UpdateTemplatePayload,
} from "../types";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { createSavePayload } from "../utils/payloadUtils";
import { toServerUpdatedAt } from "./managementSlice";
import { mutate } from "swr";
import { cloneDeep, isEqual } from "lodash";

/**
 * Browsers cap the bodies of keepalive requests in flight at 64KB in all; a
 * save larger than this goes as a normal request (and the page asks before
 * it unloads).
 */
export const KEEPALIVE_MAX_BYTES = 60 * 1024;

/** Whether a request body fits in a keepalive request. */
export const fitsKeepalive = (body: unknown): boolean =>
  new Blob([JSON.stringify(body ?? null)]).size <= KEEPALIVE_MAX_BYTES;

/** The bodies a CV save would send now (for the keepalive size check). */
export const pendingSaveBodies = (current: DocumentData, original: DocumentData): unknown[] => {
  const { metadata, customization, content } = createSavePayload(current, original, "cv") as CvSavePayloads;
  const cv = current as CvWithTemplate;
  return [
    customization,
    {
      ...("preview_content" in content ? { preview_content: cv.preview_content } : {}),
      ...("section_metadata" in content ? { section_metadata: cv.section_metadata } : {}),
    },
    metadata,
  ].filter((body) => Object.keys(body).length > 0);
};

/** The server's new `updated_at` in a save response, when it sends one. */
const updatedAtOf = (response: unknown): string | null => {
  const data = (response as { data?: { updated_at?: unknown } } | undefined)?.data;
  return toServerUpdatedAt(data?.updated_at);
};

/** The server refused the save because the document changed since (409): an ApiError, or a bare axios error. */
const isConflict = (error: unknown) => {
  const failure = error as { statusCode?: number; response?: { status?: number } } | undefined;
  return failure?.statusCode === 409 || failure?.response?.status === 409;
};

const noop = () => undefined;

/**
 * Saves run one at a time per document: one in flight, and at most one more
 * queued behind it, which sends whatever is latest when it starts.
 */
interface SaveSlot {
  running: Promise<void>;
  queued: Promise<void> | null;
}
const slots = new Map<DocumentId, SaveSlot>();

/** Every save is numbered when it is sent; an older save that answers after a newer one changes nothing. */
let sendCount = 0;
const appliedSave = new Map<DocumentId, number>();

export const createPersistenceSlice: SliceCreator<PersistenceSlice> = (set, get) => {
  /**
   * Sends the document as it is now. `keepalive`: the page or the workspace is
   * going away, so the requests go at once, side by side. `checkVersion: false`:
   * a save is still on its way and may or may not land first, so the version to
   * expect is unknown.
   */
  const send = async (
    docId: DocumentId,
    apiClient: Parameters<PersistenceSlice["saveDocument"]>[2],
    { keepalive = false, checkVersion = true }: { keepalive?: boolean; checkVersion?: boolean }
  ) => {
    const docState = get().documents.get(docId);
    if (!docState) {
      throw new Error(`Document with id ${docId} not found.`);
    }
    if (!docState.isDirty || docState.conflict) return;

    // What this save sends: later edits stay unsaved until the next save.
    const sent = cloneDeep(docState.current);
    const sendNumber = ++sendCount;
    const payload = createSavePayload(sent, docState.original, docState.type);
    let serverUpdatedAt = docState.serverUpdatedAt;
    // The requests that landed before a failure: their fields are saved, and the newest version they left.
    const landed: string[] = [];
    let landedAt: string | null = null;

    set((state) => {
      const doc = state.documents.get(docId);
      if (doc) {
        doc.isSaving = true;
        doc.error = null;
      }
    });

    try {
      if (docState.type === "cv") {
        const { metadata, customization, content } = payload as CvSavePayloads;
        const cv = sent as CvWithTemplate;
        // The whole content goes, not just the changed keys, so the server never resets a part.
        const contentBody = {
          ...("preview_content" in content ? { preview_content: cv.preview_content ?? undefined } : {}),
          ...("section_metadata" in content ? { section_metadata: cv.section_metadata } : {}),
        };
        const requests: ((expected: string | null) => Promise<unknown>)[] = [];
        const landing = (fields: object, request: Promise<unknown>) =>
          request.then((response) => {
            landed.push(...Object.keys(fields));
            const at = updatedAtOf(response);
            if (at && (!landedAt || Date.parse(at) > Date.parse(landedAt))) landedAt = at;
            return response;
          });
        const withExpected = <T extends object>(body: T, expected: string | null) =>
          expected ? { ...body, expected_updated_at: expected } : body;
        // Keepalive bodies share one small budget: too big, and they go as normal requests.
        const sendOptions = { keepalive: keepalive && fitsKeepalive([contentBody, customization, metadata]) };
        if (Object.keys(contentBody).length > 0) {
          requests.push((expected) => {
            const body = withExpected(contentBody, expected);
            return landing(contentBody, apiClient.updateCvContent(docId, body, sendOptions));
          });
        }
        if (Object.keys(customization).length > 0) {
          requests.push((expected) => {
            const body = withExpected(customization, expected);
            return landing(customization, apiClient.updateCvCustomization(docId, body, sendOptions));
          });
        }
        if (Object.keys(metadata).length > 0) {
          requests.push((expected) => {
            const body = withExpected(metadata, expected);
            return landing(metadata, apiClient.updateCvMetadata(docId, body, sendOptions));
          });
        }

        if (keepalive) {
          // No time for one request after another: they go together. Only the first checks the
          // version: each request bumps it, so the others would always fail against the first.
          const responses = await Promise.all(
            requests.map((request, index) => request(index === 0 && checkVersion ? serverUpdatedAt : null))
          );
          serverUpdatedAt =
            responses
              .map(updatedAtOf)
              .filter((value): value is string => !!value)
              .sort((a, b) => Date.parse(a) - Date.parse(b))
              .pop() ?? null;
        } else {
          // One after another, each expecting the version the one before left.
          for (const request of requests) {
            serverUpdatedAt = updatedAtOf(await request(serverUpdatedAt));
          }
        }
      } else if (docState.type === "template") {
        const templatePayload = payload as UpdateTemplatePayload;
        if (Object.keys(templatePayload).length > 0) {
          await apiClient.updateTemplate(docId, templatePayload);
        }
      }

      // A newer save answered first: it already says where the document is.
      if ((appliedSave.get(docId) ?? 0) > sendNumber) return;
      appliedSave.set(docId, sendNumber);

      // The backend sets a CV whose customization or content is saved to DRAFT.
      const savedAsDraft =
        docState.type === "cv" &&
        (Object.keys((payload as CvSavePayloads).customization).length > 0 ||
          Object.keys((payload as CvSavePayloads).content).length > 0);
      const saved = cloneDeep(sent);
      if (savedAsDraft) (saved as { status?: string }).status = "DRAFT";

      // Compared on the plain state: inside the producer the compare would draft every nested object.
      const latest = get().documents.get(docId);
      const plainCurrent = latest && savedAsDraft ? { ...latest.current, status: "DRAFT" } : latest?.current;
      const stillDirty = plainCurrent ? !isEqual(plainCurrent, saved) : false;

      set((state) => {
        const doc = state.documents.get(docId);
        if (!doc) return;
        if (savedAsDraft) (doc.current as { status?: string }).status = "DRAFT";
        // What was sent is on the server now; edits made meanwhile are still unsaved.
        doc.original = cloneDeep(saved);
        doc.isDirty = stillDirty;
        doc.isSaving = false;
        doc.error = null;
        doc.lastSaved = new Date();
        if (docState.type === "cv") doc.serverUpdatedAt = serverUpdatedAt;
      });

      // The cached CV view says what the server has, with its new version, so the
      // workspace opens up to date. No refetch: it would flash the page.
      const swrKey = docState.type === "cv" ? `/api/v1/cvs/${docId}/view` : `/api/v1/templates/${docId}`;
      const version = docState.type === "cv" && serverUpdatedAt ? { updated_at: serverUpdatedAt } : {};
      await mutate<unknown>(swrKey, (cached: unknown) => ({ ...(cached as object), ...saved, ...version }), {
        revalidate: false,
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      const conflict = isConflict(error);
      const newerSaveApplied = (appliedSave.get(docId) ?? 0) > sendNumber;
      // A part that landed before the failure is on the server, with a new version: the retry
      // expects that version and leaves the part alone. Compared on the plain state, outside the producer.
      const latest = get().documents.get(docId);
      let landedOriginal: DocumentData | null = null;
      if (latest && docState.type === "cv" && !conflict && landed.length > 0 && !newerSaveApplied) {
        const savedFrom = sent as Record<string, unknown>;
        landedOriginal = { ...latest.original } as DocumentData;
        for (const field of landed) (landedOriginal as Record<string, unknown>)[field] = cloneDeep(savedFrom[field]);
      }
      const stillDirty = latest && landedOriginal ? !isEqual(latest.current, landedOriginal) : false;

      set((state) => {
        const doc = state.documents.get(docId);
        if (!doc) return;
        doc.error = errorMessage;
        doc.isSaving = false;
        if (conflict) doc.conflict = true;
        if (landedOriginal) {
          doc.original = landedOriginal;
          doc.isDirty = stillDirty;
          doc.serverUpdatedAt = landedAt;
        }
      });
      throw error; // Re-throw for the UI to handle
    }
  };

  /** Starts a save now and holds the document's slot until it settles. */
  const start = (docId: DocumentId, run: () => Promise<void>) => {
    const slot: SaveSlot = { running: Promise.resolve(), queued: null };
    slots.set(docId, slot);
    slot.running = run().finally(() => {
      // A queued save takes the slot over.
      if (!slot.queued && slots.get(docId) === slot) slots.delete(docId);
    });
    return slot.running;
  };

  return {
    saveDocument: (docId, _documentType, apiClient, _revalidate = true, { keepalive = false } = {}) => {
      const slot = slots.get(docId);
      if (!slot) return start(docId, () => send(docId, apiClient, { keepalive }));
      // Going away: what was typed since the save on its way was sent goes now.
      if (keepalive) return send(docId, apiClient, { keepalive, checkVersion: false });
      slot.queued ??= slot.running.then(noop, noop).then(() => start(docId, () => send(docId, apiClient, {})));
      return slot.queued;
    },

    setError: (docId, error) => {
      set((state) => {
        const doc = state.documents.get(docId);
        if (doc) {
          doc.error = error;
          doc.isSaving = false; // Also stop saving indicator on error
        }
      });
    },
  };
};
