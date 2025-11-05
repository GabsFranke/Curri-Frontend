import axios from "axios";
import type { ModelConfig } from "@/types/modelConfig";

const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL;

export const getAvailableModels = async (): Promise<ModelConfig[]> => {
  const response = await axios.get<ModelConfig[]>(
    `${NEXT_PUBLIC_API_URL}/api/v1/models-config`
  );
  return response.data;
};
