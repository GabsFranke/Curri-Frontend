import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

const cvDataFetcher = (url: string): Promise<CvWithTemplate> =>
  swrFetcher(url) as Promise<CvWithTemplate>;

export const useCvData = (cvId: string | null, isFocused: boolean) => {
  const { data, error, isLoading, mutate } = useSWR<CvWithTemplate>(
    cvId ? `/api/v1/cvs/${cvId}/view` : null,
    cvDataFetcher,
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
