import { z } from "zod";

export const skillsSummarySchema = z.object({
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.any().optional().nullable(),
});

export type SkillsSummaryFormData = z.infer<typeof skillsSummarySchema>;
