import useSWR from "swr";
import { useApiClient } from "./useApiClient";
import { fetcherCvs } from "@/lib/swrFetchers";
import { CvMetadata } from "@/components/features/cv-view/types/cv.types";

export const useCvs = () => {
  const { user } = useApiClient();

  const { data, error, isLoading, mutate, isValidating } = useSWR<CvMetadata[]>(
    user?.sub ? "/api/v1/cvs" : null,
    fetcherCvs,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  return { cvs: data ?? [], error, isLoading, mutate, isValidating };
};
