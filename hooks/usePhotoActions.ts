import { useCallback, useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { ApiError } from "@/lib/api/client";
import {
  USER_PHOTO_KEY,
  cvPhotoKey,
  deleteCvPhoto,
  deleteUserPhoto,
  setCvPhotoFocus,
  setPhotoFocus,
  uploadCvPhoto,
  uploadUserPhoto,
  type PhotoFocus,
} from "@/lib/api/users";
import { isCvListKey } from "@/hooks/useCvList";
import { usePhotoStore } from "@/store/photoStore";
import { serverMessage } from "@/components/dashboard/templates/templateUtils";

/** The server's limit on a photo. */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const TOO_BIG = "The photo must be at most 5 MB";
const UPLOAD_FAILED = "Could not upload the photo. Try again.";
const REMOVE_FAILED = "Could not remove the photo. Try again.";
const FRAME_FAILED = "Could not save the framing. Try again.";
const BUSY = "Another photo change is still on its way.";
const TOO_MANY = "Too many uploads. Try again in a minute.";

export interface PhotoActions {
  /** Uploads the photo. Resolves with null once it is stored, else with why it was not (also set as `error`). */
  upload: (file: File) => Promise<string | null>;
  /**
   * Removes the photo (a CV's own, or the profile's). Resolves with null once it
   * is gone, else with why not. `everywhere` is for the profile photo: it also
   * clears every CV's own photo.
   */
  remove: (everywhere?: boolean) => Promise<string | null>;
  /**
   * Frames the photo. A framing sent while another is still on its way waits
   * and goes out after it, so the last one wins. Resolves with null once it is
   * stored, else with why not.
   */
  frame: (focus: PhotoFocus) => Promise<string | null>;
  /** The change is on its way: the request, then the CV and the photo are read again. */
  busy: boolean;
  /** Why the last action failed (the server's message when it gave one); null after a success. */
  error: string | null;
}

/**
 * Changing a photo: one CV's own (with a `cvId`) or the profile's (without).
 * After a change the CV page renders again (the
 * revision), the photo and the CVs reload: the server moves a finalized CV on a
 * photo template back to draft and drops its PDF.
 */
export function usePhotoActions(cvId?: string): PhotoActions {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The busy message is true only while the other change is: it goes with it.
  const photoChanging = usePhotoStore((state) => state.photoChanging);
  useEffect(() => {
    if (!photoChanging) setError((current) => (current === BUSY ? null : current));
  }, [photoChanging]);

  const run = useCallback(
    async (action: () => Promise<unknown>, failed: string) => {
      // The flag is shared: a second change anywhere (the profile, the page's pill, the export confirm) waits.
      const photo = usePhotoStore.getState();
      if (photo.photoChanging) {
        setError(BUSY);
        return BUSY;
      }
      photo.setPhotoChanging(true);
      setBusy(true);
      setError(null);
      try {
        try {
          await action();
        } catch (caught) {
          const message = caught instanceof ApiError && caught.statusCode === 429 ? TOO_MANY : (serverMessage(caught) ?? failed);
          setError(message);
          return message;
        }
        usePhotoStore.getState().bumpPhotoRevision();
        await Promise.all([mutate(USER_PHOTO_KEY), mutate(isCvListKey), ...(cvId ? [mutate(cvPhotoKey(cvId))] : [])]);
        return null;
      } finally {
        // Only now: until the CV and the photo are read again, the buttons stay off and Finalize waits.
        usePhotoStore.getState().setPhotoChanging(false);
        setBusy(false);
      }
    },
    [mutate, cvId]
  );

  const upload = useCallback(
    async (file: File) => {
      // Refused here, in the server's words, before sending a file it would turn down.
      if (file.size > PHOTO_MAX_BYTES) {
        setError(TOO_BIG);
        return TOO_BIG;
      }
      return run(() => (cvId ? uploadCvPhoto(cvId, file) : uploadUserPhoto(file)), UPLOAD_FAILED);
    },
    [run, cvId]
  );

  const remove = useCallback(
    (everywhere = false) => run(() => (cvId ? deleteCvPhoto(cvId) : deleteUserPhoto(everywhere)), REMOVE_FAILED),
    [run, cvId]
  );

  const framing = useRef(false);
  const queuedFocus = useRef<PhotoFocus | null>(null);
  const frame = useCallback(
    async (focus: PhotoFocus): Promise<string | null> => {
      if (framing.current) {
        queuedFocus.current = focus;
        return null;
      }
      framing.current = true;
      let failure: string | null;
      try {
        failure = await run(() => (cvId ? setCvPhotoFocus(cvId, focus) : setPhotoFocus(focus)), FRAME_FAILED);
      } finally {
        framing.current = false;
      }
      const next = queuedFocus.current;
      queuedFocus.current = null;
      return failure ?? (next ? frame(next) : null);
    },
    [run, cvId]
  );

  return { upload, remove, frame, busy, error };
}
