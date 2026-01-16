import { z } from "zod";

export const skillItemSchema = z.object({
  id: z.string().optional(),
  skill_name: z.string().min(1, "Skill name is required"),
  category: z.string().optional().nullable(),
  proficiency: z.string().optional().nullable(),
  display_order: z.number().optional(),
});

export type SkillItemFormData = z.infer<typeof skillItemSchema>;

// Schema for creating a new skill item
export const CreateSkillItemSchema = skillItemSchema
  .pick({
    skill_name: true,
    category: true,
    proficiency: true,
    display_order: true,
  })
  .partial()
  .required({
    skill_name: true, // Skill name is always required for creation
  });

// Schema for updating an existing skill item
export const UpdateSkillItemSchema = skillItemSchema
  .pick({
    id: true,
    skill_name: true,
    category: true,
    proficiency: true,
    display_order: true,
  })
  .partial()
  .required({
    id: true, // ID is required for updates
  });

export type CreateSkillItemDto = z.infer<typeof CreateSkillItemSchema>;
export type UpdateSkillItemDto = z.infer<typeof UpdateSkillItemSchema>;
