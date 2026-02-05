import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";

export interface ResolvedCvContent {
  content: Record<string, unknown>;
  warnings?: string[];
}

const resolvedCvDataFetcher = (url: string): Promise<ResolvedCvContent> =>
  swrFetcher(url) as Promise<ResolvedCvContent>;

export const useResolvedCvData = (cvId: string | null, isFocused: boolean) => {
  const { data, error, isLoading, mutate } = useSWR<ResolvedCvContent>(
    cvId ? `/api/v1/cvs/${cvId}/resolved` : null,
    resolvedCvDataFetcher,
    {
      revalidateOnFocus: isFocused,
      revalidateOnReconnect: isFocused,
      revalidateIfStale: isFocused,
    }
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  };
};
