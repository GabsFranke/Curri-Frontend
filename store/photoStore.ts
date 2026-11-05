import { create } from "zustand";

/** The channel the open tabs tell each other about a photo change on. */
export const PHOTO_CHANNEL = "curri-photo-revision";

interface PhotoState {
  /**
   * Moves on with every photo change. The CV page adds it to its render key, so
   * the server renders the page again with the new photo: the page itself never
   * fetches the photo. A change made in another tab moves it here too.
   */
  photoRevision: number;
  bumpPhotoRevision: () => void;
  /**
   * A photo change is on its way (the request, then the CV and photo are read
   * again). Finalize waits for it, so the PDF never prints another photo than
   * the page shows.
   */
  photoChanging: boolean;
  setPhotoChanging: (photoChanging: boolean) => void;
  /**
   * The CV's PDF is being made. The photo controls wait, so the PDF never
   * ends up with another photo than the one it was made from.
   */
  photoExporting: boolean;
  setPhotoExporting: (photoExporting: boolean) => void;
  /**
   * The framer holds a change it has not sent yet (a drag, or the wait after
   * the last key). Finalize waits for it, as it does for `photoChanging`.
   */
  framePending: boolean;
  setFramePending: (framePending: boolean) => void;
}

/** One store per tab. A function so a test can have two tabs. */
export const createPhotoStore = () =>
  create<PhotoState>()((set) => {
    // Only in a browser that has it (not on the server, not in jsdom).
    const channel =
      typeof window !== "undefined" && typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(PHOTO_CHANNEL) : null;
    // A message from another tab moves the revision here without posting back.
    if (channel) channel.onmessage = () => set((state) => ({ photoRevision: state.photoRevision + 1 }));
    return {
      photoRevision: 0,
      bumpPhotoRevision: () => {
        set((state) => ({ photoRevision: state.photoRevision + 1 }));
        channel?.postMessage("changed");
      },
      photoChanging: false,
      setPhotoChanging: (photoChanging) => set({ photoChanging }),
      photoExporting: false,
      setPhotoExporting: (photoExporting) => set({ photoExporting }),
      framePending: false,
      setFramePending: (framePending) => set({ framePending }),
    };
  });

export const usePhotoStore = createPhotoStore();
