import { create } from "zustand";

interface PhotoState {
  /**
   * Moves on with every photo change. The CV page adds it to its render key, so
   * the server renders the page again with the new photo: the page itself never
   * fetches the photo.
   */
  photoRevision: number;
  bumpPhotoRevision: () => void;
}

export const usePhotoStore = create<PhotoState>((set) => ({
  photoRevision: 0,
  bumpPhotoRevision: () => set((state) => ({ photoRevision: state.photoRevision + 1 })),
}));
