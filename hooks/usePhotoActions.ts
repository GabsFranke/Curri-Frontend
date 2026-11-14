import { useTranslations } from "next-intl";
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

/** Which message a failed photo change says: the `app.hooks.photo` key. */
type PhotoFailure = "uploadFailed" | "removeFailed" | "frameFailed";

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
  const t = useTranslations("app.hooks.photo");
  // Read when a change runs, not a dependency: the callbacks keep their identity.
  const tRef = useRef(t);
  tRef.current = t;
  // The busy message is true only while the other change is: it goes with it.
  const busyText = useRef<string | null>(null);
  const photoChanging = usePhotoStore((state) => state.photoChanging);
  useEffect(() => {
    if (!photoChanging) setError((current) => (current !== null && current === busyText.current ? null : current));
  }, [photoChanging]);

  const run = useCallback(
    async (action: () => Promise<unknown>, failed: PhotoFailure) => {
      // The flag is shared: a second change anywhere (the profile, the page's pill, the export confirm) waits.
      const photo = usePhotoStore.getState();
      if (photo.photoChanging) {
        busyText.current = tRef.current("busy");
        setError(busyText.current);
        return busyText.current;
      }
      photo.setPhotoChanging(true);
      setBusy(true);
      setError(null);
      try {
        try {
          await action();
        } catch (caught) {
          const message = caught instanceof ApiError && caught.statusCode === 429 ? tRef.current("tooMany") : (serverMessage(caught) ?? tRef.current(failed));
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
        const tooBig = tRef.current("tooBig");
        setError(tooBig);
        return tooBig;
      }
      return run(() => (cvId ? uploadCvPhoto(cvId, file) : uploadUserPhoto(file)), "uploadFailed");
    },
    [run, cvId]
  );

  const remove = useCallback(
    (everywhere = false) => run(() => (cvId ? deleteCvPhoto(cvId) : deleteUserPhoto(everywhere)), "removeFailed"),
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
        failure = await run(() => (cvId ? setCvPhotoFocus(cvId, focus) : setPhotoFocus(focus)), "frameFailed");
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
