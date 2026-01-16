import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";

/**
 * Hook to fetch signed URL for template thumbnail
 * Returns a time-limited signed URL that works with GCS Uniform Bucket-Level Access
 */
export function useTemplateThumbnail(templateId: string | null) {
  const fetcher = async (url: string) => {
    const data = await swrFetcher(url);
    return data as { url: string };
  };

  const { data, error, isLoading } = useSWR<{ url: string }>(
    templateId ? `/api/v1/templates/${templateId}/thumbnail-url` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      // Refresh every 50 minutes (signed URLs expire after 1 hour)
      refreshInterval: 50 * 60 * 1000,
    }
  );

  return {
    thumbnailUrl: data?.url,
    isLoading,
    error,
  };
}
