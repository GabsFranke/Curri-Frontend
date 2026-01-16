import { useMemo } from "react";
import { CvMetadata } from "../../cv-view/types/cv.types";

/**
 * Custom hook to extract unique tags from CVs
 */
export const useCVTags = (cvs: CvMetadata[] | undefined) => {
  const availableTags = useMemo(() => {
    if (!cvs) return [];
    const tagSet = new Set<string>();
    cvs.forEach((cv) => {
      if (cv.tags && Array.isArray(cv.tags)) {
        cv.tags.forEach((tag) => tagSet.add(tag));
      }
    });
    return Array.from(tagSet).sort();
  }, [cvs]);

  return { availableTags };
};
