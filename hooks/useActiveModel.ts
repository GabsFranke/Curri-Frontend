import { useMemo } from "react";
import { useModelConfig } from "@/hooks/useModelConfig";

/**
 * Hook to determine the active model ID and provider based on model group selection.
 * Consolidates logic that was previously duplicated across multiple components.
 *
 * @param modelGroup - The selected model group ('fast' or 'quality')
 * @param fastModelId - The selected fast model ID
 * @param qualityModelId - The selected quality model ID
 * @returns Object containing the active modelId and provider
 */
export const useActiveModel = (
  modelGroup: "fast" | "quality",
  fastModelId?: string,
  qualityModelId?: string
) => {
  const { getProviderForModel } = useModelConfig();

  return useMemo(() => {
    const modelId = modelGroup === "fast" ? fastModelId : qualityModelId;
    const provider = modelId ? getProviderForModel(modelId) : undefined;

    console.log('[useActiveModel]', {
      modelGroup,
      fastModelId,
      qualityModelId,
      selectedModelId: modelId,
      resolvedProvider: provider,
    });

    return { modelId, provider };
  }, [modelGroup, fastModelId, qualityModelId, getProviderForModel]);
};
