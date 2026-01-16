import useSWR from "swr";
import { ModelConfig } from "@/types/modelConfig";
import { useApiClient } from "./useApiClient";

/**
 * Hook to fetch and manage available LLM model configurations
 * Uses SWR for caching and automatic revalidation
 */
export function useModelConfig() {
  const { getAvailableModels } = useApiClient();

  const { data, error, isLoading } = useSWR<ModelConfig[]>(
    "models-config",
    getAvailableModels,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  );

  return {
    models: data || [],
    isLoading,
    error,
    // Helper functions
    getFastModels: () => (data || []).filter((m) => m.category === "fast"),
    getQualityModels: () =>
      (data || []).filter((m) => m.category === "quality"),
    getModelById: (id: string) => (data || []).find((m) => m.id === id),
    getProviderForModel: (modelId: string) => {
      const model = (data || []).find((m) => m.id === modelId);
      return model?.provider;
    },
    getDefaultFastModel: () =>
      (data || []).find((m) => m.category === "fast" && m.isDefault),
    getDefaultQualityModel: () =>
      (data || []).find((m) => m.category === "quality" && m.isDefault),
    getRecommendedModels: () => (data || []).filter((m) => m.isRecommended),
  };
}
