import { z } from "zod";

export const projectItemSchema = z.object({
  id: z.string().optional(),
  project_name: z.string().min(1, "Project name is required"),
  role: z.string().optional().nullable(),
  project_url: z
    .string()
    .url("Please enter a valid URL")
    .optional()
    .or(z.literal(""))
    .nullable(),
  description: z.string().optional().nullable(),
  highlights: z.array(z.string()).optional().nullable(),
  metadata: z.any().optional().nullable(),
  display_order: z.number().optional(),
});

export type ProjectItemFormData = z.infer<typeof projectItemSchema>;
