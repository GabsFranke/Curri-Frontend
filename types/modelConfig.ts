export type ThinkingLevel = "off" | "low" | "medium" | "high" | "xhigh" | "max" | "on";

export interface ModelConfig {
  id: string; // Unique model identifier (e.g., "gpt-5-mini", "gemini-flash-latest")
  name: string; // Display name
  provider: string; // Provider ID (e.g., "openai", "gemini")
  providerName: string; // Provider display name
  description: string;
  costLabel: "Very Cheap" | "Cheap" | "Moderate" | "Expensive" | "Premium";
  category: "fast" | "quality";
  isDefault?: boolean; // Whether this is the default model for its category
  isRecommended?: boolean; // Whether this model is recommended
  useFor?: string; // What this model is best suited for (e.g., "Quick responses", "Complex analysis")
  maxContextLength?: number;
  supportsMedia?: boolean; // Whether this model supports image/PDF inputs
  /** The thinking levels the model offers and the one it uses when none is sent; absent when it has no control. */
  thinking?: { levels: ThinkingLevel[]; default: ThinkingLevel };
}
