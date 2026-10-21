import useSWR from "swr";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { fetcherCvs } from "@/lib/swrFetchers";

/**
 * SWR key of the user's CV list (every page of it). One list feeds the CV
 * List panel, the All CVs gallery and the Jobs For You CV pickers.
 */
/** How many CVs one request of the list asks for (the list loads every page). */
export const CV_LIST_LIMIT = 100;

export const CV_LIST_KEY = `/api/v1/cvs?page=1&limit=${CV_LIST_LIMIT}`;

/**
 * Every CV key: the list, each CV's view and its applications (the same
 * predicate as `useUiActionHandler`'s FOCUS_CV). Revalidate them with
 * `mutate(isCvListKey)` and no data argument: passing `undefined` as data
 * writes it into the cache of every matching key.
 */
export const isCvListKey = (key: unknown): boolean =>
  typeof key === "string" && key.startsWith("/api/v1/cvs");

/** Every CV of the user, most recently updated first. */
export const useCvList = () =>
  useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs, {
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
  });
