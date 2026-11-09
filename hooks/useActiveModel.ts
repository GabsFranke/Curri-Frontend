import { useMemo } from "react";
import { useModelConfig } from "@/hooks/useModelConfig";
import { modelIdForGroup, type ModelGroup } from "@/lib/modelLevels";

/**
 * Hook to determine the active model ID and provider based on model group selection.
 * Consolidates logic that was previously duplicated across multiple components.
 *
 * @param modelGroup - The selected model group ('fast', 'quality' or 'best')
 * @param fastModelId - The selected fast model ID
 * @param qualityModelId - The selected quality model ID
 * @param bestModelId - The selected best model ID
 * @returns Object containing the active modelId and provider
 */
export const useActiveModel = (
  modelGroup: ModelGroup,
  fastModelId?: string,
  qualityModelId?: string,
  bestModelId?: string
) => {
  const { getProviderForModel } = useModelConfig();

  return useMemo(() => {
    const modelId = modelIdForGroup(modelGroup, { fastModelId, qualityModelId, bestModelId });
    const provider = modelId ? getProviderForModel(modelId) : undefined;

    return { modelId, provider };
  }, [modelGroup, fastModelId, qualityModelId, bestModelId, getProviderForModel]);
};
