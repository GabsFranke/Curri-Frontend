import { z } from "zod";

export const skillItemSchema = z.object({
  id: z.string().optional(),
  skill_name: z.string().min(1, "Skill name is required"),
  category: z.string().optional().nullable(),
  proficiency: z.string().optional().nullable(),
  display_order: z.number().optional(),
});

export type SkillItemFormData = z.infer<typeof skillItemSchema>;
