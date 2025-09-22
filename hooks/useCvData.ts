import useSWR from "swr";
import { swrFetcher } from "@/lib/swrFetchers";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";

const cvDataFetcher = (url: string): Promise<CvWithTemplate> =>
  swrFetcher(url) as Promise<CvWithTemplate>;

export const useCvData = (cvId: string | null) => {
  const { data, error, isLoading, mutate } = useSWR<CvWithTemplate>(
    cvId ? `/api/v1/cvs/${cvId}/view` : null,
    cvDataFetcher
  );

  return {
    data,
    isLoading,
    error,
    mutate,
  };
};
