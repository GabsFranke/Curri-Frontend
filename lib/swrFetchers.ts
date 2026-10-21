import { axiosInstance } from "@/lib/api";
import { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";

/**
 * Centralized SWR fetcher function that integrates with the existing apiClient
 * Handles authentication, error handling, and data extraction consistently
 * 
 * Note: This fetcher expects a string URL. If you're using array keys with SWR,
 * you must provide a custom fetcher function.
 */
export const swrFetcher = async (url: string | unknown): Promise<unknown> => {
  // Guard against non-string URLs (e.g., array cache keys)
  if (typeof url !== 'string') {
    throw new Error(
      `swrFetcher expects a string URL, but received: ${typeof url}. ` +
      `If using array cache keys, provide a custom fetcher function.`
    );
  }
  
  try {
    const response = await axiosInstance.get(url);
    return response.data;
  } catch (error: unknown) {
    // Re-throw the error so SWR can handle it properly
    // The error is already processed by apiClient's response interceptor
    throw error;
  }
};

/**
 * SWR fetcher specifically for endpoints that return arrays
 * Ensures consistent handling of list endpoints
 */
export const swrArrayFetcher = async (url: string): Promise<unknown[]> => {
  const data = await swrFetcher(url);

  // Ensure we always return an array, even if the API returns null/undefined
  if (!Array.isArray(data)) {
    return [];
  }

  return data;
};

/**
 * SWR fetcher for conditional requests
 * Returns null if the condition is not met, preventing the request
 */
export const conditionalSwrFetcher = (condition: boolean) => {
  return condition ? swrFetcher : null;
};

/**
 * SWR fetcher specifically for chat sessions endpoint
 * Ensures consistent handling of session data
 */
export const fetcherChatSessions = async (url: string) => {
  return swrArrayFetcher(url);
};

/**
 * SWR fetcher specifically for chat messages endpoint
 * Ensures consistent handling of message data
 */
export const fetcherChatMessages = async (url: string) => {
  return swrArrayFetcher(url);
};

/** A page of `GET /cvs`. */
interface CvPage {
  data: CvMetadata[];
  total?: number;
  limit?: number;
  page?: number;
}

/** How many later pages of the CV list are asked for at once (the API limits each user's requests). */
const CV_PAGES_IN_FLIGHT = 3;

/** The URL of another page of the list `url` asks for. */
const cvPageUrl = (url: string, page: number) => {
  const [path, query = ""] = url.split("?");
  const params = new URLSearchParams(query);
  params.set("page", String(page));
  return `${path}?${params}`;
};

/**
 * SWR fetcher specifically for CVs endpoint
 * Ensures consistent handling of CV data
 * Handles paginated response structure from backend: the page `url` asks
 * for and every page after it (by `total`, at most `CV_PAGES_IN_FLIGHT` at
 * once), so the list has every CV in page order; a CV that moved to another
 * page meanwhile is listed once. A page that fails fails the list.
 */
export const fetcherCvs = async (url: string): Promise<CvMetadata[]> => {
  const response = await swrFetcher(url);

  // Handle paginated response structure
  if (response && typeof response === "object" && "data" in response) {
    const { data, total, limit, page = 1 } = response as CvPage;
    const first = Array.isArray(data) ? data : [];
    const pageCount = total && limit ? Math.ceil(total / limit) : page;
    if (pageCount <= page) return first;
    const remaining = pageCount - page;
    const rest: CvMetadata[][] = [];
    let nextIndex = 0;
    // A few requests at a time, each taking the next page; after a failure none starts.
    const takePages = async () => {
      while (nextIndex < remaining) {
        const index = nextIndex++;
        try {
          const next = (await swrFetcher(cvPageUrl(url, page + 1 + index))) as CvPage | null;
          rest[index] = Array.isArray(next?.data) ? next.data : [];
        } catch (error) {
          nextIndex = remaining;
          throw error;
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(CV_PAGES_IN_FLIGHT, remaining) }, takePages));
    const seen = new Set<string>();
    return [first, ...rest].flat().filter((cv) => {
      if (seen.has(cv.id)) return false;
      seen.add(cv.id);
      return true;
    });
  }

  // Fallback for direct array response (backward compatibility)
  if (Array.isArray(response)) {
    return response as CvMetadata[];
  }

  return [];
};
