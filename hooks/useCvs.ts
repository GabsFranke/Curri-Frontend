import useSWR from "swr";
import { useApiClient } from "./useApiClient";
import { fetcherCvs } from "@/lib/swrFetchers";

export interface CvSummary {
  id: string;
  cv_name: string | null;
  job_description_context: string | null;
  updated_at: string;
  created_at: string;
  status: string;
  is_favorite: boolean;
}

export const useCvs = () => {
  const { user } = useApiClient();

  const { data, error, isLoading, mutate, isValidating } = useSWR<CvSummary[]>(
    user?.sub ? "/api/v1/cvs" : null,
    fetcherCvs,
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    }
  );

  return { cvs: data ?? [], error, isLoading, mutate, isValidating };
};
